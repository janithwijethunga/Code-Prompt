import { NextResponse } from "next/server";
import OpenAI from "openai";

export async function POST() {
  try {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ error: "Missing GROQ_API_KEY" }, { status: 500 });
    }

    const client = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1",
    });

    const completion = await client.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [
        {
          role: "system",
          content: "You are a senior tech strategist. Output strictly valid JSON matching the schema.",
        },
        {
          role: "user",
          content: `Identify 5 hot trending topics in AI Engineering, Next.js, Python, Local LLMs, and AI Agents right now.
Return ONLY valid JSON in this schema:
{
  "topics": [
    {
      "id": "1",
      "tag": "AI AGENTS",
      "title": "Why LangGraph is Replacing Raw While-Loops",
      "summary": "How state-graph orchestration stops infinite token loops and broken agents."
    }
  ]
}`,
        },
      ],
      response_format: { type: "json_object" },
    });

    const data = JSON.parse(completion.choices[0].message.content || '{"topics": []}');
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}