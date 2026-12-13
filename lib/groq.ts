import OpenAI from "openai";
import { BRAND_CONFIG } from "@/lib/contentRules";
import { ConfigError } from "@/lib/errors";

export function getGroqClient(): OpenAI {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) throw new ConfigError("Missing GROQ_API_KEY in .env.local");

  return new OpenAI({
    apiKey,
    baseURL: "https://api.groq.com/openai/v1",
    timeout: 60_000,
    maxRetries: 1,
  });
}

export function extractAndParseJson(raw: string): unknown {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Model did not return valid JSON.");
  }
}

interface JsonCallOptions {
  temperature: number;
  presencePenalty?: number;
  /** Room for the answer. gpt-oss also spends these tokens on its hidden reasoning, so keep it generous. */
  maxTokens?: number;
  /** How hard reasoning models (gpt-oss) think before answering. Ignored for other models. */
  reasoningEffort?: "low" | "medium" | "high";
}

// Only reasoning models accept reasoning_effort; other models would reject the request.
const supportsReasoningEffort = (model: string) => model.includes("gpt-oss");

/** Ask the model for a JSON object. Retries once without strict JSON mode if Groq rejects the output. */
export async function callGroqJson(
  client: OpenAI,
  systemPrompt: string,
  userPrompt: string,
  { temperature, presencePenalty, maxTokens = 8192, reasoningEffort }: JsonCallOptions
): Promise<unknown> {
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];
  const base = {
    model: BRAND_CONFIG.model,
    temperature,
    max_tokens: maxTokens,
    ...(presencePenalty !== undefined ? { presence_penalty: presencePenalty } : {}),
    ...(reasoningEffort && supportsReasoningEffort(BRAND_CONFIG.model)
      ? { reasoning_effort: reasoningEffort }
      : {}),
  };

  try {
    const res = await client.chat.completions.create({
      ...base,
      messages,
      response_format: { type: "json_object" },
    });
    return extractAndParseJson(res.choices[0]?.message.content || "{}");
  } catch (err) {
    const isJsonValidationError =
      (err instanceof OpenAI.APIError && err.status === 400) ||
      String((err as Error)?.message ?? "").includes("Failed to validate JSON");
    if (!isJsonValidationError) throw err;

    console.warn("Groq strict JSON validation failed; retrying with fallback parser...");
    const fallbackRes = await client.chat.completions.create({
      ...base,
      messages: [
        ...messages,
        {
          role: "user",
          content:
            "IMPORTANT: Return ONLY a raw JSON object starting with { and ending with }. Use single quotes (') instead of double quotes inside your text values so the JSON stays 100% valid.",
        },
      ],
    });
    return extractAndParseJson(fallbackRes.choices[0]?.message.content || "{}");
  }
}
