import { NextResponse } from "next/server";
import OpenAI from "openai";

const PERSONAL_BRAND_SCENES = [
  {
    name: "Modern Studio + Laptop",
    details:
      "The person from the reference photo is standing in a sleek dark minimalist studio, holding an open silver laptop in one hand while looking confidently at the camera with a friendly expression. Wearing a clean black crewneck t-shirt. Soft cyan and purple rim lighting in the background, crisp commercial photography, shallow depth of field, open dark space on the top-left for bold headline text.",
  },
  {
    name: "Sunlit Coffee Shop Coder",
    details:
      "The person from the reference photo is sitting at a warm wooden cafe table with an open laptop and a ceramic coffee mug, smiling naturally toward the camera as if sharing a quick tip. Wearing a casual olive overshirt. Warm natural morning window light, lifestyle editorial photography, soft bokeh cafe background, clean open space at the top for high-contrast headline text.",
  },
  {
    name: "Dual-Monitor Night Desk",
    details:
      "The person from the reference photo is seated at a clean modern developer desk at night, turning slightly from a glowing dual-monitor coding setup to look at the camera. Wearing a dark hoodie. Cozy warm desk lamp paired with subtle blue screen glow, cinematic tech YouTuber thumbnail style, generous uncluttered space at the top for bold typography.",
  },
  {
    name: "Bright Apple-Style Tech Ad",
    details:
      "The person from the reference photo is in a bright, clean off-white minimalist studio, holding a sleek laptop under one arm and pointing slightly upward toward floating headline text. Wearing a crisp white t-shirt and light denim jacket. Bright softbox commercial studio lighting, ultra-sharp editorial poster aesthetic, high-contrast black and electric-blue typography.",
  },
  {
    name: "High-Contrast Yellow Poster",
    details:
      "Bold editorial magazine cover style on a vibrant matte yellow studio backdrop (#FACC15). The person from the reference photo is framed from the waist up, holding a laptop with an excited, approachable expression. Wearing a clean black t-shirt. Sharp studio lighting, crisp black bold headline text positioned cleanly above and beside them.",
  },
  {
    name: "Holographic AI Workspace",
    details:
      "The person from the reference photo is holding an open laptop in a dark modern office while subtle, clean glowing UI icons and code sparks float gently above the laptop screen. Wearing a fitted charcoal jacket. Cinematic teal-and-violet lighting, sharp focus on the person's face, clean negative space in the upper third for bold glowing white headline text.",
  },
  {
    name: "Outdoor Rooftop Builder",
    details:
      "The person from the reference photo is sitting on a modern rooftop terrace at golden hour with a laptop resting on their lap, smiling warmly at the camera. Wearing a casual smart-tech polo shirt. Soft sunset rim light, blurred city skyline in the background, crisp lifestyle photography, clean sky area at the top for bold readable text.",
  },
  {
    name: "Focused Whiteboard Strategist",
    details:
      "The person from the reference photo is standing beside a sleek frosted glass board with minimal clean flowchart lines, holding a laptop in one hand and looking directly at the camera. Wearing a clean navy sweater. Bright modern tech startup office lighting, shallow depth of field, clean open space on the left for bold headline text.",
  },
  {
    name: "Minimalist Deep Emerald Portrait",
    details:
      "The person from the reference photo is seated casually on a stool against a rich dark forest emerald studio backdrop (#064E3B), typing on a laptop on their lap while glancing up at the camera with a confident grin. Wearing a warm cream t-shirt. Soft directional editorial lighting, clean warm-cream typography placed cleanly at the top.",
  },
  {
    name: "Retro-Modern Tech Zine",
    details:
      "Creative digital magazine cover layout with a light gray subtle grid background. The person from the reference photo is framed cleanly holding a laptop and smiling, styled with crisp studio lighting and subtle lime-green graphic tape accents around the edges. Bold black-and-lime cutout headline strips positioned cleanly in the upper section.",
  },
];

export async function POST(req: Request) {
  try {
    const { topic } = await req.json();

    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ error: "Missing GROQ_API_KEY in .env.local" }, { status: 500 });
    }

    const client = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1",
    });

    // Pick a different personal scenario & visual theme on every click
    const chosenScene =
      PERSONAL_BRAND_SCENES[Math.floor(Math.random() * PERSONAL_BRAND_SCENES.length)];

    const prompt = `
You are the content creator for the Facebook developer page 'Code & Prompt'.
Topic: "${topic || "How to Stop AI From Writing Buggy Code"}"
Assigned Photo Scenario & Theme: "${chosenScene.name}"
Scene Direction: ${chosenScene.details}

STRICT SIMPLICITY RULES:
- Write in plain, friendly, everyday English. No heavy jargon or complicated buzzwords.
- Keep everything short, clear, and immediately useful for developers and learners.

Generate these exact fields:

1. "post_caption":
Match this exact friendly, punchy rhythm:
- Line 1: A relatable, scroll-stopping hook about an everyday dev frustration (end with 1 emoji like ⚡). No "Hey everyone!".
- Paragraph 2: 2 very simple sentences explaining the problem and the easy fix.
- Paragraph 3: 1 short line saying we broke it down into simple steps they can copy and use right now.
- Line 4: "👇 Check the comments below for the simple step-by-step guide and copy-paste template!"
- Line 5: "Drop a comment: [Ask a simple, fun question developers will actually answer] 💬"
- Signature: "— Code & Prompt ✦"
- Hashtags: "#codeandprompt" plus 4 simple, relevant hashtags.

2. "comment_content":
Write in super clean, simple plain text (NO markdown backticks or code fences).
- Break it into 3 or 4 easy steps (Step 1, Step 2, Step 3, Step 4) with a simple emoji on each step title.
- Under each step: 1 short sentence explaining it + a short, practical "Template:" or "Example:" line.
- End with a quick 3-4 line copy-paste summary and finish with:
  "Save this post for your next project, and hit Follow @codeandprompt for tomorrow's tip! 🚀"

3. "image_prompt":
Write a complete, ready-to-paste image generation prompt designed to be used WITH the user's uploaded reference photo.
CRITICAL RULES FOR THE IMAGE PROMPT:
- Start the prompt with: "Use the person from the uploaded reference photo, keeping their exact face, hairstyle, skin tone, and natural likeness."
- Incorporate the exact Assigned Photo Scenario & Theme details above (pose, laptop/prop, clothing, setting, and lighting).
- Include bold, eye-catching, click-worthy text placed cleanly in the open negative space (NEVER covering the person's face):
  * A short, punchy MAIN HEADLINE in quotes (3 to 6 words max, e.g., "STOP WRITING BAD PROMPTS").
  * A short SUBTITLE or CALLOUT BADGE in quotes (3 to 5 words max, e.g., "Full Guide in Comments 👇" or "3-Step Fix for Devs").
  * Small subtle brand watermark in the bottom corner: "@codeandprompt".
- Specify: 1:1 square aspect ratio, ultra-sharp focus, natural skin texture, clean typography with 100% accurate spelling, professional social media graphic composition.

Output ONLY valid JSON matching this schema:
{
  "title": "Short Topic Title",
  "style_theme": "${chosenScene.name}",
  "post_caption": "Full caption with \\n\\n line breaks",
  "comment_content": "Full simple comment with \\n\\n line breaks",
  "image_prompt": "Complete detailed prompt starting with reference photo instructions..."
}
`;

    const completion = await client.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [
        { role: "system", content: "You output strictly valid JSON with properly escaped newlines." },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(completion.choices[0].message.content || "{}");
    return NextResponse.json({
      ...result,
      style_theme: result.style_theme || chosenScene.name,
    });
  } catch (error: any) {
    console.error("Generate Error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate post" }, { status: 500 });
  }
}