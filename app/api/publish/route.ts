import { NextResponse } from "next/server";
import { BRAND_CONFIG } from "@/lib/contentRules";

export async function POST(req: Request) {
  try {
    const formDataIn = await req.formData();
    const images = formDataIn.getAll("images") as File[];
    const caption = (formDataIn.get("caption") as string) || "";
    const publishMode = (formDataIn.get("publishMode") as string) || "publish"; // "publish" | "draft"

    const pageId = process.env.FB_PAGE_ID;
    const token = process.env.FB_PAGE_ACCESS_TOKEN;

    if (!pageId || !token) {
      return NextResponse.json(
        { error: "Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN in .env.local" },
        { status: 500 },
      );
    }

    const validImages = images.filter((f) => f && f.size > 0);
    if (validImages.length === 0) {
      return NextResponse.json(
        { error: "Please upload at least one image before publishing." },
        { status: 400 },
      );
    }

    const isDraft = publishMode === "draft";
    const apiBase = `https://graph.facebook.com/${BRAND_CONFIG.metaApiVersion}/${pageId}`;

    // =========================================================
    // CASE A: SINGLE PHOTO POST (4:5 Portrait or 1:1)
    // =========================================================
    if (validImages.length === 1) {
      const fbForm = new FormData();
      fbForm.append("access_token", token);
      fbForm.append("caption", caption);
      fbForm.append(
        "source",
        validImages[0],
        validImages[0].name || "post.png",
      );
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
        return NextResponse.json(
          { error: resData.error.message },
          { status: 400 },
        );
      }

      return NextResponse.json({
        success: true,
        mode: publishMode,
        imageCount: 1,
        postId: resData.post_id || resData.id,
      });
    }

    // =========================================================
    // CASE B: MULTI-PHOTO CAROUSEL / ALBUM POST (2+ Images)
    // =========================================================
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
          {
            error:
              uploadData.error?.message || "Failed uploading carousel slide.",
          },
          { status: 400 },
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
      return NextResponse.json(
        { error: feedData.error.message },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      mode: publishMode,
      imageCount: validImages.length,
      postId: feedData.id,
    });
  } catch (error: any) {
    console.error("Publish Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to publish" },
      { status: 500 },
    );
  }
}
