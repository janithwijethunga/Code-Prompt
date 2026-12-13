import { useState } from "react";
import type { GraphicText } from "@/lib/types";

interface Props {
  styleTheme: string;
  imagePrompt: string;
  referencePhoto?: string;
  imageStyle: "person" | "card";
  graphicText?: GraphicText;
  changingStyle: boolean;
  onChangeStyle: () => void;
  onPromptChange: (prompt: string) => void;
}

export function ImagePromptPanel({
  styleTheme,
  imagePrompt,
  referencePhoto,
  imageStyle,
  graphicText,
  changingStyle,
  onChangeStyle,
  onPromptChange,
}: Props) {
  const [copied, setCopied] = useState<"prompt" | "text" | null>(null);

  const copy = async (what: "prompt" | "text", text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard can be blocked (non-HTTPS, permissions); the text is still selectable.
    }
  };

  const graphicLines = graphicText
    ? [graphicText.headline, graphicText.badge, ...graphicText.lines].filter(Boolean)
    : [];

  return (
    <div id="step-image" className="scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <label htmlFor="image-prompt" className="text-xs font-semibold text-cyan-400">
            3. Make the image ({imageStyle === "card" ? "cheatsheet card" : "your photo"}, 4:5)
          </label>
          <p className="text-[11px] text-gray-500">
            {imageStyle === "card"
              ? "Copy the prompt into your image generator (e.g. ChatGPT or Gemini), then add the result below."
              : "Copy the prompt into your image generator with your reference photo attached, then add the result below."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            title="Current look"
            className="text-[11px] font-mono bg-purple-900/60 text-purple-300 px-2 py-0.5 rounded border border-purple-500/30"
          >
            {styleTheme}
          </span>
          <button
            onClick={onChangeStyle}
            disabled={changingStyle}
            title="New colors or scene, same words on the image"
            className="text-xs bg-purple-700 hover:bg-purple-600 border border-purple-500/50 px-2.5 py-1 rounded text-white cursor-pointer disabled:opacity-50"
          >
            {changingStyle ? "Switching..." : "🎨 Try another look"}
          </button>
          <button
            onClick={() => copy("prompt", imagePrompt)}
            className="text-xs bg-gray-800 hover:bg-gray-700 border border-gray-600 px-2.5 py-1 rounded text-white cursor-pointer"
          >
            {copied === "prompt" ? "✅ Copied!" : "📋 Copy prompt"}
          </button>
        </div>
      </div>

      {graphicLines.length > 0 && (
        <div className="text-[11px] bg-[#131826] border border-gray-700 rounded px-2.5 py-2 mb-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-gray-400">
              Words on the image (if the AI misspells them, paste these into Canva):
            </span>
            <button
              onClick={() => copy("text", graphicLines.join("\n"))}
              className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              {copied === "text" ? "✅ Copied" : "Copy text"}
            </button>
          </div>
          <p className="font-mono text-gray-200 whitespace-pre-line">{graphicLines.join("\n")}</p>
        </div>
      )}

      {referencePhoto && (
        <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-2.5 py-1.5 mb-2">
          📸 Attach this reference photo in your image generator:{" "}
          <strong className="font-mono">{referencePhoto}</strong>
        </p>
      )}

      <textarea
        id="image-prompt"
        rows={7}
        value={imagePrompt}
        onChange={(e) => onPromptChange(e.target.value)}
        disabled={changingStyle}
        className="w-full bg-[#181F33] border border-gray-700 rounded-lg p-3 text-xs font-mono text-gray-300 focus:outline-none focus:border-cyan-400 disabled:opacity-60"
      />
    </div>
  );
}
