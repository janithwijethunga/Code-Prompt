import { useState } from "react";
import { CameraIcon, CheckIcon, CopyIcon, PaletteIcon, TypeIcon } from "@/app/components/icons";
import { Badge, Button, Callout, Card, CardHeader } from "@/app/components/ui";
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
    <Card id="step-image" hue="pink" className="animate-fade-in space-y-4 p-5 sm:p-6">
      <CardHeader
        step={3}
        title="Make the image"
        htmlFor="image-prompt"
        description={
          imageStyle === "card"
            ? "Copy the prompt into your image generator (e.g. ChatGPT or Gemini), then add the result below."
            : "Copy the prompt into your image generator with your reference photo attached, then add the result below."
        }
        actions={
          <Badge tone="pink" title="Image type and aspect ratio">{imageStyle === "card" ? "Cheatsheet card" : "Your photo"} · 4:5</Badge>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="primary"
          icon={copied === "prompt" ? CheckIcon : CopyIcon}
          onClick={() => copy("prompt", imagePrompt)}
        >
          {copied === "prompt" ? "Copied" : "Copy prompt"}
        </Button>
        <Button
          size="sm"
          icon={PaletteIcon}
          className="[&>svg]:text-pink-400"
          loading={changingStyle}
          onClick={onChangeStyle}
          title="New colors or scene, same words on the image"
        >
          {changingStyle ? "Switching" : "Try another look"}
        </Button>
        <span className="ml-auto truncate text-xs text-ink-3" title="Current look">
          Look: <span className="text-pink-300">{styleTheme}</span>
        </span>
      </div>

      {referencePhoto && (
        <Callout tone="warning" icon={CameraIcon}>
          Attach this reference photo in your image generator:{" "}
          <code className="font-mono font-medium text-amber-50">{referencePhoto}</code>
        </Callout>
      )}

      {graphicLines.length > 0 && (
        <div className="rounded-xl border border-line bg-white/[0.015]">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2">
            <span className="flex items-center gap-2 text-xs text-ink-2">
              <TypeIcon size={13} className="text-cyan-400" />
              Words on the image
            </span>
            <button
              type="button"
              onClick={() => copy("text", graphicLines.join("\n"))}
              className="inline-flex items-center gap-1 text-xs text-ink-3 transition-colors hover:text-ink"
            >
              {copied === "text" ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
              {copied === "text" ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="px-3.5 py-3 font-mono text-xs leading-relaxed whitespace-pre-line text-ink">
            {graphicLines.join("\n")}
          </p>
          <p className="border-t border-line px-3.5 py-2 text-[11px] text-ink-3">
            If the AI misspells them, paste these into Canva or Figma.
          </p>
        </div>
      )}

      <textarea
        id="image-prompt"
        rows={8}
        value={imagePrompt}
        onChange={(e) => onPromptChange(e.target.value)}
        disabled={changingStyle}
        className="field resize-y p-3.5 font-mono text-xs leading-relaxed text-ink-2"
      />
    </Card>
  );
}
