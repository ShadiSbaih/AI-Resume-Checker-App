const Groq = require("groq-sdk");

const env = require("../config/env");

// Disable SDK retries so the service-level retry loop remains bounded and predictable.
const client = env.groqApiKey
  ? new Groq({ apiKey: env.groqApiKey, maxRetries: 0 })
  : null;

function getMessageContent(response) {
  const message = response?.choices?.[0]?.message;
  if (message?.refusal) throw new Error("Groq refused to generate the requested response");

  const content = message?.content;
  if (Array.isArray(content)) {
    return content
      .filter((part) => part?.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();
  }
  return typeof content === "string" ? content.trim() : "";
}

function parseJson(text) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Groq returned invalid JSON");
  }
}

async function createJsonCompletion({ prompt, system, temperature }) {
  if (!client) {
    throw new Error("GROQ_API_KEY is not configured on the server.");
  }

  const messages = [];
  const systemMsg =
    system ||
    "You are a helpful AI assistant that responds exclusively with valid JSON matching the requested structure. Return a single root JSON object containing the requested fields directly.";
  messages.push({ role: "system", content: systemMsg });
  messages.push({ role: "user", content: prompt });

  const response = await client.chat.completions.create({
    model: env.groqModel,
    messages,
    response_format: { type: "json_object" },
    temperature,
  });

  const text = getMessageContent(response);
  if (!text) throw new Error("Groq returned an empty response");

  return {
    parsed: parseJson(text),
    usage: response.usage || {},
  };
}


module.exports = { client, createJsonCompletion };
