import { NextResponse } from "next/server";
import {
  deleteFromCloudinary,
  isCloudinaryConfigured,
  uploadAllToCloudinary,
} from "@/lib/cloudinary";
import { GraphApiError, getPageCredentials, graphGet, graphPost } from "@/lib/meta";
import { errorMessage } from "@/lib/errors";

// Instagram processing can take a while. Raise this if your host allows it.
export const maxDuration = 60;

const MAX_IMAGES = 10; // Facebook and Instagram carousels both cap at 10
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // Instagram's limit is 8 MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_CAPTION_INSTAGRAM = 2_200;
const MAX_CAPTION_FACEBOOK = 63_206;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const badRequest = (error: string) => NextResponse.json({ error }, { status: 400 });

// ---------------------------------------------------------------- Instagram

async function createIgMediaContainer(
  igUserId: string,
  igToken: string,
  params: Record<string, string>
): Promise<string> {
  try {
    const { id } = await graphPost<{ id: string }>(`${igUserId}/media`, igToken, params);
    return id;
  } catch (err) {
    // Retry without `is_ai_generated` only when the API rejected that parameter,
    // not on every error (rate limits, bad image URL, ...).
    const rejectedFlag =
      err instanceof GraphApiError &&
      "is_ai_generated" in params &&
      (err.code === 100 || /is_ai_generated/i.test(err.message));
    if (!rejectedFlag) throw err;

    const withoutAiFlag = { ...params };
    delete withoutAiFlag.is_ai_generated;
    const { id } = await graphPost<{ id: string }>(`${igUserId}/media`, igToken, withoutAiFlag);
    return id;
  }
}

/** Poll a container until Instagram has finished processing it, instead of guessing with sleep(). */
async function waitForIgContainer(containerId: string, igToken: string, timeoutMs = 40_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const { status_code } = await graphGet<{ status_code?: string }>(containerId, igToken, {
      fields: "status_code",
    });
    if (status_code === "FINISHED") return;
    if (status_code === "ERROR" || status_code === "EXPIRED") {
      throw new Error(`Instagram could not process the image (${status_code}).`);
    }
    if (Date.now() > deadline) throw new Error("Instagram took too long to process the image.");
    await sleep(1500);
  }
}

async function publishToInstagram(
  igUserId: string,
  igToken: string,
  imageUrls: string[],
  caption: string
): Promise<string> {
  let creationId: string;

  if (imageUrls.length === 1) {
    creationId = await createIgMediaContainer(igUserId, igToken, {
      image_url: imageUrls[0],
      caption,
      is_ai_generated: "true",
    });
  } else {
    const childIds: string[] = [];
    for (const url of imageUrls) {
      childIds.push(
        await createIgMediaContainer(igUserId, igToken, {
          image_url: url,
          is_carousel_item: "true",
          is_ai_generated: "true",
        })
      );
    }
    await Promise.all(childIds.map((id) => waitForIgContainer(id, igToken)));

    creationId = await createIgMediaContainer(igUserId, igToken, {
      media_type: "CAROUSEL",
      children: childIds.join(","),
      caption,
      is_ai_generated: "true",
    });
  }

  await waitForIgContainer(creationId, igToken);

  const { id } = await graphPost<{ id: string }>(`${igUserId}/media_publish`, igToken, {
    creation_id: creationId,
  });
  return id;
}

// ----------------------------------------------------------------- Facebook

async function publishToFacebook(
  pageId: string,
  token: string,
  imageUrls: string[],
  caption: string,
  isDraft: boolean
): Promise<string> {
  if (imageUrls.length === 1) {
    const data = await graphPost<{ id: string; post_id?: string }>(`${pageId}/photos`, token, {
      caption,
      url: imageUrls[0],
      is_ai_generated: true,
      published: !isDraft,
      ...(isDraft ? { unpublished_content_type: "DRAFT" } : {}),
    });
    return data.post_id || data.id;
  }

  // Carousel: attach the images Cloudinary already hosts, instead of uploading the bytes again.
  const mediaIds: string[] = [];
  for (const url of imageUrls) {
    const { id } = await graphPost<{ id: string }>(`${pageId}/photos`, token, {
      url,
      published: false,
      temporary: true,
    });
    mediaIds.push(id);
  }

  const { id } = await graphPost<{ id: string }>(`${pageId}/feed`, token, {
    message: caption,
    published: !isDraft,
    is_ai_generated: true,
    attached_media: mediaIds.map((media_fbid) => ({ media_fbid })),
    ...(isDraft ? { unpublished_content_type: "DRAFT" } : {}),
  });
  return id;
}

// -------------------------------------------------------------------- Route

export async function POST(req: Request) {
  let formDataIn: FormData;
  try {
    formDataIn = await req.formData();
  } catch {
    return badRequest("Expected a multipart form upload.");
  }

  const images = formDataIn
    .getAll("images")
    .filter((f): f is File => f instanceof File && f.size > 0);
  const captionValue = formDataIn.get("caption");
  const caption = typeof captionValue === "string" ? captionValue.trim() : "";
  const publishMode = formDataIn.get("publishMode") === "draft" ? "draft" : "publish";
  const isDraft = publishMode === "draft";
  const shareToInstagram = formDataIn.get("shareToInstagram") !== "false";

  // ---- Validate before touching any external service
  if (images.length === 0) return badRequest("Please upload at least one image before publishing.");
  if (images.length > MAX_IMAGES) return badRequest(`You can upload at most ${MAX_IMAGES} images.`);
  for (const img of images) {
    if (!ALLOWED_TYPES.has(img.type)) {
      return badRequest(`"${img.name}" is not a JPEG, PNG or WebP image.`);
    }
    if (img.size > MAX_IMAGE_BYTES) {
      return badRequest(`"${img.name}" is larger than ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`);
    }
  }
  if (!caption) return badRequest("The caption is empty.");

  const igUserId = process.env.IG_USER_ID?.trim();
  const igToken = process.env.IG_ACCESS_TOKEN?.trim();
  const willPostToInstagram = !isDraft && shareToInstagram && Boolean(igUserId && igToken);

  const captionLimit = willPostToInstagram ? MAX_CAPTION_INSTAGRAM : MAX_CAPTION_FACEBOOK;
  if (caption.length > captionLimit) {
    return badRequest(
      `The caption is ${caption.length} characters; the limit is ${captionLimit}` +
        (willPostToInstagram ? " for Instagram." : ".")
    );
  }

  const creds = getPageCredentials();
  if (!creds) {
    return NextResponse.json(
      { error: "Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN in .env.local" },
      { status: 500 }
    );
  }
  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      {
        error:
          "Missing Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) in .env.local",
      },
      { status: 500 }
    );
  }

  // 1. Upload to Cloudinary (cleans up after itself if any upload fails)
  let uploads;
  try {
    uploads = await uploadAllToCloudinary(images);
  } catch (err) {
    console.error("Cloudinary Error:", err);
    return NextResponse.json(
      { error: `Image upload failed: ${errorMessage(err)}` },
      { status: 502 }
    );
  }

  // Facebook may not accept WebP, so send the JPEG version for anything but JPEG/PNG.
  const fbUrls = uploads.map((u, i) =>
    images[i].type === "image/webp" ? u.jpegUrl : u.url
  );

  // 2. Facebook. If it fails, remove the Cloudinary copies so nothing is left behind.
  let postId: string;
  try {
    postId = await publishToFacebook(creds.pageId, creds.token, fbUrls, caption, isDraft);
  } catch (err) {
    console.error("Facebook Publish Error:", err);
    await deleteFromCloudinary(uploads.map((u) => u.publicId));
    return NextResponse.json(
      { error: `Facebook: ${errorMessage(err, "Failed to publish")}` },
      { status: 502 }
    );
  }

  // 3. Instagram (live posts only). A failure here doesn't undo the Facebook post.
  let igPostId: string | null = null;
  let igError: string | null = null;
  if (willPostToInstagram && igUserId && igToken) {
    try {
      igPostId = await publishToInstagram(
        igUserId,
        igToken,
        uploads.map((u) => u.jpegUrl),
        caption
      );
    } catch (err) {
      igError = errorMessage(err, "Instagram publish failed");
      console.error("Instagram Publish Error:", err);
    }
  }

  return NextResponse.json({
    success: true,
    mode: publishMode,
    imageCount: images.length,
    postId,
    igPostId,
    igError,
    cloudinaryUrls: uploads.map((u) => u.url),
  });
}
