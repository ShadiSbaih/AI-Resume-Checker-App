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
function unwrapObject(parsed, keyToCheck) {
  if (!parsed || typeof parsed !== "object") return parsed;
  if (keyToCheck in parsed) return parsed;
  for (const k of Object.keys(parsed)) {
    if (parsed[k] && typeof parsed[k] === "object" && keyToCheck in parsed[k]) {
      return parsed[k];
    }
  }
  return parsed;
}

const issueItemSchema = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      return {
        title: "Resume Issue",
        severity: "medium",
        explanation: val,
        fix: "Revise to improve clarity, formatting, or ATS keyword match.",
      };
    }
    return val;
  },
  z.object({
    title: z.string().default("Resume Issue"),
    severity: z.preprocess(
      (val) => (typeof val === "string" ? val.toLowerCase() : val),
      z.enum(["low", "medium", "high"]).catch("medium")
    ),
    explanation: z.string().default(""),
    fix: z.string().default(""),
  })
);

const strengthItemSchema = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      return {
        title: "Key Strength",
        evidence: val,
      };
    }
    return val;
  },
  z.object({
    title: z.string().default("Key Strength"),
    evidence: z.string().default(""),
  })
);

const bulletRewriteItemSchema = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      return {
        section: "Experience",
        original: "",
        rewritten: val,
        rationale: "Improved phrasing and impact.",
      };
    }
    return val;
  },
  z.object({
    section: z.string().default("Experience"),
    original: z.string().default(""),
    rewritten: z.string().default(""),
    rationale: z.string().default(""),
  })
);

const analysisValidator = z.object({
  atsScore: z.coerce.number().min(0).max(100),
  scoreBreakdown: z
    .object({
      keywords: z.coerce.number().min(0).max(25).default(15),
      formatting: z.coerce.number().min(0).max(25).default(15),
      impact: z.coerce.number().min(0).max(25).default(15),
      clarity: z.coerce.number().min(0).max(25).default(15),
    })
    .default({ keywords: 15, formatting: 15, impact: 15, clarity: 15 }),
  issues: z.array(issueItemSchema).default([]),
  strengths: z.array(strengthItemSchema).default([]),
  bulletRewrites: z.array(bulletRewriteItemSchema).default([]),
  keywordsPresent: z.array(z.string()).default([]),
  keywordsMissing: z.array(z.string()).default([]),
  summary: z.string().default(""),
});

function buildPrompt({ rawText, targetRole }) {
  return [
    "You are a senior technical recruiter and ATS expert reviewing a resume.",
    targetRole
      ? `Target role: ${targetRole}.`
      : "No specific target role was provided - assess for the role the candidate appears to be aiming for.",
    "",
    "Score the resume from 0-100 based on ATS readiness (keyword match, parseable formatting, quantified impact, clarity).",
    "Identify 5 prioritized issues, 5 standout strengths, and 5-10 weak bullets rewritten to be stronger, quantified, and ATS-friendly.",
    "Rewrites must preserve original meaning. Each rewrite needs a rationale.",
    "Identify keywords clearly present and notable keywords missing for the target role.",
    "Be specific and evidence-based.",
    "",
    "Format your response EXACTLY as a JSON object matching this schema structure:",
    "{",
    '  "atsScore": 85,',
    '  "scoreBreakdown": { "keywords": 20, "formatting": 22, "impact": 21, "clarity": 22 },',
    '  "issues": [',
    '    { "title": "Issue title", "severity": "high", "explanation": "Why this is an issue", "fix": "How to fix" }',
    "  ],",
    '  "strengths": [',
    '    { "title": "Strength title", "evidence": "Evidence from resume" }',
    "  ],",
    '  "bulletRewrites": [',
    '    { "section": "Experience", "original": "Original text", "rewritten": "New text", "rationale": "Reason for change" }',
    "  ],",
    '  "keywordsPresent": ["Skill 1", "Skill 2"],',
    '  "keywordsMissing": ["Skill 3", "Skill 4"],',
    '  "summary": "Overall candidate summary paragraph."',
    "}",
    "",
    "IMPORTANT: Return ONLY a single flat JSON object. Do NOT wrap under keys like 'analysis' or 'result'.",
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
      const targetData = unwrapObject(parsed, "atsScore");
      const validated = analysisValidator.parse(targetData);
      return {
        analysis: validated,
        model: env.groqModel,
        promptTokens: usage.prompt_tokens || 0,
        responseTokens: usage.completion_tokens || 0,
      };
    } catch (err) {
      console.error(`Analysis attempt ${attempt} failed:`, err.message);
      lastErr = err;
      if (attempt === 2) break;
    }
  }
  throw ApiError.internal(
    `Groq analysis failed: ${lastErr?.message || "unknown error"}`
  );
}

module.exports = { analyzeResume };

