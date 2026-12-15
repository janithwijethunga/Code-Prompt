import { useState } from "react";
import {
  AlertIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  FileTextIcon,
  LogoMark,
  ShieldCheckIcon,
  UndoIcon,
  ZapIcon,
} from "@/app/components/icons";
import { Badge, Button, Callout, Card, CardHeader, cx, hueFor } from "@/app/components/ui";
import type { HookOption, PostSource } from "@/lib/types";

const HOOK_LIMIT = 115;
const WORD_LIMIT = 260;
const PREVIEW_CHARS = 125;
const IG_LIMIT = 2200;

interface Props {
  caption: string;
  postFormat?: string;
  warnings?: string[];
  factCheck?: string[];
  /** The pages the post was written from, to check it against. */
  sources?: PostSource[];
  hookOptions: HookOption[];
  loadingHooks: boolean;
  onCaptionChange: (caption: string) => void;
  onGenerateHooks: () => void;
  onApplyHook: (hook: string) => void;
  /** Set once a suggested hook replaced the first line, so it can be undone. */
  onRestoreHook?: () => void;
}

function Metric({ ok, danger, label, title }: { ok: boolean; danger?: boolean; label: string; title?: string }) {
  return (
    <span title={title} className="inline-flex items-center gap-1.5 tabular-nums">
      <span
        className={cx(
          "h-1.5 w-1.5 rounded-full",
          ok ? "bg-emerald-400" : danger ? "bg-red-400" : "bg-amber-400"
        )}
      />
      <span className={ok ? "text-ink-2" : danger ? "text-red-300" : "text-amber-300"}>{label}</span>
    </span>
  );
}

/** The pages a post was written from. For checking only: links in the caption reach fewer people. */
export function SourceList({ sources }: { sources: PostSource[] }) {
  const unread = sources.filter((s) => !s.grounded).length;
  return (
    <div className="rounded-xl border border-line bg-white/[0.015] px-3 py-2.5 text-[13px]">
      <p className="flex items-center gap-2.5 font-medium text-ink-2">
        <FileTextIcon size={15} className="shrink-0 text-emerald-300" />
        Written from (to check against, not for the caption)
      </p>
      <ul className="mt-1.5 space-y-1 pl-[25px]">
        {sources.map((s) => (
          <li key={s.url} className="truncate">
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-300 underline-offset-2 hover:underline"
              title={s.url}
            >
              {s.name}
            </a>
            {!s.grounded && <span className="text-amber-300"> (couldn&apos;t be read)</span>}
          </li>
        ))}
      </ul>
      {unread > 0 && (
        <p className="mt-1.5 pl-[25px] text-[12px] text-amber-200/90">
          {unread === sources.length
            ? "The source couldn't be read, so this post was written without it. Check every claim yourself."
            : "Part of the source couldn't be read. Check the claims that came from it."}
        </p>
      )}
      <p className="mt-1.5 pl-[25px] text-[12px] text-ink-3">
        Want people to have the link? Add it as the first comment after you publish.
      </p>
    </div>
  );
}

export function CaptionEditor({
  caption,
  postFormat,
  warnings,
  factCheck,
  sources,
  hookOptions,
  loadingHooks,
  onCaptionChange,
  onGenerateHooks,
  onApplyHook,
  onRestoreHook,
}: Props) {
  const [copied, setCopied] = useState(false);
  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the text can still be selected by hand.
    }
  };

  const firstLine = caption.split("\n")[0] || "";
  const wordCount = caption.trim() ? caption.trim().split(/\s+/).length : 0;
  const truncated = caption.length > PREVIEW_CHARS;
  const preview = truncated ? `${caption.slice(0, PREVIEW_CHARS).trim()}...` : caption;

  return (
    <Card id="step-caption" hue="sky" className="flex animate-fade-in flex-col gap-4 p-5 sm:p-6">
      <CardHeader
        step={2}
        title="Review the caption"
        htmlFor="caption"
        description="Edit freely. The same text goes to Facebook and Instagram."
        actions={postFormat && <Badge tone="sky">{postFormat}</Badge>}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          icon={ZapIcon}
          className="[&>svg]:text-amber-400"
          loading={loadingHooks}
          onClick={onGenerateHooks}
          title="Get 3 alternative first lines that make people tap 'See more'"
        >
          {loadingHooks ? "Writing" : "Try other first lines"}
        </Button>
        <Button size="sm" variant="ghost" icon={copied ? CheckIcon : CopyIcon} onClick={copyCaption}>
          {copied ? "Copied" : "Copy caption"}
        </Button>
      </div>

      {warnings && warnings.length > 0 && (
        <Callout tone="warning" icon={AlertIcon}>
          <span className="font-medium">Worth rewording.</span> These phrases hurt reach or sound spammy:{" "}
          {warnings.join(", ")}
        </Callout>
      )}

      {factCheck && factCheck.length > 0 && (
        <details className="group rounded-xl border border-sky-400/20 bg-sky-400/[0.06] text-[13px] text-sky-100">
          <summary className="flex list-none items-center gap-2.5 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
            <ShieldCheckIcon size={15} className="shrink-0 opacity-80" />
            <span className="flex-1 font-medium">
              Check {factCheck.length} {factCheck.length === 1 ? "claim" : "claims"} before posting
            </span>
            <ChevronDownIcon size={14} className="opacity-70 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="list-disc space-y-1 pr-3 pb-3 pl-[46px] leading-relaxed text-sky-100/85">
            {factCheck.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </details>
      )}

      {sources && sources.length > 0 && <SourceList sources={sources} />}

      {hookOptions.length > 0 && (
        <div className="animate-fade-in space-y-2 rounded-xl border border-line bg-white/[0.015] p-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-xs font-medium text-ink-2">Pick a new first line</p>
            {onRestoreHook && (
              <button
                type="button"
                onClick={onRestoreHook}
                className="inline-flex items-center gap-1 text-xs text-ink-3 transition-colors hover:text-ink"
              >
                <UndoIcon size={12} /> Use the original
              </button>
            )}
          </div>
          {hookOptions.map((h, i) => {
            const active = firstLine === h.text;
            return (
              <button
                type="button"
                key={i}
                onClick={() => onApplyHook(h.text)}
                aria-pressed={active}
                className={cx(
                  "flex w-full items-start gap-3 rounded-lg border p-2.5 text-left text-[13px] transition-colors",
                  active
                    ? "border-sky-400/40 bg-sky-500/[0.08]"
                    : "border-transparent bg-white/[0.02] hover:border-line-strong hover:bg-white/[0.04]"
                )}
              >
                <Badge mono tone={hueFor(h.angle)} className="mt-px shrink-0">
                  {h.angle}
                </Badge>
                <span className="flex-1 leading-relaxed text-ink">{h.text}</span>
                {active && <CheckIcon size={14} className="mt-0.5 shrink-0 text-sky-300" />}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-line-strong bg-white/[0.02] transition-[border-color,box-shadow] focus-within:border-accent/60 focus-within:shadow-[0_0_0_3px_rgb(167_139_250/0.15)]">
        <textarea
          id="caption"
          rows={18}
          value={caption}
          onChange={(e) => onCaptionChange(e.target.value)}
          className="w-full flex-1 resize-y bg-transparent p-4 text-sm leading-relaxed text-ink focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-[11px]">
          <Metric
            ok={firstLine.length <= HOOK_LIMIT}
            label={`First line ${firstLine.length}/${HOOK_LIMIT}`}
            title={`Keep the first line under ${HOOK_LIMIT} characters so it isn't cut off`}
          />
          <Metric ok={wordCount <= WORD_LIMIT} label={`${wordCount} words`} title={`Aim for ${WORD_LIMIT} or fewer`} />
          <Metric
            ok={caption.length <= IG_LIMIT}
            danger
            label={`${caption.length}/${IG_LIMIT}`}
            title="Instagram's caption limit"
          />
        </div>
      </div>

      {/* What the post looks like in the feed before "See more" */}
      <figure className="rounded-xl border border-line bg-canvas/60 p-4">
        <figcaption className="mb-3 text-[11px] font-medium tracking-wide text-ink-3 uppercase">Feed preview</figcaption>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white shadow-[0_4px_16px_-4px_rgb(192_38_211/0.6)]">
            <LogoMark size={13} strokeWidth={2.25} />
          </span>
          <div className="leading-tight">
            <p className="text-[13px] font-medium text-ink">Code &amp; Prompt</p>
            <p className="text-[11px] text-ink-3">Just now</p>
          </div>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed whitespace-pre-line text-ink-2">
          {preview || <span className="text-ink-3">Your caption will show here.</span>}
          {truncated && <span className="font-medium text-sky-400"> See more</span>}
        </p>
      </figure>
    </Card>
  );
}
