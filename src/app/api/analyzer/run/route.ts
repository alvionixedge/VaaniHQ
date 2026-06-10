import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { contentInsights, postMetrics, users } from '@/db/schema';
import { desc, eq } from 'drizzle-orm';
import { callClaude } from '@/lib/anthropic';
import { analyzerSystemPrompt } from '@/lib/prompts';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Computes top vs bottom performers and asks Claude to explain the
// difference (Section 21.4). Claude receives structured data only.
export async function POST() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'The analyzer requires the PRO plan');
  }

  const rows = await db
    .select()
    .from(postMetrics)
    .where(eq(postMetrics.userId, userId))
    .orderBy(desc(postMetrics.engRate))
    .limit(50);

  if (rows.length < 4) {
    return jsonError(422, 'INVALID_INPUT', 'Not enough analyzed posts — run a sync first');
  }

  const strip = (r: (typeof rows)[number]) => ({
    format: r.format,
    language: r.language,
    postedAt: r.postedAt,
    reach: r.reach,
    likes: r.likes,
    comments: r.comments,
    saves: r.saves,
    shares: r.shares,
    engRateBps: r.engRate,
    features: r.featuresJson ? JSON.parse(r.featuresJson) : null,
  });

  const top = rows.slice(0, Math.min(5, Math.floor(rows.length / 2))).map(strip);
  const bottom = rows.slice(-Math.min(5, Math.floor(rows.length / 2))).map(strip);

  try {
    const result = await callClaude({
      system: analyzerSystemPrompt(),
      user: JSON.stringify({ topPerformers: top, bottomPerformers: bottom }),
      maxTokens: 800,
      temperature: 0.4,
    });

    let summary = result.text;
    let suggestions = '[]';
    try {
      const parsed = JSON.parse(result.text) as { summary: string; suggestions: string[] };
      summary = parsed.summary;
      suggestions = JSON.stringify(parsed.suggestions);
    } catch {
      // model returned prose — keep it as the summary
    }

    const [row] = await db
      .insert(contentInsights)
      .values({ userId, summary, suggestions })
      .returning();

    return Response.json({
      summary: row.summary,
      suggestions: JSON.parse(row.suggestions),
      generatedAt: row.generatedAt,
    });
  } catch (e) {
    console.error('[analyzer/run]', e instanceof Error ? e.message : e);
    return jsonError(500, 'AI_ERROR', 'Analysis failed — safe to retry');
  }
}
