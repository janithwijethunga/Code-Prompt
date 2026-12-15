import { NextResponse } from "next/server";
import { readOptions, type GenerationOptions } from "@/lib/contentRules";
import { getGroqClient } from "@/lib/groq";
import { suggestTopics } from "@/lib/topicIdeas";
import { errorMessage } from "@/lib/errors";

// Reading source pages and trend feeds adds a few seconds to the AI calls.
export const maxDuration = 120;

const MAX_EXCLUDED = 50;
const MAX_EXCLUDED_LENGTH = 200;

interface TopicsRequest {
  excludeTopics: string[];
  options: GenerationOptions;
}

async function readRequest(req: Request): Promise<TopicsRequest> {
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // no body sent: use defaults
  }
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const list = Array.isArray(b.excludeTopics) ? b.excludeTopics : [];
  return {
    excludeTopics: list
      .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      .slice(-MAX_EXCLUDED)
      .map((t) => t.trim().slice(0, MAX_EXCLUDED_LENGTH)),
    options: readOptions(b.options),
  };
}

export async function POST(req: Request) {
  try {
    const client = getGroqClient();
    const { excludeTopics, options } = await readRequest(req);
    const { topics, blockedCount } = await suggestTopics(client, excludeTopics, options);

    if (topics.length === 0) {
      return NextResponse.json(
        { error: "The AI didn't return any usable topics. Try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({ topics, blockedCount });
  } catch (error) {
    console.error("Topics Error:", error);
    return NextResponse.json(
      { error: errorMessage(error, "Failed to generate topics") },
      { status: 500 }
    );
  }
}
