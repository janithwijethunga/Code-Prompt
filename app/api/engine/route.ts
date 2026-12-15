import { NextResponse, connection } from "next/server";
import { PILLARS, type PillarId } from "@/lib/contentRules";
import { WEEKDAYS, dayKey, readTimeZone, readTrendingShare, readWeekPlan, weekdayIn } from "@/lib/contentPlan";
import { readEngineState, saveEngineState } from "@/lib/engineState";
import { errorMessage } from "@/lib/errors";
import { refreshPerformance } from "@/lib/performance";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { TOPIC_BANK } from "@/lib/topicBank";
import { fetchTrendItems, scoreTrends } from "@/lib/trendSources";

// "Content plan & what's working" on the site.
// GET: the week's themes, the topic bank and the last results report.
// POST {action:"refresh"}: read your posts' results from Facebook now.
// POST {action:"trends"}: what's trending right now, scored (nothing is saved).
// Needs sign-in like every other route (see proxy.ts).

export const maxDuration = 60;

export async function GET() {
  await connection();
  const timeZone = readTimeZone();
  const plan = readWeekPlan();
  const state = await readEngineState();
  const today = weekdayIn(new Date(), timeZone);

  const perPillar = Object.fromEntries(
    (Object.keys(PILLARS) as PillarId[]).map((p) => [p, TOPIC_BANK.filter((t) => t.pillar === p).length])
  );

  return NextResponse.json({
    timeZone,
    today,
    trendingShare: readTrendingShare(),
    week: WEEKDAYS.map((d) => ({ weekday: d, ...plan[d] })),
    pillarLabels: Object.fromEntries((Object.keys(PILLARS) as PillarId[]).map((p) => [p, PILLARS[p].label])),
    bank: { total: TOPIC_BANK.length, perPillar },
    usedLast30Days: state.used.filter((u) => u.day >= dayKey(new Date(Date.now() - 30 * 864e5), timeZone)).length,
    memoryOn: isCloudinaryConfigured(),
    performance: state.performance ?? null,
  });
}

export async function POST(req: Request) {
  let action: unknown;
  try {
    action = ((await req.json()) as { action?: unknown })?.action;
  } catch {
    return NextResponse.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  try {
    if (action === "refresh") {
      const state = await readEngineState();
      const performance = await refreshPerformance(state.posts, readTimeZone());
      state.performance = performance;
      await saveEngineState(state);
      return NextResponse.json({ performance });
    }

    if (action === "trends") {
      const state = await readEngineState();
      const used = new Set(state.used.filter((u) => u.key.startsWith("trend:")).map((u) => u.key.slice(6)));
      const trends = scoreTrends(await fetchTrendItems(), {
        usedIds: used,
        pillarWeights: state.performance?.pillarWeights,
      }).slice(0, 12);
      return NextResponse.json({ trends });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("Engine Error:", error);
    return NextResponse.json({ error: errorMessage(error, "That didn't work") }, { status: 500 });
  }
}
