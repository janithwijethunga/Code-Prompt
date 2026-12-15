import { useState } from "react";
import { ArrowRightIcon, PenIcon, SparklesIcon, Spinner } from "@/app/components/icons";
import { Badge, Button, Card, CardHeader, cx, hueFor } from "@/app/components/ui";
import { getPostFormat } from "@/lib/contentRules";
import type { TopicItem, TopicSource } from "@/lib/types";

interface Props {
  topics: TopicItem[];
  selectedTopic: string;
  fetchingTopics: boolean;
  generatingPost: boolean;
  onFetchTopics: () => void;
  /** format is the topic's suggested format id, source the page it comes from, when they're known. */
  onPickTopic: (title: string, format?: string, source?: TopicSource) => void;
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
    <Card id="step-topic" hue="violet" className="p-5 sm:p-6">
      <CardHeader
        step={1}
        title="Choose a topic"
        description="Ideas from official docs and what's trending this week, skipping what your Page already posted. Each post is written from its source page. Ideas marked with today's theme come first. Or write your own."
        actions={
          <Button
            variant="secondary"
            icon={SparklesIcon}
            className="[&>svg]:text-violet-400"
            loading={fetchingTopics}
            onClick={onFetchTopics}
          >
            {fetchingTopics ? "Finding ideas" : topics.length > 0 ? "Suggest 5 more" : "Suggest 5 ideas"}
          </Button>
        }
      />

      <form
        className="group mt-5 flex items-center gap-2 rounded-xl border border-line-strong bg-white/[0.02] p-1.5 pl-3.5 transition-[border-color,box-shadow] focus-within:border-accent/60 focus-within:shadow-[0_0_0_3px_rgb(167_139_250/0.15)]"
        onSubmit={(e) => {
          e.preventDefault();
          if (customTopic.trim()) onPickTopic(customTopic.trim());
        }}
      >
        <PenIcon size={15} className="shrink-0 text-ink-3 transition-colors group-focus-within:text-violet-400" />
        <input
          type="text"
          aria-label="Your own topic"
          placeholder="Your own topic, e.g. 7 Git commands for undoing mistakes"
          value={customTopic}
          maxLength={200}
          onChange={(e) => setCustomTopic(e.target.value)}
          className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-3 focus:outline-none"
        />
        <Button type="submit" variant="primary" disabled={generatingPost || !customTopic.trim()}>
          Write post
          <ArrowRightIcon size={14} />
        </Button>
      </form>

      {fetchingTopics && topics.length === 0 && (
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-3 rounded-xl border border-line p-4">
              <div className="skeleton h-4 w-20 rounded" />
              <div className="skeleton h-4 w-4/5 rounded" />
              <div className="space-y-1.5">
                <div className="skeleton h-3 w-full rounded" />
                <div className="skeleton h-3 w-2/3 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {topics.length > 0 && (
        <div className="mt-6">
          <p className="mb-3 text-xs text-ink-3">Pick an idea to write the full post</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {topics.map((t, i) => {
              const isSelected = selectedTopic === t.title;
              const isWriting = generatingPost && isSelected;
              return (
                // A real <button> so topics work with the keyboard and screen readers
                <button
                  type="button"
                  key={t.id}
                  onClick={() => onPickTopic(t.title, t.format, t.source)}
                  disabled={generatingPost}
                  style={{ animationDelay: `${i * 40}ms` }}
                  className={cx(
                    "group relative flex animate-fade-in flex-col rounded-xl border p-4 text-left transition-all duration-200 disabled:cursor-wait",
                    isSelected
                      ? "border-violet-400/50 bg-violet-500/[0.08] shadow-[0_0_0_1px_rgb(167_139_250/0.2)]"
                      : "border-line bg-white/[0.015] enabled:hover:-translate-y-0.5 enabled:hover:border-line-strong enabled:hover:bg-white/[0.03]",
                    generatingPost && !isSelected && "opacity-50"
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge mono tone={hueFor(t.tag)}>{t.tag}</Badge>
                    {t.source && (
                      <Badge tone={t.source.kind === "trending" ? "amber" : "emerald"}>
                        {t.source.kind === "trending" ? "Trending" : "Evergreen"}
                      </Badge>
                    )}
                    {t.theme && <Badge tone="accent">{t.theme}</Badge>}
                    {t.format && <span className="text-[11px] text-ink-3">{getPostFormat(t.format)?.name}</span>}
                  </div>
                  <h3 className="mt-3 text-sm leading-snug font-medium text-ink">{t.title}</h3>
                  <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-ink-3">{t.summary}</p>
                  {t.source && (
                    <p className="mt-2 truncate text-[11px] text-ink-3" title={t.source.url}>
                      Source: {t.source.name}
                    </p>
                  )}
                  <span
                    className={cx(
                      "mt-4 inline-flex items-center gap-1.5 text-xs font-medium transition-all",
                      isWriting
                        ? "text-violet-300"
                        : "text-ink-3 group-enabled:group-hover:text-violet-300"
                    )}
                  >
                    {isWriting ? (
                      <>
                        <Spinner size={12} /> Writing
                      </>
                    ) : (
                      <>
                        Write this post
                        <ArrowRightIcon
                          size={12}
                          className="transition-transform group-enabled:group-hover:translate-x-0.5"
                        />
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
