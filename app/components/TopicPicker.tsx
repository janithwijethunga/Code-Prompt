import { useState } from "react";
import { getPostFormat } from "@/lib/contentRules";
import type { TopicItem } from "@/lib/types";

interface Props {
  topics: TopicItem[];
  selectedTopic: string;
  fetchingTopics: boolean;
  generatingPost: boolean;
  onFetchTopics: () => void;
  /** format is the topic's suggested format id, when it has one. */
  onPickTopic: (title: string, format?: string) => void;
}

export function TopicPicker({
  topics,
  selectedTopic,
  fetchingTopics,
  generatingPost,
  onFetchTopics,
  onPickTopic,
}: Props) {
  const [customTopic, setCustomTopic] = useState("");

  return (
    <section id="step-topic" className="scroll-mt-24 bg-[#0F1422] p-6 rounded-xl border border-gray-800 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-cyan-400 uppercase tracking-wide">
            1. Choose a topic
          </h2>
          <p className="text-xs text-gray-400">
            Get ideas from this week&apos;s dev news and new tools (skipping what your Page already posted), or type
            your own.
          </p>
        </div>
        <button
          onClick={onFetchTopics}
          disabled={fetchingTopics}
          className="bg-purple-600 hover:bg-purple-500 text-white font-medium px-5 py-2.5 rounded-lg text-sm transition-all disabled:opacity-50 cursor-pointer shrink-0"
        >
          {fetchingTopics ? "Finding ideas..." : topics.length > 0 ? "💡 Suggest 5 more" : "💡 Suggest 5 ideas"}
        </button>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (customTopic.trim()) onPickTopic(customTopic.trim());
        }}
      >
        <input
          type="text"
          aria-label="Your own topic"
          placeholder="Or type your own topic, e.g. '7 Git commands for undoing mistakes'"
          value={customTopic}
          maxLength={200}
          onChange={(e) => setCustomTopic(e.target.value)}
          className="flex-1 bg-[#181F33] border border-gray-700 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={generatingPost || !customTopic.trim()}
          className="bg-cyan-600 hover:bg-cyan-500 text-white font-medium px-4 py-2 rounded-lg text-sm transition-all disabled:opacity-50 cursor-pointer"
        >
          Write post
        </button>
      </form>

      {fetchingTopics && topics.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 rounded-lg border border-gray-800 bg-[#131826] animate-pulse" />
          ))}
        </div>
      )}

      {topics.length > 0 && (
        <p className="text-[11px] text-gray-500">Click an idea to write the full post.</p>
      )}

      {topics.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {topics.map((t) => (
            // A real <button> so topics work with the keyboard and screen readers
            <button
              type="button"
              key={t.id}
              onClick={() => onPickTopic(t.title, t.format)}
              disabled={generatingPost}
              className={`text-left p-4 rounded-lg border cursor-pointer transition-all disabled:cursor-wait ${
                selectedTopic === t.title
                  ? "bg-[#182238] border-cyan-400 shadow-md"
                  : "bg-[#131826] border-gray-700/80 hover:border-purple-400"
              }`}
            >
              <span className="text-[10px] font-mono font-bold bg-purple-900/60 text-purple-300 px-2 py-0.5 rounded border border-purple-500/30">
                {t.tag}
              </span>
              {t.format && (
                <span className="ml-1.5 text-[10px] font-mono text-cyan-300">
                  {getPostFormat(t.format)?.name}
                </span>
              )}
              {generatingPost && selectedTopic === t.title && (
                <span className="ml-1.5 text-[10px] font-semibold text-amber-300 animate-pulse">Writing…</span>
              )}
              <h3 className="font-semibold text-sm text-white mt-2 mb-1">{t.title}</h3>
              <p className="text-xs text-gray-400">{t.summary}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
