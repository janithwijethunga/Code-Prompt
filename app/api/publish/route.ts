import { NextResponse } from "next/server";
import { BRAND_CONFIG } from "@/lib/contentRules";
import { isCloudinaryConfigured, uploadFileToCloudinary } from "@/lib/cloudinary";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function createIgMediaContainer(
  apiVer: string,
  igUserId: string,
  igToken: string,
  params: Record<string, string>
): Promise<string> {
  const payload = { ...params, access_token: igToken };

  const res = await fetch(`https://graph.facebook.com/${apiVer}/${igUserId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  let data = await res.json();

  // Fallback if the current Graph API version rejects `is_ai_generated` on /media
  if (data.error && "is_ai_generated" in payload) {
    const { is_ai_generated: _ignored, ...withoutAiFlag } = payload;
    const retryRes = await fetch(`https://graph.facebook.com/${apiVer}/${igUserId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withoutAiFlag),
    });
    data = await retryRes.json();
  }

  if (data.error || !data.id) {
    throw new Error(data.error?.message || "Failed to create Instagram media container");
  }

  return data.id;
}

async function publishToInstagram(
  apiVer: string,
  igUserId: string,
  igToken: string,
  igUrls: string[],
  caption: string
): Promise<{ igPostId: string }> {
  let creationId: string;

  if (igUrls.length === 1) {
    creationId = await createIgMediaContainer(apiVer, igUserId, igToken, {
      image_url: igUrls[0],
      caption,
      is_ai_generated: "true",
    });
  } else {
    const childIds: string[] = [];
    for (const url of igUrls) {
      const childId = await createIgMediaContainer(apiVer, igUserId, igToken, {
        image_url: url,
        is_carousel_item: "true",
        is_ai_generated: "true",
      });
      childIds.push(childId);
    }

    // Brief pause so child containers finish processing before creating parent carousel
    await sleep(2000);

    creationId = await createIgMediaContainer(apiVer, igUserId, igToken, {
      media_type: "CAROUSEL",
      children: childIds.join(","),
      caption,
      is_ai_generated: "true",
    });
  }

  await sleep(1500);

  const publishRes = await fetch(
    `https://graph.facebook.com/${apiVer}/${igUserId}/media_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        creation_id: creationId,
        access_token: igToken,
      }),
    }
  );
  const publishData = await publishRes.json();

  if (publishData.error || !publishData.id) {
    throw new Error(publishData.error?.message || "Failed to publish Instagram container");
  }

  return { igPostId: publishData.id };
}

export async function POST(req: Request) {
  try {
    const formDataIn = await req.formData();
    const images = formDataIn.getAll("images") as File[];
    const caption = (formDataIn.get("caption") as string) || "";
    const publishMode = (formDataIn.get("publishMode") as string) || "publish"; // "publish" | "draft"
    const shareToInstagram =
      (formDataIn.get("shareToInstagram") as string) !== "false";

    const pageId = process.env.FB_PAGE_ID?.trim();
    const token = process.env.FB_PAGE_ACCESS_TOKEN?.trim();

    if (!pageId || !token) {
      return NextResponse.json(
        { error: "Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN in .env.local" },
        { status: 500 }
      );
    }

    const validImages = images.filter((f) => f && f.size > 0);
    if (validImages.length === 0) {
      return NextResponse.json(
        { error: "Please upload at least one image before publishing." },
        { status: 400 }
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

    // 1. Upload all images to Cloudinary
    const cloudinaryUploads = await Promise.all(
      validImages.map((img) => uploadFileToCloudinary(img))
    );
    const cloudinaryUrls = cloudinaryUploads.map((u) => u.url);
    const igUrls = cloudinaryUploads.map((u) => u.igUrl);

    const isDraft = publishMode === "draft";
    const apiVersion = BRAND_CONFIG?.metaApiVersion || "v26.0";
    const apiBase = `https://graph.facebook.com/${apiVersion}/${pageId}`;

    let fbPostId = "";

    // 2. Publish to Facebook (Single Photo vs Carousel)
    if (validImages.length === 1) {
      const fbForm = new FormData();
      fbForm.append("access_token", token);
      fbForm.append("caption", caption);
      fbForm.append("url", cloudinaryUrls[0]);
      fbForm.append("is_ai_generated", "true");
      fbForm.append("published", isDraft ? "false" : "true");

      if (isDraft) {
        fbForm.append("unpublished_content_type", "DRAFT");
      }

      const fbRes = await fetch(`${apiBase}/photos`, {
        method: "POST",
        body: fbForm,
      });

      const resData = await fbRes.json();
      if (resData.error) {
        return NextResponse.json({ error: resData.error.message }, { status: 400 });
      }
      fbPostId = resData.post_id || resData.id;
    } else {
      const uploadedMediaIds: string[] = [];

      for (const img of validImages) {
        const uploadForm = new FormData();
        uploadForm.append("access_token", token);
        uploadForm.append("source", img, img.name || "slide.png");
        uploadForm.append("published", "false");
        uploadForm.append("temporary", "true");

        const uploadRes = await fetch(`${apiBase}/photos`, {
          method: "POST",
          body: uploadForm,
        });
        const uploadData = await uploadRes.json();
        if (uploadData.error || !uploadData.id) {
          return NextResponse.json(
            { error: uploadData.error?.message || "Failed uploading carousel slide." },
            { status: 400 }
          );
        }
        uploadedMediaIds.push(uploadData.id);
      }

      const feedPayload: Record<string, any> = {
        access_token: token,
        message: caption,
        published: !isDraft,
        is_ai_generated: true,
        attached_media: uploadedMediaIds.map((id) => ({ media_fbid: id })),
      };

      if (isDraft) {
        feedPayload.unpublished_content_type = "DRAFT";
      }

      const feedRes = await fetch(`${apiBase}/feed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(feedPayload),
      });

      const feedData = await feedRes.json();
      if (feedData.error) {
        return NextResponse.json({ error: feedData.error.message }, { status: 400 });
      }
      fbPostId = feedData.id;
    }

    // 3. Also share to Instagram with AI content = true when publishing live
    let igPostId: string | null = null;
    let igError: string | null = null;

    const igUserId = process.env.IG_USER_ID?.trim();
    const igToken = process.env.IG_ACCESS_TOKEN?.trim();

    if (!isDraft && shareToInstagram && igUserId && igToken) {
      try {
        const igResult = await publishToInstagram(
          apiVersion,
          igUserId,
          igToken,
          igUrls,
          caption
        );
        igPostId = igResult.igPostId;
      } catch (err: any) {
        igError = err.message || "Instagram publish failed";
        console.error("Instagram Publish Error:", err);
      }
    }

    return NextResponse.json({
      success: true,
      mode: publishMode,
      imageCount: validImages.length,
      postId: fbPostId,
      igPostId,
      igError,
      cloudinaryUrls,
    });
  } catch (error: any) {
    console.error("Publish Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to publish" },
      { status: 500 }
    );
  }
}