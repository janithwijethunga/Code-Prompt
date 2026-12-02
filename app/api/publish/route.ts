import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const formDataIn = await req.formData();
    const imageFile = formDataIn.get("image") as File | null;
    const caption = (formDataIn.get("caption") as string) || "";
    const commentContent = (formDataIn.get("commentContent") as string) || "";
    const isAiGenerated = formDataIn.get("isAiGenerated") === "true";

    const pageId = process.env.FB_PAGE_ID;
    const token = process.env.FB_PAGE_ACCESS_TOKEN;

    if (!pageId || !token) {
      return NextResponse.json({ error: "Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN in .env.local" }, { status: 500 });
    }

    if (!imageFile) {
      return NextResponse.json({ error: "Please upload an image before publishing." }, { status: 400 });
    }

    // 1. Publish photo + caption to Facebook Page
    const fbForm = new FormData();
    fbForm.append("access_token", token);
    fbForm.append("caption", caption);
    fbForm.append("source", imageFile, imageFile.name || "post.png");
    fbForm.append("is_ai_generated", isAiGenerated ? "true" : "false");

    const fbRes = await fetch(`https://graph.facebook.com/v27.0/${pageId}/photos`, {
      method: "POST",
      body: fbForm,
    });

    const resData = await fbRes.json();
    if (resData.error) {
      return NextResponse.json({ error: resData.error.message }, { status: 400 });
    }

    const postId = resData.post_id || resData.id;

    // 2. Automatically post the step-by-step content as the first comment
    let commentId = null;
    if (postId && commentContent.trim()) {
      const commentRes = await fetch(`https://graph.facebook.com/v27.0/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_token: token,
          message: commentContent,
        }),
      });
      const commentData = await commentRes.json();
      if (commentData.id) {
        commentId = commentData.id;
      } else {
        console.warn("Comment warning:", commentData);
      }
    }

    return NextResponse.json({
      success: true,
      postId,
      commentId,
    });
  } catch (error: any) {
    console.error("Publish Error:", error);
    return NextResponse.json({ error: error.message || "Failed to publish" }, { status: 500 });
  }
}