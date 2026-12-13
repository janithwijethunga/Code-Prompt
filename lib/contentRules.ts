export interface PhotoScene {
  name: string;
  details: string;
}

export interface PostFormat {
  id: string;
  name: string;
  goal: string;
  referencePhoto: string;
  expressionDirection: string;
  captionStructure: string;
  imageHeadlineGuide: string;
}

export const BRAND_CONFIG = {
  pageName: "Code & Prompt",
  handle: "@codeandprompt",
  signature: "— Code & Prompt ✦",
  baseHashtag: "#codeandprompt",
  model: "openai/gpt-oss-120b",
  metaApiVersion: "v26.0",
};

export const BANNED_PHRASES = [
  "game-changer",
  "game changer",
  "delve",
  "elevate",
  "unlock",
  "supercharge",
  "skyrocket",
  "in today's fast-paced world",
  "revolutionize",
  "seamlessly",
  "leverage",
  "tapestry",
  "master the art of",
  "let's dive in",
  "hey everyone",
  "check the comments",
  "in the comments below",
  "regression",
  "agentic trust",
  "orchestration",
  "observability",
  "production-grade",
  "microservices",
];

export const POST_FORMATS: PostFormat[] = [
  {
    id: "tool_list",
    name: "Free Resource / Tool List",
    goal: "Maximize Saves and private Messenger/WhatsApp Shares to student group chats",
    referencePhoto: "excited.jpg",
    expressionDirection:
      "Excited, energetic expression with a bright genuine smile and raised eyebrows, pointing subtly upward toward the headline space or gesturing enthusiastically as if sharing an awesome discovery.",
    captionStructure: `
FORMAT: FREE RESOURCE / TOOL LIST
1. SCENARIO HOOK (3 short lines before 'See more'):
   - Line 1 (under 110 chars): Relatable student deadline, exam, or study struggle + 1 emoji.
   - Line 2: 1 short sentence contrasting how most students waste hours vs. working smarter.
   - Line 3: Bridge line promising the list (e.g., 'Save these 5 free tools before your next deadline 👇').
2. THE LIST (4 or 5 real, well-known free tools students can open in a browser today):
   - Number each item (1️⃣, 2️⃣, 3️⃣, 4️⃣, 5️⃣) with the exact tool name.
   - 1 super simple sentence on what it does.
   - 'Use it for:' 1 concrete student task (e.g., turning lecture slides into flashcards, fixing grammar in essays, organizing group projects).
3. QUICK TIP:
   - '📋 BEST COMBO:' 1–2 short sentences showing how to pair 2 of these tools tonight.
4. SHARE & COMMENT TRIGGER:
   - 'Send this to a classmate who needs it before exams, and drop a comment: which tool are you trying first? 💬'
`,
    imageHeadlineGuide: `
- Headline (3–5 words, MUST include a number): e.g., '5 FREE AI STUDY TOOLS', '4 FREE APPS FOR EXAMS', '5 WEBSITES FOR STUDENTS'.
- Badge (2–4 words): e.g., 'Save This List', '100% Free Tools'.
`,
  },
  {
    id: "prompt_makeover",
    name: "Before vs. After Prompt Makeover",
    goal: "Instant visual proof and high Saves for copy-paste value",
    referencePhoto: "skeptical.jpg",
    expressionDirection:
      "Skeptical, 'wait a second' expression with one eyebrow slightly raised and a subtle knowing frown, leaning slightly toward the camera or holding one hand up in a gentle pause gesture.",
    captionStructure: `
FORMAT: BEFORE VS. AFTER PROMPT MAKEOVER
1. SCENARIO HOOK (3 short lines before 'See more'):
   - Line 1 (under 110 chars): A relatable moment where AI gives a student a boring, robotic, or unhelpful answer + 1 emoji.
   - Line 2: 1 short sentence explaining that the AI isn't bad—the prompt is just too vague.
   - Line 3: Bridge line (e.g., 'Stop typing the first one. Copy the second one instead 👇').
2. SIDE-BY-SIDE MAKEOVER:
   - '❌ WHAT MOST STUDENTS TYPE:' (Exact realistic lazy prompt).
   - 'Why it fails:' 1 short, plain sentence.
   - '✅ THE BETTER PROMPT:' (Exact, clear, word-for-word prompt any student can copy right now).
3. WHY IT WORKS (3 short bullet points with emojis):
   - Explain the 3 simple tweaks in everyday language (1 short sentence each).
4. QUICK FILL-IN TEMPLATE:
   - '📋 COPY-PASTE TEMPLATE:' A clean reusable version with simple brackets like [YOUR TOPIC] or [YOUR SUBJECT].
5. ENGAGEMENT QUESTION:
   - 'Drop a comment: Which subject do you use AI to study for the most? 💬'
`,
    imageHeadlineGuide: `
- Headline (3–5 words, curiosity or tension): e.g., 'STOP ASKING AI LIKE THIS', 'THE 1-LINE EXAM PROMPT', 'UPGRADE YOUR STUDY PROMPTS'.
- Badge (2–4 words): e.g., 'Before vs. After', 'Copy-Paste Inside'.
`,
  },
  {
    id: "simple_analogy",
    name: "Explain Like I'm 10 Analogy",
    goal: "Easy 30-second read that makes tech feel approachable and shareable",
    referencePhoto: "explaining.jpg",
    expressionDirection:
      "Warm, friendly, attentive 'aha!' expression, leaning slightly forward with open posture as if calmly explaining a cool concept to a friend over coffee.",
    captionStructure: `
FORMAT: EXPLAIN LIKE I'M 10 (REAL-LIFE ANALOGY)
1. SCENARIO HOOK (3 short lines before 'See more'):
   - Line 1 (under 110 chars): A relatable moment where a student hears a famous tech/AI term in class or on social media and pretends to understand it + 1 emoji.
   - Line 2: Promise a zero-jargon explanation anyone can get in 30 seconds.
   - Line 3: Bridge line (e.g., 'Here is how it actually works in plain English 👇').
2. THE REAL-LIFE ANALOGY:
   - '💡 THINK OF IT LIKE THIS:' Explain the concept using an everyday analogy (restaurant waiter, library, airport, kitchen, group project) in 3 short, vivid sentences.
3. HOW IT CONNECTS (3 short bullet points with emojis):
   - Connect 3 parts of the analogy to the real tech term in 1 simple sentence each (NO heavy technical words).
4. WHY IT MATTERS FOR STUDENTS:
   - '📋 WHY CARE:' 1–2 simple sentences on how knowing this helps in class, everyday tech life, or job interviews.
5. ENGAGEMENT QUESTION:
   - 'Drop a comment: What other confusing tech word should I explain simply next? 💬'
`,
    imageHeadlineGuide: `
- Headline (3–5 words, simple & familiar): e.g., 'HOW APIS WORK (30 SEC)', 'WHAT IS THE CLOUD?', 'AI HALLUCINATIONS EXPLAINED'.
- Badge (2–4 words): e.g., 'Zero Jargon Guide', 'Learn in 30 Sec'.
`,
  },
  {
    id: "myth_buster",
    name: "Student Myth-Buster / Debate",
    goal: "High Comments and organic reach to non-followers",
    referencePhoto: "serious.jpg",
    expressionDirection:
      "Calm, serious, confident expression with direct eye contact into the lens (no big grin), composed posture that signals honest authority and makes the bold headline feel worth reading.",
    captionStructure: `
FORMAT: STUDENT MYTH-BUSTER / DEBATE
1. SCENARIO HOOK (3 short lines before 'See more'):
   - Line 1 (under 110 chars): A common fear, bad study habit, or tech myth almost every student believes + 1 emoji.
   - Line 2: Challenge it directly in 1 punchy sentence.
   - Line 3: Bridge line (e.g., 'Here is the honest truth and what actually works 👇').
2. MYTH VS. REALITY:
   - '❌ THE MYTH:' State the common belief in 1 clear line.
   - '✅ THE REALITY:' State the simple truth in 1–2 short sentences.
3. 3 BETTER HABITS TO TRY INSTEAD (1️⃣, 2️⃣, 3️⃣):
   - Each point has 1 simple sentence + a concrete student example (zero code).
4. QUICK TAKEAWAY:
   - '📋 REMEMBER THIS:' 1–2 punchy lines worth saving.
5. DEBATE QUESTION:
   - 'Drop a comment: Do you agree or disagree? Tell me your honest take below 💬'
`,
    imageHeadlineGuide: `
- Headline (3–5 words, bold & relatable): e.g., 'AI WON'T REPLACE YOU', 'STOP PASSIVE NOTE-TAKING', 'THE BIGGEST STUDY TRAP'.
- Badge (2–4 words): e.g., 'Read Before Exams', 'What Actually Works'.
`,
  },
];

export function pickPostFormat(topic = ""): PostFormat {
  const t = topic.toLowerCase();

  if (/\b(tool|tools|app|apps|free|website|websites|extension|resource)\b/.test(t)) {
    return POST_FORMATS[0];
  }
  if (/\b(prompt|chatgpt|claude|gemini|ask ai|tutor|summarize|notes|essay)\b/.test(t)) {
    return POST_FORMATS[1];
  }
  if (/\b(how |what is|what are|explained|analogy|works|difference between)\b/.test(t)) {
    return POST_FORMATS[2];
  }
  if (/\b(myth|stop|mistake|truth|trap|replace|career|habit|debate|wrong|degree)\b/.test(t)) {
    return POST_FORMATS[3];
  }

  return POST_FORMATS[Math.floor(Math.random() * POST_FORMATS.length)];
}

export const TOPIC_RULES = `
STRATEGY RULES (ULTRA-SIMPLE, STUDENT-FIRST, ZERO-CODE):
- Audience: High school & university students, beginners, and everyday learners who want to study smarter, understand tech/AI simply, and prepare for future careers.
- THE 3-SECOND STUDENT TEST: If a first-year non-CS student wouldn't immediately recognize the words in the title, REJECT the topic.
- STRICTLY IGNORE obscure engineering jargon (NEVER pick topics about regressions, agentic trust, DevOps, compilers, system architecture, frameworks, or coding syntax).
- Cover these 5 student-magnet formats in every batch:
  1. Free Resource / Tool List (e.g., '5 Free AI Tools for Lecture Notes & Exams')
  2. Before vs. After Study Prompt Makeover (turning a lazy AI request into a smart study prompt)
  3. Famous Tech/AI Concept Explained Like I'm 10 (ONLY well-known terms: APIs, Cloud, AI Hallucinations, Algorithms, Cookies, VPNs, Deepfakes, Wi-Fi, Encryption)
  4. Relatable Student Myth-Buster or Career Habit (degree myths, tutorial hell, CV/internship tips, passive studying)
  5. Everyday AI & Future Skills Tip (how AI is changing student jobs, presentations, research, or learning—zero technical jargon)
`;

export const GLOBAL_CAPTION_RULES = `
GLOBAL WRITING RULES (APPLY TO EVERY FORMAT):
- Everything lives inside ONE complete, self-contained Facebook caption (NEVER tell readers to 'check the comments').
- STRICT NO-CODE & NO-JARGON RULE: Zero programming code, zero terminal commands, zero academic or enterprise jargon. Write at an easy, friendly conversational level.
- Target length: 180–280 words. Short, crisp, and effortless to finish on a phone screen.
- Plain text ONLY: NO markdown code fences (\`\`\`), NO **bold** asterisks, NO ### headers. Use clean line breaks and emojis.
- Mobile readability: Maximum 1–2 short sentences per paragraph.
- FIRST 3 LINES RULE: Line 1 must be under 110 characters and drop the reader into a relatable student moment so they tap 'See more'.
- BANNED PHRASES (Never use): ${BANNED_PHRASES.join(", ")}.
- ALWAYS end the caption with:
  "Save this post to review later, and follow ${BRAND_CONFIG.handle} for daily tech & AI lessons made simple! 🚀"
  "${BRAND_CONFIG.signature}"
  "${BRAND_CONFIG.baseHashtag}" plus 4 simple, relevant student/AI hashtags.
`;

export const IMAGE_PROMPT_RULES = `
IMAGE PROMPT RULES:
- Must start verbatim with: "Use the person from the uploaded reference photo, keeping their exact face, hairstyle, skin tone, and natural likeness."
- Combine the Assigned Photo Scenario (setting, outfit, lighting) with the Assigned Expression & Pose so the person's face matches the exact emotion of the post.
- ASPECT RATIO: Specify vertical 4:5 portrait aspect ratio (1080x1350) for maximum Facebook mobile feed visibility.
- Frame the person cleanly in the lower two-thirds so the headline text in the upper third NEVER touches or covers their forehead, hair, or face.
- Keep text overlay minimal and punchy (under 20% of the image area) for better Facebook feed distribution.
- Write text placement naturally so the image generator ONLY draws the actual words (NEVER write label words like 'MAIN HEADLINE', 'SUBTITLE', or 'BADGE' anywhere in the prompt).
- Example phrasing: "In the clean open space at the top, place large bold headline text reading '5 FREE AI STUDY TOOLS' with a smaller bright accent pill below it reading 'Save This List'."
- Keep the headline to 3–5 punchy, easy-to-spell everyday words and the smaller pill text to 2–4 words (NEVER mention comments).
- Add a tiny subtle bottom-corner watermark reading '${BRAND_CONFIG.handle}'.
- Specify natural skin texture, sharp focus on the eyes, and crisp accurate text spelling.
`;

export const AUDITOR_RULES = `
AUDIT & UPGRADE CHECKLIST:
1. SIMPLIFY FOR STUDENTS: Read 'post_caption' as a tired university student scrolling Facebook. If ANY word sounds like a senior software engineer, research paper, or textbook, replace it with plain everyday English. Strip any code or jargon.
2. CHECK LENGTH & SCANNABILITY: Keep the whole caption crisp (180–280 words) with short 1–2 sentence paragraphs so it feels effortless to read on mobile.
3. CHECK THE FIRST 3 LINES: Confirm Line 1 is a relatable student scenario under ~110 characters, followed by a quick twist and a clear payoff line right before 'See more'.
4. KILL VAGUE FLUFF: Replace generic advice ('be specific', 'study smarter') with real tool names, exact copy-paste prompts, or concrete student actions.
5. STRIP BANNED WORDS & MARKDOWN: Remove any occurrence of [${BANNED_PHRASES.join(", ")}]. Strip all raw markdown (**bold**, ###, triple backticks).
6. VERIFY IMAGE PROMPT & EXPRESSION: Confirm the image prompt uses 4:5 vertical portrait framing, matches the assigned facial expression, does NOT contain the literal words 'MAIN HEADLINE' or 'SUBTITLE/BADGE', keeps the headline to 3–5 easy-to-spell words off the person's face, never mentions comments, and keeps the reference-photo opening instruction intact.
`;

export const PERSONAL_BRAND_SCENES: PhotoScene[] = [
  {
    name: "Modern Studio + Laptop",
    details:
      "Framed waist-up in a sleek dark minimalist studio, holding an open silver laptop in one hand while facing the camera. Wearing a clean black crewneck t-shirt. Soft cyan and purple rim lighting in the background, crisp commercial photography, shallow depth of field, generous clean dark space in the upper third for bold headline text.",
  },
  {
    name: "Sunlit Coffee Shop Study",
    details:
      "Seated at a warm wooden cafe table with an open laptop and a ceramic coffee mug, facing the camera. Wearing a casual olive overshirt. Warm natural morning window light, lifestyle editorial photography, soft bokeh cafe background, generous clean open space in the upper third for high-contrast headline text.",
  },
  {
    name: "Cozy Night Study Desk",
    details:
      "Seated at a clean modern desk at night with a laptop and notebook, turning slightly toward the camera. Wearing a dark hoodie. Cozy warm desk lamp paired with subtle soft blue lighting, cinematic YouTuber thumbnail style, uncluttered upper third for bold typography.",
  },
  {
    name: "Bright Apple-Style Tech Ad",
    details:
      "Framed waist-up in a bright, clean off-white minimalist studio, holding a sleek laptop under one arm. Wearing a crisp white t-shirt and light denim jacket. Bright softbox commercial studio lighting, ultra-sharp editorial poster aesthetic, clean open space at the top for high-contrast black and electric-blue typography.",
  },
  {
    name: "High-Contrast Yellow Poster",
    details:
      "Bold editorial magazine cover style on a vibrant matte yellow studio backdrop (#FACC15), framed from the waist up holding a laptop. Wearing a clean black t-shirt. Sharp studio lighting, crisp black bold headline text positioned cleanly in the upper open space.",
  },
  {
    name: "Holographic AI Workspace",
    details:
      "Holding an open laptop in a dark modern office while subtle, clean glowing AI icons and light sparks float gently above the laptop screen. Wearing a fitted charcoal jacket. Cinematic teal-and-violet lighting, sharp focus on the person's face, clean negative space in the upper third for bold glowing white headline text.",
  },
  {
    name: "Outdoor Campus Rooftop",
    details:
      "Seated on a modern rooftop terrace at golden hour with a laptop resting on their lap, facing the camera. Wearing a casual smart-tech polo shirt. Soft sunset rim light, blurred city skyline in the background, crisp lifestyle photography, generous clean sky area in the upper third for bold readable text.",
  },
  {
    name: "Focused Whiteboard Mentor",
    details:
      "Standing beside a sleek frosted glass board with minimal clean diagram lines, holding a laptop in one hand and looking directly at the camera. Wearing a clean navy sweater. Bright modern university study room lighting, shallow depth of field, clean open upper space for bold headline text.",
  },
  {
    name: "Minimalist Deep Emerald Portrait",
    details:
      "Seated casually on a stool against a rich dark forest emerald studio backdrop (#064E3B), laptop resting on their lap while looking toward the camera. Wearing a warm cream t-shirt. Soft directional editorial lighting, clean warm-cream typography placed cleanly in the upper third.",
  },
  {
    name: "Retro-Modern Tech Zine",
    details:
      "Creative digital magazine cover layout with a light gray subtle grid background, framed cleanly holding a laptop, styled with crisp studio lighting and subtle lime-green graphic tape accents around the edges. Bold black-and-lime cutout headline strips positioned cleanly in the upper third.",
  },
];

export function pickRandomScene(): PhotoScene {
  return PERSONAL_BRAND_SCENES[Math.floor(Math.random() * PERSONAL_BRAND_SCENES.length)];
}

export function getPostFormatByName(name?: string): PostFormat | undefined {
  return name ? POST_FORMATS.find((f) => f.name === name) : undefined;
}
