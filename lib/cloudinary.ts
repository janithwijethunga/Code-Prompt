import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
  api_key: process.env.CLOUDINARY_API_KEY?.trim(),
  api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
});

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

export interface UploadedImage {
  /** Original format, as uploaded. */
  url: string;
  /** Same image delivered as JPEG (Instagram only accepts JPEG). */
  jpegUrl: string;
  publicId: string;
}

export async function uploadFileToCloudinary(
  file: File,
  folder = "code-and-prompt"
): Promise<UploadedImage> {
  const buffer = Buffer.from(await file.arrayBuffer());

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, uploadResult) => {
        if (error || !uploadResult) {
          reject(error || new Error("Cloudinary upload returned empty result"));
        } else {
          resolve(uploadResult);
        }
      }
    );
    stream.end(buffer);
  });

  return {
    url: result.secure_url,
    jpegUrl: result.secure_url.replace("/image/upload/", "/image/upload/f_jpg,q_auto/"),
    publicId: result.public_id,
  };
}

/** Upload several files; if any fails, delete the ones that did upload and rethrow. */
export async function uploadAllToCloudinary(files: File[]): Promise<UploadedImage[]> {
  const results = await Promise.allSettled(files.map((f) => uploadFileToCloudinary(f)));
  const uploaded = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");

  if (failed) {
    await deleteFromCloudinary(uploaded.map((u) => u.publicId));
    throw failed.reason;
  }
  return uploaded;
}

/** Best-effort cleanup; never throws. */
export async function deleteFromCloudinary(publicIds: string[]): Promise<void> {
  const results = await Promise.allSettled(
    publicIds.map((id) => cloudinary.uploader.destroy(id))
  );
  results.forEach((r, i) => {
    if (r.status === "rejected") console.warn(`Could not delete ${publicIds[i]} from Cloudinary`, r.reason);
  });
}

// ---------------------------------------------------------------------------
// Small JSON files ("raw" files in Cloudinary). The content engine keeps its memory in one,
// so it needs no database. The files are public to anyone who knows the exact URL,
// so only store things that are fine to be public (topic titles and post stats).
// ---------------------------------------------------------------------------

export interface StoredJsonFile {
  publicId: string;
  /** Versioned URL, so a changed file never comes back stale from the CDN. */
  url: string;
  createdAt: string;
}

export async function saveJsonToCloudinary(publicId: string, data: unknown): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "raw", public_id: publicId, overwrite: true, invalidate: true },
      (error, result) => (error || !result ? reject(error || new Error("Cloudinary save failed")) : resolve())
    );
    stream.end(Buffer.from(JSON.stringify(data), "utf8"));
  });
}

/** One JSON file by id, or null if it doesn't exist. */
export async function findJsonInCloudinary(publicId: string): Promise<StoredJsonFile | null> {
  try {
    const r = await cloudinary.api.resource(publicId, { resource_type: "raw" });
    return { publicId: r.public_id, url: r.secure_url, createdAt: r.created_at };
  } catch (err) {
    const status = (err as { error?: { http_code?: number } })?.error?.http_code;
    if (status === 404) return null;
    throw err;
  }
}

export async function readJsonFromCloudinary(file: StoredJsonFile): Promise<unknown> {
  const res = await fetch(file.url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Could not read ${file.publicId} (${res.status})`);
  return res.json();
}
