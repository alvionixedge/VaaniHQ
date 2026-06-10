import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { assistantMessages, contentInsights, creatorMetricsDaily, users } from '@/db/schema';
import { desc, eq } from 'drizzle-orm';
import { getAnthropic, CLAUDE_MODEL } from '@/lib/anthropic';
import { growthCoachSystemPrompt } from '@/lib/prompts';
import { topTrends } from '@/lib/trends';
import { checkAndIncrementUsage, UsageError } from '@/lib/usage';
import { checkRateLimit } from '@/lib/ratelimit';
import { planAllows } from '@/lib/plans';
import { assistantChatSchema } from '@/lib/validation';
import { jsonError } from '@/lib/utils';
import type { Language } from '@/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');
  const history = await db
    .select()
    .from(assistantMessages)
    .where(eq(assistantMessages.userId, userId))
    .orderBy(desc(assistantMessages.createdAt))
    .limit(30);
  return Response.json({ messages: history.reverse() });
}

// Retrieval-then-generate chat (Section 25.2): assembles compact structured
// context from stored metrics + ranked trends; never raw scraped data.
export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  if (!(await checkRateLimit(userId))) return jsonError(429, 'RATE_LIMITED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'The growth assistant requires the PRO plan');
  }

  const parsed = assistantChatSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);
  const message = parsed.data.message;

  const language = (user.languages[0] ?? 'HINDI') as Language;
  try {
    await checkAndIncrementUsage(userId, language);
  } catch (e) {
    if (e instanceof UsageError) return jsonError(e.status, e.code);
    throw e;
  }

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
  const trends = await topTrends({ language, limit: 8 });
  const recentChat = await db
    .select()
    .from(assistantMessages)
    .where(eq(assistantMessages.userId, userId))
    .orderBy(desc(assistantMessages.createdAt))
    .limit(10);

  const context = `CREATOR DATA (ground every answer in this):
${JSON.stringify({
    profile: { languages: user.languages, region: user.regionCode, niche: user.niche },
    growthMetrics: metrics.map((m) => ({ day: m.day, reach: m.reach, engRateBps: m.engRate })),
    latestInsight: insight?.summary ?? null,
    topTrends: trends.map((t) => ({ label: t.label, score: t.score, velocity: t.velocity })),
  })}`;

  try {
    const history = recentChat.reverse().map((m) => ({
      role: (m.role === 'USER' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: m.content,
    }));

    const res = await getAnthropic().messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 800,
      temperature: 0.7,
      system: `${growthCoachSystemPrompt(language)}\n\n${context}`,
      messages: [...history, { role: 'user', content: message }],
    });
    const answer = res.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('')
      .trim();

    await db.insert(assistantMessages).values([
      { userId, role: 'USER', content: message },
      { userId, role: 'ASSISTANT', content: answer },
    ]);

    return Response.json({ answer });
  } catch (e) {
    console.error('[assistant/chat]', e instanceof Error ? e.message : e);
    return jsonError(500, 'AI_ERROR', 'Chat failed — safe to retry');
  }
}
