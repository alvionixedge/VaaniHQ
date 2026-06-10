import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { contentInsights, creatorMetricsDaily, postMetrics, users } from '@/db/schema';
import { desc, eq, sql } from 'drizzle-orm';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Unified intelligence dashboard payload (Section 23): growth series,
// headline numbers, best-time/best-language recommendations, latest insight.
export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'The intelligence dashboard requires the PRO plan');
  }

  const series = await db
    .select()
    .from(creatorMetricsDaily)
    .where(eq(creatorMetricsDaily.userId, userId))
    .orderBy(desc(creatorMetricsDaily.day))
    .limit(30);

  const [latestInsight] = await db
    .select()
    .from(contentInsights)
    .where(eq(contentInsights.userId, userId))
    .orderBy(desc(contentInsights.generatedAt))
    .limit(1);

  // Best posting hour by average engagement (from stored features).
  const posts = await db
    .select()
    .from(postMetrics)
    .where(eq(postMetrics.userId, userId))
    .orderBy(desc(postMetrics.engRate))
    .limit(50);

  const hourBuckets = new Map<number, { total: number; n: number }>();
  const langBuckets = new Map<string, { total: number; n: number }>();
  for (const p of posts) {
    const hour = p.featuresJson ? (JSON.parse(p.featuresJson).hour as number | undefined) : undefined;
    if (typeof hour === 'number') {
      const b = hourBuckets.get(hour) ?? { total: 0, n: 0 };
      b.total += p.engRate;
      b.n += 1;
      hourBuckets.set(hour, b);
    }
    if (p.language) {
      const b = langBuckets.get(p.language) ?? { total: 0, n: 0 };
      b.total += p.engRate;
      b.n += 1;
      langBuckets.set(p.language, b);
    }
  }
  const bestHour = [...hourBuckets.entries()].sort(
    (a, b) => b[1].total / b[1].n - a[1].total / a[1].n
  )[0]?.[0];
  const bestLanguage = [...langBuckets.entries()].sort(
    (a, b) => b[1].total / b[1].n - a[1].total / a[1].n
  )[0]?.[0];

  const [{ totalReach, avgEng }] = await db
    .select({
      totalReach: sql<number>`coalesce(sum(${postMetrics.reach}),0)::int`,
      avgEng: sql<number>`coalesce(avg(${postMetrics.engRate}),0)::int`,
    })
    .from(postMetrics)
    .where(eq(postMetrics.userId, userId));

  return Response.json({
    headline: {
      totalReach,
      avgEngagementBps: avgEng,
      postsAnalyzed: posts.length,
      bestHourIst: typeof bestHour === 'number' ? bestHour : null,
      bestLanguage: bestLanguage ?? null,
    },
    series: series.reverse(),
    latestInsight: latestInsight
      ? {
          summary: latestInsight.summary,
          suggestions: JSON.parse(latestInsight.suggestions),
          generatedAt: latestInsight.generatedAt,
        }
      : null,
  });
}
