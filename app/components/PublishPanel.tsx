import { useRef, useState } from "react";
import { AlertIcon, FileTextIcon, ImageIcon, InstagramIcon, SendIcon, UploadIcon, XIcon } from "@/app/components/icons";
import { Badge, Button, Card, CardHeader, Switch, cx } from "@/app/components/ui";
import type { SelectedImage } from "@/lib/types";

// Keep in step with the limits in app/api/publish/route.ts.
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGES = 10;
const MAX_IMAGE_MB = 8;

interface Props {
  images: SelectedImage[];
  shareToInstagram: boolean;
  publishing: boolean;
  onAddImages: (files: File[]) => void;
  onRemoveImage: (index: number) => void;
  onShareToInstagramChange: (value: boolean) => void;
  onPublish: (mode: "publish" | "draft") => void;
}

export function PublishPanel({
  images,
  shareToInstagram,
  publishing,
  onAddImages,
  onRemoveImage,
  onShareToInstagramChange,
  onPublish,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const roomLeft = MAX_IMAGES - images.length;

  // Check files here so problems show up right away, not after a failed publish.
  const addFiles = (files: File[]) => {
    const problems: string[] = [];
    const usable = files.filter((f) => {
      if (!ACCEPTED_TYPES.includes(f.type)) {
        problems.push(`"${f.name}" isn't a JPEG, PNG or WebP image`);
        return false;
      }
      if (f.size > MAX_IMAGE_MB * 1024 * 1024) {
        problems.push(`"${f.name}" is over ${MAX_IMAGE_MB} MB`);
        return false;
      }
      return true;
    });
    const accepted = usable.slice(0, Math.max(roomLeft, 0));
    if (usable.length > accepted.length) {
      problems.push(`${usable.length - accepted.length} skipped: a post can have at most ${MAX_IMAGES} images`);
    }
    setNote(problems.length > 0 ? `Not added: ${problems.join("; ")}.` : null);
    if (accepted.length > 0) onAddImages(accepted);
  };

  const canSubmit = !publishing && images.length > 0;
  const single = images.length === 1;

  return (
    <Card id="step-publish" hue="emerald" className="animate-fade-in space-y-4 p-5 sm:p-6">
      <CardHeader
        step={4}
        title="Add your image and publish"
        description="1 image makes a post, 2 to 10 make a carousel."
        actions={
          images.length > 0 && (
            <Badge tone="emerald">{single ? "Single post" : `Carousel · ${images.length} slides`}</Badge>
          )
        }
      />

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          addFiles(Array.from(e.target.files || []));
          e.target.value = ""; // so choosing the same file again still works
        }}
      />

      {images.length > 0 && (
        <ul className={single ? "mx-auto max-w-[240px]" : "grid grid-cols-3 gap-2 sm:grid-cols-4"}>
          {images.map((img, idx) => (
            <li
              key={img.previewUrl}
              className={cx(
                "group relative animate-fade-in overflow-hidden rounded-xl border border-line bg-canvas",
                single ? "aspect-[4/5]" : "aspect-square"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.previewUrl}
                alt={single ? "Your image" : `Slide ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              {!single && (
                <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-white backdrop-blur">
                  {idx + 1}
                </span>
              )}
              <button
                type="button"
                onClick={() => onRemoveImage(idx)}
                disabled={publishing}
                aria-label={single ? "Remove image" : `Remove slide ${idx + 1}`}
                className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white opacity-100 backdrop-blur transition-all hover:bg-red-500 focus-visible:opacity-100 disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
              >
                <XIcon size={12} strokeWidth={2.25} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {roomLeft > 0 && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(Array.from(e.dataTransfer.files));
          }}
          className={cx(
            "group flex w-full flex-col items-center justify-center rounded-xl border border-dashed text-center transition-all",
            images.length === 0 ? "px-4 py-8" : "px-4 py-4",
            dragging
              ? "border-emerald-400 bg-emerald-500/[0.08]"
              : "border-line-strong bg-white/[0.01] hover:border-white/25 hover:bg-white/[0.025]"
          )}
        >
          {images.length === 0 ? (
            <>
              <span
                className={cx(
                  "mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 ring-1 ring-emerald-400/25 ring-inset transition-colors",
                  dragging ? "text-emerald-300" : "text-emerald-300/80 group-hover:text-emerald-300"
                )}
              >
                <UploadIcon size={17} />
              </span>
              <span className="text-sm text-ink">
                <span className="font-medium">Click to upload</span>
                <span className="text-ink-2"> or drag and drop</span>
              </span>
              <span className="mt-1 text-xs text-ink-3">
                JPEG, PNG or WebP · up to {MAX_IMAGE_MB} MB each
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-2 text-[13px] text-ink-2 group-hover:text-ink">
              <ImageIcon size={14} /> Add more images
              <span className="text-ink-3">({roomLeft} left)</span>
            </span>
          )}
        </button>
      )}

      {note && (
        <p role="alert" className="flex items-start gap-2 text-xs text-amber-300">
          <AlertIcon size={13} className="mt-px shrink-0" />
          {note}
        </p>
      )}

      <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-white/[0.015] p-3.5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 via-pink-500 to-violet-600 text-white">
            <InstagramIcon size={15} />
          </span>
          <div className="min-w-0">
            <span id="ig-label" className="block text-[13px] font-medium text-ink">
              Also post to Instagram
            </span>
            <p className="text-xs leading-relaxed text-ink-3">
              Only when you publish now. Posts on both sites are labelled as AI-generated.
            </p>
          </div>
        </div>
        <Switch checked={shareToInstagram} onChange={onShareToInstagramChange} labelledBy="ig-label" />
      </div>

      <div className="space-y-2.5 border-t border-line pt-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1.4fr]">
          <Button
            size="lg"
            icon={FileTextIcon}
            onClick={() => onPublish("draft")}
            disabled={!canSubmit}
            loading={publishing}
          >
            Save as draft
          </Button>
          <Button
            size="lg"
            variant="accent"
            icon={SendIcon}
            onClick={() => onPublish("publish")}
            disabled={!canSubmit}
            loading={publishing}
          >
            {publishing ? "Publishing" : "Publish now"}
          </Button>
        </div>
        <p className="text-center text-xs text-ink-3">
          {images.length === 0
            ? "Add at least one image to save or publish."
            : "Drafts go to Facebook only. You'll confirm before anything goes public."}
        </p>
      </div>
    </Card>
  );
}
