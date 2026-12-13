import { useState } from "react";
import type { HookOption } from "@/lib/types";

const HOOK_LIMIT = 115;
const WORD_LIMIT = 260;
const PREVIEW_CHARS = 125;

interface Props {
  caption: string;
  postFormat?: string;
  warnings?: string[];
  factCheck?: string[];
  hookOptions: HookOption[];
  loadingHooks: boolean;
  onCaptionChange: (caption: string) => void;
  onGenerateHooks: () => void;
  onApplyHook: (hook: string) => void;
  /** Set once a suggested hook replaced the first line, so it can be undone. */
  onRestoreHook?: () => void;
}

export function CaptionEditor({
  caption,
  postFormat,
  warnings,
  factCheck,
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
  const preview =
    caption.length > PREVIEW_CHARS ? `${caption.slice(0, PREVIEW_CHARS).trim()}... See more` : caption;

  return (
    <div
      id="step-caption"
      className="scroll-mt-24 bg-[#0F1422] p-6 rounded-xl border border-gray-800 flex flex-col space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label htmlFor="caption" className="text-xs font-semibold text-cyan-400">
            2. Review the caption
          </label>
          <p className="text-[11px] text-gray-500">Edit freely. The same text goes to Facebook and Instagram.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {postFormat && (
            <span className="text-[11px] font-mono bg-cyan-900/50 text-cyan-300 px-2 py-0.5 rounded border border-cyan-500/30">
              {postFormat}
            </span>
          )}
          <button
            onClick={onGenerateHooks}
            disabled={loadingHooks}
            title="Get 3 alternative first lines that make people tap 'See more'"
            className="text-xs bg-amber-600/80 hover:bg-amber-500 text-white px-2.5 py-1 rounded cursor-pointer disabled:opacity-50"
          >
            {loadingHooks ? "Writing..." : "⚡ Try other first lines"}
          </button>
          <button
            onClick={copyCaption}
            className="text-xs bg-gray-800 hover:bg-gray-700 border border-gray-600 px-2.5 py-1 rounded text-white cursor-pointer"
          >
            {copied ? "✅ Copied!" : "📋 Copy caption"}
          </button>
        </div>
      </div>

      {warnings && warnings.length > 0 && (
        <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-2.5 py-1.5">
          ⚠️ Worth rewording (these phrases hurt reach or sound spammy): {warnings.join(", ")}
        </p>
      )}

      {factCheck && factCheck.length > 0 && (
        <details className="text-[11px] text-sky-200 bg-sky-950/40 border border-sky-500/30 rounded px-2.5 py-1.5">
          <summary className="cursor-pointer font-semibold">
            🔎 Check {factCheck.length} {factCheck.length === 1 ? "claim" : "claims"} before posting
          </summary>
          <ul className="list-disc pl-4 mt-1 space-y-0.5">
            {factCheck.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </details>
      )}

      {hookOptions.length > 0 && (
        <div className="space-y-1.5 bg-[#131826] p-3 rounded-lg border border-amber-500/30">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-amber-300 font-semibold">Click one to use it as the first line:</p>
            {onRestoreHook && (
              <button
                onClick={onRestoreHook}
                className="text-[11px] text-gray-300 hover:text-white underline cursor-pointer"
              >
                ↩ Undo, use the original
              </button>
            )}
          </div>
          {hookOptions.map((h, i) => (
            <button
              key={i}
              onClick={() => onApplyHook(h.text)}
              className="w-full text-left text-xs p-2 rounded bg-[#181F33] hover:bg-[#222C47] border border-gray-700 transition-all cursor-pointer"
            >
              <span className="text-[10px] font-mono text-amber-400 mr-2">[{h.angle}]</span>
              <span className="text-gray-200">{h.text}</span>
            </button>
          ))}
        </div>
      )}

      <textarea
        id="caption"
        rows={20}
        value={caption}
        onChange={(e) => onCaptionChange(e.target.value)}
        className="w-full flex-1 bg-[#181F33] border border-gray-700 rounded-lg p-3.5 text-sm leading-relaxed text-gray-200 focus:outline-none focus:border-cyan-400"
      />

      <div className="bg-[#131826] border border-gray-800 rounded-lg p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-400">📱 What people see before &apos;See more&apos;:</span>
          <div className="flex flex-wrap gap-3 font-mono">
            <span
              title={`Keep the first line under ${HOOK_LIMIT} characters so it isn't cut off`}
              className={firstLine.length <= HOOK_LIMIT ? "text-emerald-400" : "text-amber-400"}
            >
              First line: {firstLine.length}/{HOOK_LIMIT}
            </span>
            <span className={wordCount <= WORD_LIMIT ? "text-emerald-400" : "text-amber-400"}>
              {wordCount} words
            </span>
            <span className={caption.length <= 2200 ? "text-emerald-400" : "text-red-400"}>
              {caption.length}/2200 IG
            </span>
          </div>
        </div>
        <p className="text-xs text-gray-300 whitespace-pre-line border-l-2 border-cyan-500 pl-2.5">
          {preview}
        </p>
      </div>
    </div>
  );
}
