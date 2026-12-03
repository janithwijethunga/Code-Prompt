import { NextResponse } from "next/server";
import { BRAND_CONFIG } from "@/lib/contentRules";

export async function GET() {
  const pageId = process.env.FB_PAGE_ID;
  const token = process.env.FB_PAGE_ACCESS_TOKEN;

  if (!pageId || !token) {
    return NextResponse.json({ configured: false, posts: [] });
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${BRAND_CONFIG.metaApiVersion}/${pageId}/published_posts?fields=id,message,created_time,shares,reactions.summary(true),comments.summary(true)&limit=12&access_token=${token}`,
      { cache: "no-store" }
    );
    const data = await res.json();

    if (data.error || !Array.isArray(data.data)) {
      return NextResponse.json({
        configured: true,
        error: data.error?.message || "Could not load analytics",
        posts: [],
      });
    }

    const posts = data.data.map((p: any) => {
      const hook = (p.message || "(No caption)").split("\n")[0].trim();
      const reactions = p.reactions?.summary?.total_count || 0;
      const comments = p.comments?.summary?.total_count || 0;
      const shares = p.shares?.count || 0;
      const score = reactions + comments * 3 + shares * 5;
      return {
        id: p.id,
        hook,
        created_time: p.created_time,
        reactions,
        comments,
        shares,
        score,
      };
    });

    const totals = posts.reduce(
      (acc: any, p: any) => ({
        reactions: acc.reactions + p.reactions,
        comments: acc.comments + p.comments,
        shares: acc.shares + p.shares,
      }),
      { reactions: 0, comments: 0, shares: 0 }
    );

    const topPost = [...posts].sort((a, b) => b.score - a.score)[0] || null;

    return NextResponse.json({
      configured: true,
      postCount: posts.length,
      totals,
      topPost,
      posts: posts.slice(0, 5),
    });
  } catch (err: any) {
    return NextResponse.json({ configured: true, error: err.message, posts: [] });
  }
}