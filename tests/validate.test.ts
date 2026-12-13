import { describe, expect, it } from "vitest";
import { cleanCaption, findBannedPhrases, parseGeneratedPost, parseHooks, parseTopics } from "@/lib/validate";
import { extractAndParseJson } from "@/lib/groq";
import { POST_FORMATS, getPostFormatByName, pickPostFormat } from "@/lib/contentRules";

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
  const fallback = { title: "T", post_format: "F", style_theme: "S" };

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
  it("looks formats up by name", () => {
    expect(getPostFormatByName(POST_FORMATS[2].name)).toBe(POST_FORMATS[2]);
    expect(getPostFormatByName("nope")).toBeUndefined();
  });
});
