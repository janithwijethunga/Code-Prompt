// Everything the AI is told about the page: who it's for, what to post, and how posts look.
// Change the page's direction here; the API routes only assemble these pieces.

export interface PhotoScene {
  name: string;
  details: string;
}

export type AudienceId = "devs" | "students";
export type ToneId = "friendly" | "bold" | "playful";
export type ImageStyleId = "person" | "card";
export type PillarId = "ai_prompts" | "dev_tools" | "shortcuts" | "cheatsheets" | "ai_coding" | "career";

export interface PostFormat {
  id: string;
  name: string;
  goal: string;
  referencePhoto: string;
  expressionDirection: string;
  captionStructure: string;
  imageHeadlineGuide: string;
  /** The one action this format asks for, placed just before the follow line. */
  callToAction: string;
  /** Topic words that point to this format when no format was chosen. */
  keywords: RegExp;
}

/** What the person picks on the page. Everything is optional; defaults fit the page's bio. */
export interface GenerationOptions {
  audience: AudienceId;
  tone: ToneId;
  imageStyle: ImageStyleId;
  /** A POST_FORMATS id, or undefined to pick from the topic. */
  formatId?: string;
  /** Limit topic ideas to one pillar, or undefined for a mix. */
  pillar?: PillarId;
}

export const BRAND_CONFIG = {
  pageName: "Code & Prompt",
  handle: "@codeandprompt",
  signature: "— Code & Prompt ✦",
  baseHashtag: "#codeandprompt",
  promise: "daily AI prompts, dev tools & coding cheatsheets",
  model: "openai/gpt-oss-120b",
  metaApiVersion: "v26.0",
};

export const DEFAULT_OPTIONS: GenerationOptions = {
  audience: "devs",
  tone: "friendly",
  imageStyle: "card",
};

// Settings per step. Lower temperature = more accurate, higher = more varied.
export const MODEL_SETTINGS = {
  topics: { temperature: 0.9, presencePenalty: 0.5 },
  writer: { temperature: 0.6 },
  // The auditor checks facts, so it gets more thinking time and room to answer.
  auditor: { temperature: 0.2, reasoningEffort: "medium" as const, maxTokens: 12_000 },
  hooks: { temperature: 0.9 },
  image: { temperature: 0.7 },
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
  // Facebook shows fewer posts that push people to react, tag or share ("engagement bait").
  "tag a friend",
  "tag someone",
  "share this with",
  "comment yes",
  "type yes",
  "like if",
  "smash that",
];

// ---------------------------------------------------------------------------
// Audiences
// ---------------------------------------------------------------------------

export const AUDIENCES: Record<AudienceId, { label: string; who: string; rules: string }> = {
  devs: {
    label: "Developers & CS students",
    who: "Beginner to mid-level developers, CS students and self-taught coders who use VS Code, Git, the terminal and AI tools (ChatGPT, Claude, Copilot, Cursor) every day.",
    rules: `
AUDIENCE RULES (DEVELOPERS):
- Common dev words are fine (Git, API, terminal, VS Code, repo, commit, prompt). Explain anything rarer in 5 words or fewer.
- Short code, commands, shortcuts and prompts are WELCOME. They are the value people save.
- Put every command, shortcut or code line on its own line, in plain text, with no code fences or backticks.
- Keep any code snippet to 5 lines or fewer. Prefer one-liners.
- Name the OS for keyboard shortcuts when it differs (e.g. 'Ctrl+D (Cmd+D on Mac)').
- Only use real, current tools, commands and shortcuts you are certain of. If you are not sure one exists, leave it out.
`,
  },
  students: {
    label: "Students (no code)",
    who: "High school and university students and everyday learners who want to study smarter with AI and understand tech in plain words.",
    rules: `
AUDIENCE RULES (STUDENTS):
- Zero programming code and zero terminal commands. Copy-paste AI prompts are fine.
- No academic or enterprise jargon. If a first-year non-CS student wouldn't know a word, replace it.
- Use study-life moments (exam night, group projects, lecture notes, internships) as examples.
- Only name real, free or freemium tools that exist today.
`,
  },
};

export const TONES: Record<ToneId, { label: string; rules: string }> = {
  friendly: {
    label: "Friendly mentor",
    rules: "TONE: Warm, encouraging mentor talking to a friend. Plain words, short sentences, 2 to 4 emojis in the whole caption.",
  },
  bold: {
    label: "Bold & direct",
    rules: "TONE: Confident and direct, no filler. Short punchy lines, strong verbs, at most 3 emojis.",
  },
  playful: {
    label: "Playful & nerdy",
    rules: "TONE: Light, nerdy humor and relatable dev jokes, but every line still teaches something. Up to 5 emojis.",
  },
};

// ---------------------------------------------------------------------------
// Content pillars: what the page posts about
// ---------------------------------------------------------------------------

export const PILLARS: Record<PillarId, { label: string; tag: string; about: string; examples: string[] }> = {
  ai_prompts: {
    label: "AI prompts",
    tag: "AI PROMPTS",
    about: "Copy-paste prompts for ChatGPT, Claude or Gemini that do one useful job well",
    examples: ["5 prompts to debug code faster", "The prompt that writes your README", "3 prompts to learn any new framework"],
  },
  dev_tools: {
    label: "Dev tools",
    tag: "DEV TOOLS",
    about: "Free tools, VS Code extensions, CLI tools and websites developers can use today",
    examples: ["6 VS Code extensions worth installing", "5 free sites to test APIs", "4 CLI tools that replace slow GUIs"],
  },
  shortcuts: {
    label: "Coding shortcuts",
    tag: "SHORTCUTS",
    about: "Keyboard shortcuts, editor tricks and one-liners that save time",
    examples: ["8 VS Code shortcuts that save an hour a week", "Chrome DevTools tricks", "Terminal shortcuts nobody taught you"],
  },
  cheatsheets: {
    label: "Cheatsheets",
    tag: "CHEATSHEET",
    about: "Compact reference lists for one tool or language: Git, regex, SQL, Linux, Python, CSS",
    examples: ["Git commands for fixing mistakes", "Regex cheatsheet for beginners", "SQL joins in one picture"],
  },
  ai_coding: {
    label: "AI for coding",
    tag: "AI + CODE",
    about: "Practical workflows with Copilot, Claude, ChatGPT or Cursor for writing, reviewing and understanding code",
    examples: ["How to make AI explain legacy code", "Before vs after: a better code review prompt", "AI mistakes to check before you paste"],
  },
  career: {
    label: "Career & learning",
    tag: "CAREER",
    about: "Portfolio, GitHub profile, interviews and learning habits for developers",
    examples: ["GitHub profile README in 10 minutes", "Tech CV mistakes recruiters spot", "Escape tutorial hell with one habit"],
  },
};

export const PILLAR_IDS = Object.keys(PILLARS) as PillarId[];

// ---------------------------------------------------------------------------
// Post formats
// ---------------------------------------------------------------------------

export const POST_FORMATS: PostFormat[] = [
  {
    id: "cheatsheet",
    name: "Cheatsheet",
    goal: "Maximize Saves: a compact reference people come back to",
    referencePhoto: "explaining.jpg",
    expressionDirection:
      "Confident, friendly 'here's the trick' expression, slight smile, one hand gesturing toward the open headline space as if presenting a reference card.",
    captionStructure: `
FORMAT: CHEATSHEET
1. HOOK (2 short lines before 'See more'):
   - Line 1 (under 110 chars): the time or pain this cheatsheet saves, with a specific number + 1 emoji.
   - Line 2: who it's for, then a bridge line like 'Save this one 👇'.
2. THE CHEATSHEET (6 to 10 items):
   - One item per line: the exact shortcut, command or snippet, then ' → ' and what it does in 3 to 8 words.
   - Group into 2 or 3 tiny labeled groups if it helps (e.g. 'Undo stuff:', 'Branches:').
3. PRO TIP:
   - '💡 Pro tip:' 1 or 2 short sentences with the one item most people don't know.
4. QUESTION:
   - 1 genuine question about which item they'll use first, or what to add.
`,
    imageHeadlineGuide: `
- Headline (2 to 5 words, include the tool name): e.g. 'GIT UNDO CHEATSHEET', '8 VS CODE SHORTCUTS'.
- Badge (2 to 3 words): e.g. 'Save This', 'Copy & Keep'.
- Card lines: the 4 or 5 most useful items from the caption, each under 6 words.
`,
    callToAction: "Save this so it's there next time you need it 🔖",
    keywords: /\b(cheat ?sheet|shortcuts?|commands?|cheats|reference|hotkeys?|one-liners?|regex|git|sql|linux|terminal)\b/,
  },
  {
    id: "prompt_pack",
    name: "Copy-Paste Prompt Pack",
    goal: "Saves and shares: prompts people use right away",
    referencePhoto: "excited.jpg",
    expressionDirection:
      "Excited, bright genuine smile with raised eyebrows, pointing upward toward the headline space as if sharing a great discovery.",
    captionStructure: `
FORMAT: COPY-PASTE PROMPT PACK
1. HOOK (2 short lines before 'See more'):
   - Line 1 (under 110 chars): a specific job AI does badly with lazy prompts, or a result these prompts get + 1 emoji.
   - Line 2: bridge line promising the prompts (e.g. '3 prompts to copy 👇').
2. THE PROMPTS (3 to 5):
   - Number each (1️⃣, 2️⃣, 3️⃣...) with a 2 to 4 word label.
   - The full prompt on its own line in single quotes, word for word, with [BRACKETS] for the parts to fill in.
   - 'Best for:' one short line.
3. WHY THEY WORK:
   - '💡 Why they work:' 1 or 2 sentences on the pattern (role, context, format, constraints).
4. QUESTION:
   - 1 genuine question about what they'll use it for.
`,
    imageHeadlineGuide: `
- Headline (2 to 5 words, include a number): e.g. '5 DEBUGGING PROMPTS', '3 PROMPTS FOR READMES'.
- Badge (2 to 3 words): e.g. 'Copy-Paste Ready', 'Works In Any AI'.
- Card lines: the label of each prompt, each under 6 words.
`,
    callToAction: "Save these for your next coding session 🔖",
    keywords: /\b(prompts?|chatgpt|claude|gemini|ask ai|copilot)\b/,
  },
  {
    id: "before_after",
    name: "Before vs. After",
    goal: "Instant visible proof that makes people save and share",
    referencePhoto: "skeptical.jpg",
    expressionDirection:
      "Skeptical 'wait a second' expression, one eyebrow slightly raised, holding one hand up in a gentle pause gesture.",
    captionStructure: `
FORMAT: BEFORE VS. AFTER
1. HOOK (2 short lines before 'See more'):
   - Line 1 (under 110 chars): the common lazy way (a prompt, a command or a bit of code) and the problem it causes + 1 emoji.
   - Line 2: bridge line (e.g. 'Here's the fix 👇').
2. SIDE BY SIDE:
   - '❌ Before:' the exact realistic version most people write.
   - 'Why it hurts:' 1 short sentence.
   - '✅ After:' the exact better version, ready to copy.
3. WHAT CHANGED (3 short lines with emojis):
   - Each tweak in 1 short sentence.
4. TEMPLATE:
   - '📋 Reusable version:' the 'after' with [BRACKETS] for the parts to change.
5. QUESTION:
   - 1 genuine question.
`,
    imageHeadlineGuide: `
- Headline (2 to 5 words, curiosity or tension): e.g. 'STOP PROMPTING LIKE THIS', 'FIX THIS GIT HABIT'.
- Badge (2 to 3 words): e.g. 'Before vs After'.
- Card lines: '❌' then the before in under 6 words, '✅' then the after in under 6 words.
`,
    callToAction: "Save this and try the 'after' version today 🔖",
    keywords: /\b(before|after|instead|better way|stop|fix|upgrade|refactor)\b/,
  },
  {
    id: "tool_list",
    name: "Free Tool List",
    goal: "Saves and private shares to friends and group chats",
    referencePhoto: "excited.jpg",
    expressionDirection:
      "Excited, energetic expression with a bright genuine smile and raised eyebrows, gesturing enthusiastically as if sharing an awesome discovery.",
    captionStructure: `
FORMAT: FREE TOOL LIST
1. HOOK (2 short lines before 'See more'):
   - Line 1 (under 110 chars): a relatable task that wastes time, and the promise of tools that fix it + 1 emoji.
   - Line 2: bridge line (e.g. '5 free ones worth bookmarking 👇').
2. THE LIST (4 or 5 real tools that exist today):
   - Number each (1️⃣, 2️⃣...) with the exact tool name.
   - 1 short sentence on what it does.
   - 'Use it for:' 1 concrete task.
   - Say 'free plan' rather than 'free' if it has paid tiers.
3. COMBO:
   - '💡 Best combo:' 1 or 2 sentences pairing 2 of the tools.
4. QUESTION:
   - 1 genuine question about which they'll try first or what they use instead.
`,
    imageHeadlineGuide: `
- Headline (2 to 5 words, MUST include a number): e.g. '5 FREE DEV TOOLS', '6 VS CODE EXTENSIONS'.
- Badge (2 to 3 words): e.g. 'Bookmark These', 'All Free'.
- Card lines: the tool names, one per line.
`,
    callToAction: "Save the list so these are easy to find later 🔖",
    keywords: /\b(tools?|apps?|free|websites?|sites?|extensions?|resources?|libraries)\b/,
  },
  {
    id: "explain_simply",
    name: "Explained Simply",
    goal: "Easy 30-second read that people share with beginners",
    referencePhoto: "explaining.jpg",
    expressionDirection:
      "Warm, friendly 'aha!' expression, leaning slightly forward with open posture as if explaining a concept to a friend over coffee.",
    captionStructure: `
FORMAT: EXPLAINED SIMPLY
1. HOOK (2 short lines before 'See more'):
   - Line 1 (under 110 chars): a moment where someone hears the term and nods along without getting it + 1 emoji.
   - Line 2: promise a 30-second explanation (e.g. 'Here it is in plain English 👇').
2. THE ANALOGY:
   - '💡 Think of it like this:' an everyday analogy in 3 short sentences.
3. HOW IT MAPS (3 short lines with emojis):
   - Each part of the analogy matched to the real thing in 1 sentence.
4. WHERE YOU'LL SEE IT:
   - 1 or 2 sentences with a concrete example (and for developers, one tiny real example on its own line).
5. QUESTION:
   - 1 genuine question about what to explain next.
`,
    imageHeadlineGuide: `
- Headline (2 to 5 words): e.g. 'HOW APIS WORK', 'WHAT IS A GIT REBASE?'.
- Badge (2 to 3 words): e.g. '30-Second Read', 'Plain English'.
- Card lines: 3 short 'X = Y' analogy lines.
`,
    callToAction: "Save this for the next time someone asks you 🔖",
    keywords: /\b(how |what is|what are|explained|analogy|works|difference between|vs)\b/,
  },
  {
    id: "mistake_fix",
    name: "Mistakes & Fixes",
    goal: "Comments and reach to non-followers through a strong opinion",
    referencePhoto: "serious.jpg",
    expressionDirection:
      "Calm, serious, confident expression with direct eye contact into the lens, composed posture that signals honest authority.",
    captionStructure: `
FORMAT: MISTAKES & FIXES
1. HOOK (2 short lines before 'See more'):
   - Line 1 (under 110 chars): a common mistake or myth almost everyone makes, stated boldly + 1 emoji.
   - Line 2: challenge it in 1 punchy sentence, then 'Here's what to do instead 👇'.
2. MISTAKES (3):
   - Number each (1️⃣, 2️⃣, 3️⃣): '❌' the mistake in 1 line, then '✅' the fix in 1 line with a concrete example.
3. TAKEAWAY:
   - '📌 Remember:' 1 punchy line worth saving.
4. QUESTION:
   - 1 genuine question asking whether they agree or what they'd add.
`,
    imageHeadlineGuide: `
- Headline (2 to 5 words, bold): e.g. '3 GIT MISTAKES', 'STOP PASTING AI CODE BLINDLY'.
- Badge (2 to 3 words): e.g. 'Read Before Coding', 'Fix These'.
- Card lines: the 3 mistakes, each under 6 words.
`,
    callToAction: "Save this before your next project 🔖",
    keywords: /\b(myths?|mistakes?|truth|trap|habits?|wrong|avoid|never|don'?t)\b/,
  },
];

export const POST_FORMAT_IDS = POST_FORMATS.map((f) => f.id);

/** Look a format up by id or by display name. */
export function getPostFormat(idOrName?: string): PostFormat | undefined {
  if (!idOrName) return undefined;
  const key = idOrName.trim().toLowerCase();
  return POST_FORMATS.find((f) => f.id === key || f.name.toLowerCase() === key);
}

/** Kept so older callers still work. */
export function getPostFormatByName(name?: string): PostFormat | undefined {
  return getPostFormat(name);
}

/** Use the chosen format if there is one, otherwise match the topic's words, otherwise pick at random. */
export function pickPostFormat(topic = "", preferredId?: string): PostFormat {
  const preferred = getPostFormat(preferredId);
  if (preferred) return preferred;

  const t = topic.toLowerCase();
  const match = POST_FORMATS.find((f) => f.keywords.test(t));
  return match ?? POST_FORMATS[Math.floor(Math.random() * POST_FORMATS.length)];
}

const AUDIENCE_IDS = ["devs", "students"] as const;
const TONE_IDS = ["friendly", "bold", "playful"] as const;
const IMAGE_STYLE_IDS = ["person", "card"] as const;

/** Accept only known values from the page; anything else falls back to the default. */
export function readOptions(raw: unknown): GenerationOptions {
  const b = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

  const formatId = typeof b.formatId === "string" ? getPostFormat(b.formatId)?.id : undefined;
  const pillar =
    typeof b.pillar === "string" && (PILLAR_IDS as string[]).includes(b.pillar) ? (b.pillar as PillarId) : undefined;

  return {
    audience: pick(b.audience, AUDIENCE_IDS, DEFAULT_OPTIONS.audience),
    tone: pick(b.tone, TONE_IDS, DEFAULT_OPTIONS.tone),
    imageStyle: pick(b.imageStyle, IMAGE_STYLE_IDS, DEFAULT_OPTIONS.imageStyle),
    formatId,
    pillar,
  };
}

// ---------------------------------------------------------------------------
// Topic rules
// ---------------------------------------------------------------------------

export function buildTopicRules(options: GenerationOptions): string {
  const audience = AUDIENCES[options.audience];
  const pillarIds = options.pillar ? [options.pillar] : PILLAR_IDS;
  const pillarList = pillarIds
    .map((id) => `  - ${id} (${PILLARS[id].tag}): ${PILLARS[id].about}. Examples: ${PILLARS[id].examples.join("; ")}`)
    .join("\n");
  const formatList = POST_FORMATS.map((f) => `  - ${f.id}: ${f.name} (${f.goal})`).join("\n");

  return `
PAGE: '${BRAND_CONFIG.pageName}' posts ${BRAND_CONFIG.promise}.
AUDIENCE: ${audience.who}
${audience.rules}
CONTENT PILLARS (every topic must sit inside one of these):
${pillarList}

POST FORMATS (suggest the best one per topic):
${formatList}

TOPIC RULES:
- Every topic is PRACTICAL: the reader can copy, install, type or try something within 5 minutes of reading.
- Be specific: name the tool, language or task, and use a number when it's a list ('7 Git commands for undoing mistakes', not 'Git tips').
- The title is the promise the post makes, under 70 characters, in everyday words.
- News headlines are only inspiration. Never just rewrite a headline or report news. Use one only if it leads to a practical how-to, and at most 2 of the 5 topics may come from news.
- Skip academic research, company earnings, lawsuits, funding rounds and anything the reader can't use today.
- ${
    options.pillar
      ? `All 5 topics come from the ${PILLARS[options.pillar].tag} pillar, each with a different angle and format.`
      : "Use 5 DIFFERENT pillars and at least 3 different formats in the batch."
  }
`;
}

// ---------------------------------------------------------------------------
// Caption, image and auditor rules
// ---------------------------------------------------------------------------

export function buildCaptionRules(options: GenerationOptions, format: PostFormat): string {
  return `
${AUDIENCES[options.audience].rules}
${TONES[options.tone].rules}

GLOBAL WRITING RULES:
- ONE complete, self-contained Facebook caption. Never send people to the comments or a link for the main content.
- Length: 120 to 220 words (a cheatsheet may go to 260 words). Cut anything that doesn't teach.
- Plain text ONLY: no markdown, no code fences, no backticks, no **bold**, no ### headers. Use line breaks and emojis.
- Mobile readability: 1 or 2 short sentences per paragraph, and a blank line between sections.
- FIRST LINE: under 110 characters, specific (a number, a tool name or a concrete moment), and makes people tap 'See more'. Never open with a greeting or a question like 'Did you know'.
- Ask at most ONE question, and make it a genuine one. Never ask people to tag, share, like or type a word (Facebook shows fewer posts that do).
- BANNED PHRASES (never use): ${BANNED_PHRASES.join(", ")}.
- END the caption with exactly these lines, in this order:
  "${format.callToAction}"
  "Follow ${BRAND_CONFIG.pageName} for ${BRAND_CONFIG.promise}."
  "${BRAND_CONFIG.signature}"
  A last line with "${BRAND_CONFIG.baseHashtag}" plus 2 to 4 SPECIFIC hashtags for this topic (e.g. #vscode #git #promptengineering, never generic ones like #tech #ai #viral). 3 to 5 hashtags in total.
`;
}

export function buildImagePromptRules(style: ImageStyleId): string {
  if (style === "card") {
    return `
IMAGE PROMPT RULES (CHEATSHEET CARD, NO PEOPLE):
- A flat, clean graphic design card, NOT a photo. No people, no hands, no faces.
- ASPECT RATIO: vertical 4:5 (1080x1350).
- Layout from top to bottom: the headline in large bold letters, a small accent pill with the badge text, then the card lines as a numbered or bulleted list, then a tiny watermark '${BRAND_CONFIG.handle}' in a bottom corner.
- Use the EXACT words from graphic_text and no other words. At most 5 card lines, each under 6 words, so every word stays readable on a phone.
- Very high contrast, large text with generous spacing, a monospace font for commands and shortcuts, and a clean sans-serif for the headline.
- Use the assigned color theme for the background and accents.
- Ask for crisp, correctly spelled text. Never write label words like 'HEADLINE', 'BADGE' or 'CARD LINES' in the prompt, only the actual words to draw.
`;
  }

  return `
IMAGE PROMPT RULES (PERSONAL-BRAND PHOTO):
- Must start verbatim with: "Use the person from the uploaded reference photo, keeping their exact face, hairstyle, skin tone, and natural likeness."
- Combine the Assigned Photo Scenario (setting, outfit, lighting) with the Assigned Expression & Pose so the face matches the emotion of the post.
- ASPECT RATIO: vertical 4:5 portrait (1080x1350).
- Frame the person in the lower two-thirds so the headline in the upper third never touches their forehead, hair or face.
- Text on the image is ONLY the headline and the badge from graphic_text, nothing else (no card lines on a photo).
- Write text placement naturally so the generator only draws the actual words (never label words like 'HEADLINE' or 'BADGE').
- Example phrasing: "In the clean open space at the top, place large bold headline text reading '8 VS CODE SHORTCUTS' with a smaller bright accent pill below it reading 'Save This'."
- Add a tiny subtle bottom-corner watermark reading '${BRAND_CONFIG.handle}'.
- Specify natural skin texture, sharp focus on the eyes, and crisp, correctly spelled text.
`;
}

export const AUDITOR_RULES = `
AUDIT & UPGRADE CHECKLIST:
1. ACCURACY FIRST: Check every shortcut, command, code line, tool name, price claim and feature. Fix anything wrong. If you are not sure something is real or current, remove it or replace it with one you are sure of. List every claim worth double-checking (shortcuts, commands, 'free' claims, version-specific features) in fact_check as short items.
2. AUDIENCE FIT: Read the caption as the audience. Replace any word they wouldn't know. Keep code and commands only if the audience rules allow them.
3. HOOK: Line 1 is under 110 characters, specific (a number, tool name or concrete moment), and is not a greeting or a vague question.
4. NO FLUFF: Replace generic advice ('be specific', 'work smarter') with exact prompts, commands, tool names or steps.
5. LENGTH & SCANNING: 120 to 220 words (260 for a cheatsheet), short paragraphs, blank lines between sections.
6. ENDING: The caption ends with the call to action, the follow line, the signature and ONE hashtag line with 3 to 5 specific hashtags. Remove any request to tag, share, like or type a word, and keep at most one genuine question.
7. CLEANUP: Remove banned phrases and all markdown (**bold**, ###, backticks, code fences).
8. GRAPHIC & IMAGE: graphic_text matches the caption, the headline is 2 to 5 easy-to-spell words, card lines are at most 5 and each under 6 words. The image prompt uses exactly those words, 4:5 vertical, and follows the image rules.
`;

// ---------------------------------------------------------------------------
// Visual themes
// ---------------------------------------------------------------------------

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

// Color themes for cheatsheet cards. Keeping one or two as a signature look makes posts recognizable.
export const CARD_THEMES: PhotoScene[] = [
  {
    name: "Dark Editor",
    details:
      "Near-black background (#0D1117) like a code editor, white headline, cyan (#22D3EE) and purple (#A855F7) accents, subtle rounded card with a thin border, three small window dots in the top-left corner.",
  },
  {
    name: "Terminal Green",
    details:
      "Pure black terminal background, bright green (#22C55E) monospace text, a cursor block after the headline, thin green divider lines between list items.",
  },
  {
    name: "Clean Paper",
    details:
      "Off-white paper background (#FAFAF7), black bold headline, electric-blue (#2563EB) numbers and accents, soft drop shadow under a white rounded card.",
  },
  {
    name: "Brand Gradient",
    details:
      "Deep navy background (#07090E) with a soft cyan-to-purple gradient glow in one corner, white text, list items in rounded dark pills with cyan numbers.",
  },
  {
    name: "Yellow Sticky Note",
    details:
      "Bright matte yellow background (#FACC15), black bold headline, list items in black monospace, a small hand-drawn arrow doodle, high-contrast and poster-like.",
  },
];

export function scenesFor(style: ImageStyleId): PhotoScene[] {
  return style === "card" ? CARD_THEMES : PERSONAL_BRAND_SCENES;
}

export function pickRandomScene(style: ImageStyleId = "person"): PhotoScene {
  const list = scenesFor(style);
  return list[Math.floor(Math.random() * list.length)];
}
