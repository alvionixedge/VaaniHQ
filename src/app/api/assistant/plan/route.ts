import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { contentInsights, creatorMetricsDaily, growthPlans, users } from '@/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import { callClaude } from '@/lib/anthropic';
import { growthCoachSystemPrompt } from '@/lib/prompts';
import { topTrends } from '@/lib/trends';
import { checkAndIncrementUsage, UsageError } from '@/lib/usage';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';
import type { Language } from '@/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function weekStart(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - d.getUTCDay()); // Sunday
  return d;
}

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');
  const [plan] = await db
    .select()
    .from(growthPlans)
    .where(and(eq(growthPlans.userId, userId), eq(growthPlans.weekOf, weekStart())))
    .limit(1);
  return Response.json({ plan: plan ? JSON.parse(plan.planJson) : null, weekOf: weekStart() });
}

// Generates/refreshes this week's growth plan (Section 25). Weekly plans are
// cached per week; metered against plan limits like generations.
export async function POST() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'The growth assistant requires the PRO plan');
  }

  const language = (user.languages[0] ?? 'HINDI') as Language;

  try {
    await checkAndIncrementUsage(userId, language);
  } catch (e) {
    if (e instanceof UsageError) return jsonError(e.status, e.code);
    throw e;
  }

  // Assemble compact, structured context server-side (Section 25.2).
  const metrics = await db
    .select()
    .from(creatorMetricsDaily)
    .where(eq(creatorMetricsDaily.userId, userId))
    .orderBy(desc(creatorMetricsDaily.day))
    .limit(14);
  const [insight] = await db
    .select()
    .from(contentInsights)
    .where(eq(contentInsights.userId, userId))
    .orderBy(desc(contentInsights.generatedAt))
    .limit(1);
  const trends = await topTrends({ language, limit: 10 });

  const context = {
    profile: { languages: user.languages, region: user.regionCode, niche: user.niche, plan: user.plan },
    growthMetrics: metrics.map((m) => ({ day: m.day, reach: m.reach, engRateBps: m.engRate })),
    latestInsight: insight ? { summary: insight.summary, suggestions: JSON.parse(insight.suggestions) } : null,
    topTrends: trends.map((t) => ({ label: t.label, kind: t.kind, score: t.score, velocity: t.velocity })),
  };

  try {
    const result = await callClaude({
      system:
        growthCoachSystemPrompt(language) +
        '\n\nProduce a weekly growth plan as strict JSON: {"focus": "<one-line weekly focus>", "posts": [{"day": "<weekday>", "language": "<LANG>", "tone": "<TONE>", "idea": "<post idea>", "trend": "<trend to ride or null>", "bestTime": "<e.g. 19:00 IST>"}], "tip": "<one growth tip>"} with 4-6 posts.',
      user: JSON.stringify(context),
      maxTokens: 1200,
      temperature: 0.7,
    });

    let planJson = result.text;
    try {
      planJson = JSON.stringify(JSON.parse(result.text));
    } catch {
      planJson = JSON.stringify({ focus: result.text, posts: [], tip: '' });
    }

    const week = weekStart();
    const [existing] = await db
      .select({ id: growthPlans.id })
      .from(growthPlans)
      .where(and(eq(growthPlans.userId, userId), eq(growthPlans.weekOf, week)));
    if (existing) {
      await db.update(growthPlans).set({ planJson }).where(eq(growthPlans.id, existing.id));
    } else {
      await db.insert(growthPlans).values({ userId, weekOf: week, planJson });
    }

    return Response.json({ plan: JSON.parse(planJson), weekOf: week });
  } catch (e) {
    console.error('[assistant/plan]', e instanceof Error ? e.message : e);
    return jsonError(500, 'AI_ERROR', 'Plan generation failed — safe to retry');
  }
}
