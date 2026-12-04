import { v2 as cloudinary } from "cloudinary";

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

export async function uploadFileToCloudinary(
  file: File,
  folder = "code-and-prompt"
): Promise<{ url: string; igUrl: string; publicId: string }> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const result = await new Promise<any>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
      },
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

  // Instagram Graph API expects JPEG; inserting f_jpg,q_auto delivers a JPEG URL automatically
  const igUrl =
    typeof result.secure_url === "string"
      ? result.secure_url.replace("/image/upload/", "/image/upload/f_jpg,q_auto/")
      : result.secure_url;

  return {
    url: result.secure_url,
    igUrl,
    publicId: result.public_id,
  };
}