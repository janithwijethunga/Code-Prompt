import { useRef, useState } from "react";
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

  return (
    <>
      <div id="step-publish" className="scroll-mt-24">
        <div className="flex items-baseline justify-between mb-1.5">
          <h3 className="text-xs font-semibold text-cyan-400">4. Add your image and publish</h3>
          {images.length > 0 && (
            <span className="text-[11px] text-gray-400">
              {images.length === 1 ? "Single post" : `Carousel · ${images.length} slides`}
            </span>
          )}
        </div>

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
            className={`w-full rounded-lg border-2 border-dashed px-4 py-5 text-center transition-all cursor-pointer ${
              dragging
                ? "border-cyan-400 bg-cyan-950/30"
                : "border-gray-700 bg-[#131826] hover:border-purple-400"
            }`}
          >
            <span className="block text-sm text-gray-200">
              {images.length === 0 ? "📁 Drop images here, or click to choose" : "➕ Add more images"}
            </span>
            <span className="block text-[11px] text-gray-500 mt-1">
              JPEG, PNG or WebP · up to {MAX_IMAGE_MB} MB each · 1 image = post, 2–{MAX_IMAGES} = carousel
            </span>
          </button>
        )}

        {note && (
          <p role="alert" className="text-xs text-amber-300 mt-1.5">
            {note}
          </p>
        )}

        {images.length > 0 && (
          <div
            className={
              images.length === 1 ? "mt-4 max-w-xs mx-auto" : "mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2"
            }
          >
            {images.map((img, idx) => (
              <div
                key={img.previewUrl}
                className={`relative overflow-hidden rounded-lg border border-gray-700 bg-[#0B0F19] ${
                  images.length === 1 ? "aspect-[4/5]" : "aspect-square"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.previewUrl}
                  alt={images.length === 1 ? "Your image" : `Slide ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                {images.length > 1 && (
                  <span className="absolute top-1 left-1 bg-black/75 text-[10px] font-mono px-1.5 py-0.5 rounded text-cyan-300">
                    Slide {idx + 1}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemoveImage(idx)}
                  disabled={publishing}
                  aria-label={images.length === 1 ? "Remove image" : `Remove slide ${idx + 1}`}
                  className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/75 text-xs text-white hover:bg-red-600 cursor-pointer disabled:opacity-50"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 p-3.5 bg-[#131826] border border-gray-700 rounded-lg">
        <div>
          <span id="ig-label" className="text-sm font-semibold text-white">
            📸 Also post to Instagram
          </span>
          <p className="text-xs text-gray-400">
            Only when you publish now. Posts on both sites are labelled as AI-generated.
          </p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            aria-labelledby="ig-label"
            checked={shareToInstagram}
            onChange={(e) => onShareToInstagramChange(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-gray-700 peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-400 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
        </label>
      </div>

      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => onPublish("draft")}
            disabled={!canSubmit}
            className="w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-3 rounded-lg text-sm transition-all disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {publishing ? "Working..." : "📝 Save as Facebook draft"}
          </button>
          <button
            onClick={() => onPublish("publish")}
            disabled={!canSubmit}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-lg text-sm transition-all shadow-lg disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {publishing ? "Publishing..." : "🚀 Publish now"}
          </button>
        </div>
        <p className="text-[11px] text-gray-500 text-center">
          {images.length === 0
            ? "Add at least one image to save or publish."
            : "Drafts go to Facebook only. You'll be asked to confirm before anything goes public."}
        </p>
      </div>
    </>
  );
}
