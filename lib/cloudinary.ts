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
