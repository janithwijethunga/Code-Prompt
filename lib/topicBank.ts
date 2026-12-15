import type { PillarId } from "@/lib/contentRules";

// The evergreen topic bank: proven, save-worthy subjects the engine rotates through (about 70% of posts).
// Each topic points to an official page. The post is written from that page's text, so shortcuts and
// commands come from the docs rather than from the AI's memory.
//
// Add your own: copy a line, give it a new unique id, a pillar, 1 or 2 formats and an official URL.
// A topic won't come back for CONTENT_REPEAT_DAYS days (45 by default).
// For a list of tools, point to each tool's GitHub repo: the engine reads the README.

export interface BankTopic {
  id: string;
  pillar: PillarId;
  title: string;
  /** Formats that suit this topic (POST_FORMATS ids). The performance loop picks between them. */
  formats: string[];
  /** Short name of the source for people, e.g. "VS Code docs". */
  sourceName: string;
  /** The page the post is written from. */
  url: string;
  /** More pages for the same post (at most 3 in total are read). */
  extraUrls?: string[];
}

export const TOPIC_BANK: BankTopic[] = [
  // ---------------------------------------------------------------- AI prompts
  {
    id: "prompt-debugging",
    pillar: "ai_prompts",
    title: "5 prompts to debug code faster with AI",
    formats: ["prompt_pack"],
    sourceName: "OpenAI prompt engineering guide",
    url: "https://developers.openai.com/api/docs/guides/prompt-engineering",
  },
  {
    id: "prompt-structure",
    pillar: "ai_prompts",
    title: "Stop writing one-line prompts: the 4-part prompt",
    formats: ["before_after"],
    sourceName: "Claude prompting best practices",
    url: "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
  },
  {
    id: "prompt-examples",
    pillar: "ai_prompts",
    title: "Show, don't tell: give AI 2 examples and get better answers",
    formats: ["before_after", "explain_simply"],
    sourceName: "OpenAI prompt engineering guide",
    url: "https://developers.openai.com/api/docs/guides/prompt-engineering",
  },
  {
    id: "prompt-gemini-strategies",
    pillar: "ai_prompts",
    title: "3 prompt patterns that work in any AI chat",
    formats: ["prompt_pack"],
    sourceName: "Gemini prompting strategies",
    url: "https://ai.google.dev/gemini-api/docs/prompting-strategies",
  },
  {
    id: "prompt-readme",
    pillar: "ai_prompts",
    title: "3 prompts that write a clear README for your project",
    formats: ["prompt_pack"],
    sourceName: "GitHub Docs: About READMEs",
    url: "https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes",
  },
  {
    id: "prompt-commit-messages",
    pillar: "ai_prompts",
    title: "A prompt that writes Conventional Commit messages",
    formats: ["prompt_pack", "before_after"],
    sourceName: "Conventional Commits",
    url: "https://www.conventionalcommits.org/en/v1.0.0/",
  },

  // ---------------------------------------------------------------- Shortcuts
  {
    id: "vscode-multicursor",
    pillar: "shortcuts",
    title: "VS Code multi-cursor shortcuts that feel like magic",
    formats: ["cheatsheet"],
    sourceName: "VS Code docs: Basic editing",
    url: "https://code.visualstudio.com/docs/editing/codebasics",
  },
  {
    id: "vscode-navigation",
    pillar: "shortcuts",
    title: "8 VS Code shortcuts to jump around code fast",
    formats: ["cheatsheet"],
    sourceName: "VS Code docs: Code navigation",
    url: "https://code.visualstudio.com/docs/editing/editingevolved",
  },
  {
    id: "vscode-terminal",
    pillar: "shortcuts",
    title: "VS Code terminal tricks most people never find",
    formats: ["cheatsheet"],
    sourceName: "VS Code docs: Terminal basics",
    url: "https://code.visualstudio.com/docs/terminal/basics",
  },
  {
    id: "chrome-devtools-shortcuts",
    pillar: "shortcuts",
    title: "Chrome DevTools shortcuts for faster debugging",
    formats: ["cheatsheet"],
    sourceName: "Chrome DevTools docs",
    url: "https://developer.chrome.com/docs/devtools/shortcuts",
  },
  {
    id: "github-shortcuts",
    pillar: "shortcuts",
    title: "GitHub keyboard shortcuts that save clicks",
    formats: ["cheatsheet"],
    sourceName: "GitHub Docs: Keyboard shortcuts",
    url: "https://docs.github.com/en/get-started/accessibility/keyboard-shortcuts",
  },
  {
    id: "bash-moving",
    pillar: "shortcuts",
    title: "Terminal shortcuts to edit commands without the arrow keys",
    formats: ["cheatsheet"],
    sourceName: "GNU Bash manual",
    url: "https://www.gnu.org/software/bash/manual/html_node/Commands-For-Moving.html",
  },

  // ---------------------------------------------------------------- Cheatsheets
  {
    id: "git-undo",
    pillar: "cheatsheets",
    title: "Git commands for undoing mistakes",
    formats: ["cheatsheet", "mistake_fix"],
    sourceName: "Pro Git book",
    url: "https://git-scm.com/book/en/v2/Git-Basics-Undoing-Things",
  },
  {
    id: "git-branching",
    pillar: "cheatsheets",
    title: "Git branching cheatsheet for beginners",
    formats: ["cheatsheet"],
    sourceName: "Pro Git book",
    url: "https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging",
  },
  {
    id: "regex-basics",
    pillar: "cheatsheets",
    title: "Regex cheatsheet you'll actually use",
    formats: ["cheatsheet"],
    sourceName: "MDN regex cheatsheet",
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions/Cheatsheet",
  },
  {
    id: "docker-cli",
    pillar: "cheatsheets",
    title: "Docker commands for everyday work",
    formats: ["cheatsheet"],
    sourceName: "Docker CLI reference",
    url: "https://docs.docker.com/reference/cli/docker/",
  },
  {
    id: "sql-joins",
    pillar: "cheatsheets",
    title: "SQL joins explained in one picture",
    formats: ["explain_simply", "cheatsheet"],
    sourceName: "PostgreSQL tutorial: Joins",
    url: "https://www.postgresql.org/docs/current/tutorial-join.html",
  },
  {
    id: "python-fstrings",
    pillar: "cheatsheets",
    title: "Python f-string tricks in one cheatsheet",
    formats: ["cheatsheet"],
    sourceName: "Python tutorial",
    url: "https://docs.python.org/3/tutorial/inputoutput.html",
  },
  {
    id: "js-array-methods",
    pillar: "cheatsheets",
    title: "JavaScript array methods cheatsheet",
    formats: ["cheatsheet"],
    sourceName: "MDN: Array",
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array",
  },

  // ---------------------------------------------------------------- Dev tools
  {
    id: "cli-modern-tools",
    pillar: "dev_tools",
    title: "4 free CLI tools that replace slow habits",
    formats: ["tool_list"],
    sourceName: "Tool READMEs on GitHub",
    url: "https://github.com/BurntSushi/ripgrep",
    extraUrls: ["https://github.com/junegunn/fzf", "https://github.com/sharkdp/bat"],
  },
  {
    id: "github-cli",
    pillar: "dev_tools",
    title: "GitHub CLI commands that replace browser clicks",
    formats: ["cheatsheet", "tool_list"],
    sourceName: "GitHub CLI manual",
    url: "https://cli.github.com/manual/",
  },
  {
    id: "devtools-network",
    pillar: "dev_tools",
    title: "Chrome DevTools Network panel: 5 things to try",
    formats: ["tool_list", "cheatsheet"],
    sourceName: "Chrome DevTools docs",
    url: "https://developer.chrome.com/docs/devtools/network",
  },
  {
    id: "lazygit",
    pillar: "dev_tools",
    title: "Lazygit: Git in your terminal without memorizing commands",
    formats: ["explain_simply", "tool_list"],
    sourceName: "lazygit README",
    url: "https://github.com/jesseduffield/lazygit",
  },
  {
    id: "tldr-pages",
    pillar: "dev_tools",
    title: "tldr: the short version of any terminal command",
    formats: ["explain_simply"],
    sourceName: "tldr-pages README",
    url: "https://github.com/tldr-pages/tldr",
  },
  {
    id: "codespaces",
    pillar: "dev_tools",
    title: "Code in the browser with GitHub Codespaces",
    formats: ["explain_simply"],
    sourceName: "GitHub Docs: Codespaces",
    url: "https://docs.github.com/en/codespaces/overview",
  },

  // ---------------------------------------------------------------- AI for coding
  {
    id: "copilot-chat-cheatsheet",
    pillar: "ai_coding",
    title: "GitHub Copilot Chat commands cheatsheet",
    formats: ["cheatsheet"],
    sourceName: "GitHub Copilot Chat cheat sheet",
    url: "https://docs.github.com/en/copilot/reference/cheat-sheet",
  },
  {
    id: "vscode-ai-overview",
    pillar: "ai_coding",
    title: "The AI features already built into VS Code",
    formats: ["tool_list", "explain_simply"],
    sourceName: "VS Code docs: Build with AI",
    url: "https://code.visualstudio.com/docs/copilot/overview",
  },
  {
    id: "claude-md",
    pillar: "ai_coding",
    title: "CLAUDE.md: teach your AI coding agent your project once",
    formats: ["explain_simply", "before_after"],
    sourceName: "Claude Code docs: Memory",
    url: "https://code.claude.com/docs/en/memory",
  },
  {
    id: "ai-code-review-prompts",
    pillar: "ai_coding",
    title: "Before vs after: a code review prompt that finds real bugs",
    formats: ["before_after"],
    sourceName: "Claude prompting best practices",
    url: "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
  },
  {
    id: "ai-paste-mistakes",
    pillar: "ai_coding",
    title: "3 checks before you paste AI code into your project",
    formats: ["mistake_fix"],
    sourceName: "OpenAI prompt engineering guide",
    url: "https://developers.openai.com/api/docs/guides/prompt-engineering",
  },

  // ---------------------------------------------------------------- Career & learning
  {
    id: "github-profile-readme",
    pillar: "career",
    title: "Make a GitHub profile README in 10 minutes",
    formats: ["explain_simply", "cheatsheet"],
    sourceName: "GitHub Docs: Profile README",
    url: "https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/customizing-your-profile/managing-your-profile-readme",
  },
  {
    id: "commit-messages",
    pillar: "career",
    title: "7 rules for commit messages recruiters notice",
    formats: ["mistake_fix", "cheatsheet"],
    sourceName: "How to Write a Git Commit Message",
    url: "https://cbea.ms/git-commit/",
  },
  {
    id: "first-open-source",
    pillar: "career",
    title: "Your first open source contribution, step by step",
    formats: ["explain_simply"],
    sourceName: "Open Source Guides",
    url: "https://opensource.guide/how-to-contribute/",
  },
  {
    id: "semver",
    pillar: "career",
    title: "Version numbers explained: what 2.4.1 really means",
    formats: ["explain_simply"],
    sourceName: "Semantic Versioning",
    url: "https://semver.org/",
  },
  {
    id: "portfolio-readme",
    pillar: "career",
    title: "The README that makes a portfolio project stand out",
    formats: ["mistake_fix", "cheatsheet"],
    sourceName: "Make a README",
    url: "https://www.makeareadme.com/",
  },
  {
    id: "changelog",
    pillar: "career",
    title: "Keep a changelog like a senior developer",
    formats: ["explain_simply", "mistake_fix"],
    sourceName: "Keep a Changelog",
    url: "https://keepachangelog.com/en/1.1.0/",
  },
];

/** Rotation key for a bank topic. */
export const bankKey = (id: string) => `bank:${id}`;

/**
 * Bank topics for `pillar` (or all) that weren't used in the last `repeatDays` days, least recently used first.
 * When every topic was used recently, the oldest ones come back first, so there's always something to post.
 */
export function availableBankTopics(
  used: Array<{ key: string; day: string }>,
  { pillar, repeatDays, today }: { pillar?: PillarId; repeatDays: number; today: string }
): BankTopic[] {
  const lastUsed = new Map<string, string>();
  for (const u of used) {
    const prev = lastUsed.get(u.key);
    if (!prev || u.day > prev) lastUsed.set(u.key, u.day);
  }
  const cutoff = shiftDay(today, -repeatDays);
  const pool = TOPIC_BANK.filter((t) => !pillar || t.pillar === pillar);
  const fresh = pool.filter((t) => {
    const day = lastUsed.get(bankKey(t.id));
    return !day || day < cutoff;
  });
  const list = fresh.length > 0 ? fresh : pool;
  // Never used first, then the longest ago.
  return [...list].sort((a, b) => (lastUsed.get(bankKey(a.id)) ?? "").localeCompare(lastUsed.get(bankKey(b.id)) ?? ""));
}

/** YYYY-MM-DD plus `days` (negative for earlier). */
export function shiftDay(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
