import { useEffect, useRef } from "react";
import type { SelectedImage } from "@/lib/types";

const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp";
const MAX_IMAGES = 10;

interface Props {
  images: SelectedImage[];
  shareToInstagram: boolean;
  publishing: boolean;
  onImagesChange: (files: File[]) => void;
  onShareToInstagramChange: (value: boolean) => void;
  onPublish: (mode: "publish" | "draft") => void;
}

export function PublishPanel({
  images,
  shareToInstagram,
  publishing,
  onImagesChange,
  onShareToInstagramChange,
  onPublish,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset the file input too when the page clears the images (e.g. a new post was generated).
  useEffect(() => {
    if (images.length === 0 && inputRef.current) inputRef.current.value = "";
  }, [images]);

  const previews = images.map((img) => img.previewUrl);
  const tooMany = images.length > MAX_IMAGES;

  return (
    <>
      <div>
        <label htmlFor="images" className="text-xs font-semibold text-cyan-400 block mb-1.5">
          4. Upload Image (1 for Post, or 2–{MAX_IMAGES} for Carousel)
        </label>
        <input
          id="images"
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          multiple
          onChange={(e) => onImagesChange(Array.from(e.target.files || []))}
          className="block w-full text-xs text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-600 file:text-white hover:file:bg-purple-500 cursor-pointer bg-[#181F33] border border-gray-700 rounded-lg p-2"
        />
        {tooMany && (
          <p className="text-xs text-red-400 mt-1.5">
            {images.length} images selected; the limit is {MAX_IMAGES}.
          </p>
        )}

        {previews.length === 1 && (
          <div className="mt-4 w-full max-w-sm mx-auto aspect-[4/5] rounded-lg overflow-hidden border border-gray-700 bg-[#0B0F19]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previews[0]} alt="Upload preview" className="w-full h-full object-cover" />
          </div>
        )}

        {previews.length > 1 && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {previews.map((src, idx) => (
              <div
                key={src}
                className="relative aspect-square rounded-lg overflow-hidden border border-gray-700 bg-[#0B0F19]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                <span className="absolute top-1 left-1 bg-black/75 text-[10px] font-mono px-1.5 py-0.5 rounded text-cyan-300">
                  Slide {idx + 1}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between p-3.5 bg-[#131826] border border-gray-700 rounded-lg">
        <div>
          <span className="text-sm font-semibold text-white flex items-center gap-2">
            📸 Share to Instagram (AI Content: ON)
          </span>
          <p className="text-xs text-gray-400">
            Uploads via Cloudinary & publishes with{" "}
            <code className="text-cyan-300">is_ai_generated: true</code>.
          </p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            aria-label="Share to Instagram"
            checked={shareToInstagram}
            onChange={(e) => onShareToInstagramChange(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-gray-700 peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-400 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={() => onPublish("draft")}
          disabled={publishing || images.length === 0 || tooMany}
          className="w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-3 rounded-lg text-sm transition-all disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          {publishing ? "Working..." : "📝 Save as FB Draft"}
        </button>
        <button
          onClick={() => onPublish("publish")}
          disabled={publishing || images.length === 0 || tooMany}
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-lg text-sm transition-all shadow-lg disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          {publishing ? "Publishing..." : "🚀 Publish Now"}
        </button>
      </div>
    </>
  );
}
