import { useState } from "react";

interface Props {
  styleTheme: string;
  imagePrompt: string;
  referencePhoto?: string;
  changingStyle: boolean;
  onChangeStyle: () => void;
  onPromptChange: (prompt: string) => void;
}

export function ImagePromptPanel({
  styleTheme,
  imagePrompt,
  referencePhoto,
  changingStyle,
  onChangeStyle,
  onPromptChange,
}: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!imagePrompt) return;
    try {
      await navigator.clipboard.writeText(imagePrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (non-HTTPS, permissions); the text is still selectable.
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <label htmlFor="image-prompt" className="text-xs font-semibold text-cyan-400">
          3. 4:5 Portrait Image Prompt
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono bg-purple-900/60 text-purple-300 px-2 py-0.5 rounded border border-purple-500/30">
            {styleTheme}
          </span>
          <button
            onClick={onChangeStyle}
            disabled={changingStyle}
            className="text-xs bg-purple-700 hover:bg-purple-600 border border-purple-500/50 px-2.5 py-1 rounded text-white cursor-pointer disabled:opacity-50"
          >
            {changingStyle ? "Switching..." : "🎨 Change Style"}
          </button>
          <button
            onClick={handleCopy}
            className="text-xs bg-gray-800 hover:bg-gray-700 border border-gray-600 px-2.5 py-1 rounded text-white cursor-pointer"
          >
            {copied ? "✅ Copied!" : "📋 Copy Prompt"}
          </button>
        </div>
      </div>

      {referencePhoto && (
        <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-2.5 py-1.5 mb-2">
          📸 Attach Reference Photo: <strong className="font-mono">{referencePhoto}</strong>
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
