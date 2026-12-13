import { describe, expect, it } from "vitest";
import {
  cleanCaption,
  findBannedPhrases,
  limitHashtags,
  parseGeneratedPost,
  parseHooks,
  parseTopics,
} from "@/lib/validate";
import { extractAndParseJson } from "@/lib/groq";
import {
  DEFAULT_OPTIONS,
  POST_FORMATS,
  getPostFormat,
  getPostFormatByName,
  pickPostFormat,
  readOptions,
} from "@/lib/contentRules";

describe("parseTopics", () => {
  it("drops bad items and duplicates, and renumbers ids", () => {
    const topics = parseTopics({
      topics: [
        { id: "1", tag: "career", title: "Tech CV red flags", summary: "s" },
        { id: "1", tag: "x", title: "tech cv red flags", summary: "dup" },
        { title: "" },
        "not an object",
        { tag: "privacy", title: "Why 2FA matters" },
      ],
    });
    expect(topics.map((t) => t.id)).toEqual(["1", "2"]);
    expect(topics[0].tag).toBe("CAREER");
    expect(topics[1].summary).toBe("");
  });

  it("keeps only known formats and uses the pillar's tag", () => {
    const topics = parseTopics({
      topics: [
        { title: "Git undo cheatsheet", pillar: "cheatsheets", format: "cheatsheet" },
        { title: "Something else", tag: "misc", format: "made_up" },
      ],
    });
    expect(topics[0]).toMatchObject({ tag: "CHEATSHEET", format: "cheatsheet" });
    expect(topics[1]).toMatchObject({ tag: "MISC", format: undefined });
  });

  it("returns [] for garbage", () => {
    expect(parseTopics(null)).toEqual([]);
    expect(parseTopics({ topics: "nope" })).toEqual([]);
  });
});

describe("parseHooks", () => {
  it("keeps at most 3 hooks with text", () => {
    const hooks = parseHooks({ hooks: [{ text: "a" }, { text: "" }, { text: "b" }, { text: "c" }, { text: "d" }] });
    expect(hooks.map((h) => h.text)).toEqual(["a", "b", "c"]);
  });
});

describe("parseGeneratedPost", () => {
  const fallback = {
    title: "T",
    post_format: "F",
    post_format_id: "f",
    style_theme: "S",
    image_style: "card" as const,
  };

  it("rejects posts missing a caption or image prompt", () => {
    expect(parseGeneratedPost({ post_caption: "x" }, fallback)).toBeNull();
  });

  it("forces our format and scene", () => {
    const post = parseGeneratedPost(
      { post_caption: "**Hi**", image_prompt: "p", post_format: "Other", style_theme: "Other" },
      fallback
    );
    expect(post).toMatchObject({ post_format: "F", style_theme: "S", post_caption: "Hi", title: "T" });
  });

  it("reads graphic text and the fact-check list", () => {
    const post = parseGeneratedPost(
      {
        post_caption: "x",
        image_prompt: "p",
        graphic_text: { headline: "8 VS CODE SHORTCUTS", badge: "Save This", lines: ["a", "", "b", 3] },
        fact_check: ["Ctrl+D selects next match", ""],
      },
      fallback
    );
    expect(post?.graphic_text).toEqual({ headline: "8 VS CODE SHORTCUTS", badge: "Save This", lines: ["a", "b"] });
    expect(post?.fact_check).toEqual(["Ctrl+D selects next match"]);
  });
});

describe("cleanCaption", () => {
  it("strips markdown and fixes escaped newlines", () => {
    expect(cleanCaption("### Title\\n\\n**bold** text\n\n\n\nend")).toBe("Title\n\nbold text\n\nend");
  });
});

describe("findBannedPhrases", () => {
  it("matches whole words, any case, curly apostrophes", () => {
    expect(findBannedPhrases("This will UNLOCK your grades")).toContain("unlock");
    expect(findBannedPhrases("In today’s fast-paced world")).toContain("in today's fast-paced world");
    expect(findBannedPhrases("unlocked")).not.toContain("unlock");
  });
});

describe("limitHashtags", () => {
  it("keeps the first 5 unique hashtags on one last line", () => {
    const caption = "Tip one\n\n#a #b #A\n#c #d #e #f";
    expect(limitHashtags(caption)).toBe("Tip one\n\n#a #b #c #d #e");
  });
  it("leaves captions without hashtags alone", () => {
    expect(limitHashtags("no tags here")).toBe("no tags here");
  });
});

describe("extractAndParseJson", () => {
  it("handles code fences and surrounding text", () => {
    expect(extractAndParseJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractAndParseJson('Sure! {"a":2} hope this helps')).toEqual({ a: 2 });
  });
});

describe("post formats", () => {
  it("picks the tool list format for tool topics", () => {
    expect(pickPostFormat("5 free tools for exams").id).toBe("tool_list");
  });
  it("matches cheatsheet and prompt topics", () => {
    expect(pickPostFormat("7 Git commands for undoing mistakes").id).toBe("cheatsheet");
    expect(pickPostFormat("3 prompts to write better READMEs").id).toBe("prompt_pack");
  });
  it("prefers the chosen format over the topic's words", () => {
    expect(pickPostFormat("5 free tools", "mistake_fix").id).toBe("mistake_fix");
  });
  it("looks formats up by id", () => {
    expect(getPostFormat("cheatsheet")?.name).toBe("Cheatsheet");
  });
  it("looks formats up by name", () => {
    expect(getPostFormatByName(POST_FORMATS[2].name)).toBe(POST_FORMATS[2]);
    expect(getPostFormatByName("nope")).toBeUndefined();
  });
});

describe("readOptions", () => {
  it("falls back to defaults for unknown values", () => {
    expect(readOptions({ audience: "aliens", tone: 3, imageStyle: "card", formatId: "nope", pillar: "x" })).toEqual({
      ...DEFAULT_OPTIONS,
      formatId: undefined,
      pillar: undefined,
    });
  });
  it("keeps valid choices", () => {
    expect(readOptions({ audience: "students", tone: "bold", imageStyle: "person", formatId: "Cheatsheet", pillar: "shortcuts" })).toEqual({
      audience: "students",
      tone: "bold",
      imageStyle: "person",
      formatId: "cheatsheet",
      pillar: "shortcuts",
    });
  });
});
