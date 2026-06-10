import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { generations, users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { callClaude, temperatureForTone } from '@/lib/anthropic';
import { captionSystemPrompt } from '@/lib/prompts';
import { checkAndIncrementUsage, UsageError } from '@/lib/usage';
import { checkRateLimit } from '@/lib/ratelimit';
import { generateSchema } from '@/lib/validation';
import { PLAN_LIMITS } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  if (!(await checkRateLimit(userId))) return jsonError(429, 'RATE_LIMITED');

  const parsed = generateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);
  const { topic, language, tone, platform } = parsed.data;

  try {
    await checkAndIncrementUsage(userId, language);
  } catch (e) {
    if (e instanceof UsageError) return jsonError(e.status, e.code);
    throw e;
  }

  let caption: string;
  let tokensUsed: number;
  try {
    const result = await callClaude({
      system: captionSystemPrompt(language, tone, platform),
      user: `Topic: ${topic}`,
      maxTokens: 400,
      temperature: temperatureForTone(tone),
    });
    caption = result.text;
    tokensUsed = result.tokensUsed;
  } catch (e) {
    console.error('[generate] AI_ERROR', e instanceof Error ? e.message : e);
    return jsonError(500, 'AI_ERROR', 'Caption generation failed — safe to retry');
  }

  const [row] = await db
    .insert(generations)
    .values({ userId, topic, language, tone, platform, outputText: caption, tokensUsed })
    .returning({ id: generations.id });

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  const limit = PLAN_LIMITS[(user?.plan ?? 'FREE') as keyof typeof PLAN_LIMITS];

  return Response.json({
    caption,
    generation_id: row.id,
    tokens_used: tokensUsed,
    usage_this_month: user?.usageCount ?? 0,
    usage_limit: Number.isFinite(limit) ? limit : null,
  });
}
