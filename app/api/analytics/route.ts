import { NextResponse } from "next/server";
import { getPageCredentials, getPublishedPosts } from "@/lib/meta";
import { errorMessage } from "@/lib/errors";

export async function GET() {
  if (!getPageCredentials()) {
    return NextResponse.json({ configured: false, posts: [] });
  }

  try {
    const raw = await getPublishedPosts(
      "id,message,created_time,shares,reactions.summary(true),comments.summary(true)",
      12
    );

    const posts = raw.map((p) => {
      const reactions = p.reactions?.summary?.total_count ?? 0;
      const comments = p.comments?.summary?.total_count ?? 0;
      const shares = p.shares?.count ?? 0;
      return {
        id: p.id,
        hook: (p.message || "(No caption)").split("\n")[0].trim(),
        created_time: p.created_time,
        reactions,
        comments,
        shares,
        score: reactions + comments * 3 + shares * 5,
      };
    });

    const totals = posts.reduce(
      (acc, p) => ({
        reactions: acc.reactions + p.reactions,
        comments: acc.comments + p.comments,
        shares: acc.shares + p.shares,
      }),
      { reactions: 0, comments: 0, shares: 0 }
    );

    const topPost = posts.reduce<(typeof posts)[number] | null>(
      (best, p) => (!best || p.score > best.score ? p : best),
      null
    );

    return NextResponse.json({
      configured: true,
      postCount: posts.length,
      totals,
      topPost,
      posts: posts.slice(0, 5),
    });
  } catch (err) {
    return NextResponse.json({
      configured: true,
      error: errorMessage(err, "Could not load analytics"),
      posts: [],
    });
  }
}
