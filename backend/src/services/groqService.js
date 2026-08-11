const Type = { OBJECT: "object", ARRAY: "array", STRING: "string", NUMBER: "number" };
const { z } = require("zod");

const env = require("../config/env");
const ApiError = require("../utils/ApiError");
const { createJsonCompletion } = require("./groqClient");

const responseSchema = {
    type: "object",
  required: [
    "atsScore",
    "scoreBreakdown",
    "issues",
    "strengths",
    "bulletRewrites",
    "keywordsPresent",
    "keywordsMissing",
    "summary",
  ],
  properties: {
    atsScore: { type: Type.NUMBER, description: "ATS-readiness score from 0 to 100" },
    scoreBreakdown: {
      type: "object",
      required: ["keywords", "formatting", "impact", "clarity"],
      properties: {
        keywords: { type: "number", description: "0-25" },
        formatting: { type: "number", description: "0-25" },
        impact: { type: "number", description: "0-25" },
        clarity: { type: "number", description: "0-25" },
      },
    },
    issues: {
      type: "array",
      description: "Exactly 5 prioritized issues",
      items: {
        type: "object",
        required: ["title", "severity", "explanation", "fix"],
        properties: {
          title: { type: "string" },
          severity: { type: "string", enum: ["low", "medium", "high"] },
          explanation: { type: "string" },
          fix: { type: "string" },
        },
      },
    },
    strengths: {
      type: "array",
      description: "Exactly 5 strengths",
      items: {
        type: "object",
        required: ["title", "evidence"],
        properties: {
          title: { type: "string" },
          evidence: { type: "string" },
        },
      },
    },
    bulletRewrites: {
      type: "array",
      description: "5-10 weak bullets rewritten to be stronger and ATS-friendly",
      items: {
        type: "object",
        required: ["section", "original", "rewritten", "rationale"],
        properties: {
          section: { type: "string" },
          original: { type: "string" },
          rewritten: { type: "string" },
          rationale: { type: "string" },
        },
      },
    },
    keywordsPresent: { type: "array", items: { type: "string" } },
    keywordsMissing: { type: "array", items: { type: "string" } },
    summary: {
      type: "string",
      description: "One short paragraph overall verdict",
    },
  },
};
const analysisValidator = z.object({
  atsScore: z.number().min(0).max(100),
  scoreBreakdown: z.object({
    keywords: z.number().min(0).max(25),
    formatting: z.number().min(0).max(25),
    impact: z.number().min(0).max(25),
    clarity: z.number().min(0).max(25),
  }),
  issues: z
    .array(
      z.object({
        title: z.string(),
        severity: z.enum(["low", "medium", "high"]),
        explanation: z.string(),
        fix: z.string(),
      })
    )
    .min(1),
  strengths: z
    .array(z.object({ title: z.string(), evidence: z.string() }))
    .min(1),
  bulletRewrites: z
    .array(
      z.object({
        section: z.string(),
        original: z.string(),
        rewritten: z.string(),
        rationale: z.string(),
      })
    )
    .default([]),
  keywordsPresent: z.array(z.string()).default([]),
  keywordsMissing: z.array(z.string()).default([]),
  summary: z.string(),
});

function buildPrompt({ rawText, targetRole }) {
  return [
    "You are a senior technical recruiter and ATS expert reviewing a resume.",
    targetRole
      ? `Target role: ${targetRole}.`
      : "No specific target role was provided - assess for the role the candidate appears to be aiming for.",
    "",
    "Score the resume from 0-100 based on ATS readiness (keyword match, parseable formatting, quantified impact, clarity).",
    "Return exactly 5 prioritized issues, 5 standout strengths, and 5-10 weak bullets rewritten to be stronger, quantified, and ATS-friendly.",
    "Rewrites must preserve the original meaning. Each rewrite needs a one-line rationale.",
    "Identify keywords clearly present and notable keywords missing for the apparent target role.",
    "Be specific and evidence-based - cite phrasing from the resume in explanations.",
    "Return only one valid JSON object. Do not wrap it in markdown or add commentary.",
    "",
    "RESUME TEXT:",
    "----------",
    rawText,
    "----------",
  ].join("\n");
}

async function analyzeResume({ rawText, targetRole }) {
  if (!env.groqApiKey) throw ApiError.internal("GROQ_API_KEY is not configured on the server.");

  const prompt = buildPrompt({ rawText, targetRole });

  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { parsed, usage } = await createJsonCompletion({ prompt, temperature: 0.4 });
      const validated = analysisValidator.parse(parsed);
      return {
        analysis: validated,
        model: env.groqModel,
        promptTokens: usage.prompt_tokens || 0,
        responseTokens: usage.completion_tokens || 0,
      };
    } catch (err) {
      lastErr = err;
      if (attempt === 2) break;
    }
  }
  throw ApiError.internal(
    `Groq analysis failed: ${lastErr?.message || "unknown error"}`
  );
}

module.exports = { analyzeResume };
