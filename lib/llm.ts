import OpenAI from "openai";

// Groq exposes an OpenAI-compatible REST API at this base URL, so we keep
// using the `openai` SDK and just repoint it. See https://console.groq.com/docs/openai
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

let _client: OpenAI | null = null;

export function getLLM(): OpenAI | null {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  if (!_client) _client = new OpenAI({ apiKey: key, baseURL: GROQ_BASE_URL });
  return _client;
}

export const LLM_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
export const LLM_AGENT_MODEL =
  process.env.GROQ_AGENT_MODEL || "llama-3.3-70b-versatile";

export function llmEnabled(): boolean {
  return !!process.env.GROQ_API_KEY;
}

/**
 * Request a strict JSON response. Returns null on any failure so callers can
 * fall back to deterministic heuristics. Never throws.
 */
export async function llmJson<T = unknown>(
  system: string,
  user: string,
  opts: { temperature?: number; maxTokens?: number; model?: string } = {}
): Promise<T | null> {
  const client = getLLM();
  if (!client) return null;
  try {
    const res = await client.chat.completions.create({
      model: opts.model ?? LLM_MODEL,
      temperature: opts.temperature ?? 0.4,
      max_tokens: opts.maxTokens ?? 800,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    });
    const content = res.choices[0]?.message?.content ?? "";
    if (!content) return null;
    return JSON.parse(content) as T;
  } catch (err) {
    console.warn("[llm] json request failed:", (err as Error).message);
    return null;
  }
}
