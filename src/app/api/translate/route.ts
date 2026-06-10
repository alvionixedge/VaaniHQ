import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { generations, users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { callClaude } from '@/lib/anthropic';
import { translateSystemPrompt } from '@/lib/prompts';
import { checkAndIncrementUsage, UsageError } from '@/lib/usage';
import { checkRateLimit } from '@/lib/ratelimit';
import { translateSchema } from '@/lib/validation';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  if (!(await checkRateLimit(userId))) return jsonError(429, 'RATE_LIMITED');

  const parsed = translateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);
  const { input_text, target_language, style } = parsed.data;

  try {
    await checkAndIncrementUsage(userId, target_language);
  } catch (e) {
    if (e instanceof UsageError) return jsonError(e.status, e.code);
    throw e;
  }

  let translated: string;
  let tokensUsed: number;
  try {
    const result = await callClaude({
      system: translateSystemPrompt(target_language, style),
      user: input_text,
      maxTokens: 600,
      temperature: style === 'FORMAL' ? 0.4 : 0.8,
    });
    translated = result.text;
    tokensUsed = result.tokensUsed;
  } catch (e) {
    console.error('[translate] AI_ERROR', e instanceof Error ? e.message : e);
    return jsonError(500, 'AI_ERROR', 'Translation failed — safe to retry');
  }

  const [row] = await db
    .insert(generations)
    .values({
      userId,
      topic: 'TRANSLATION',
      language: target_language,
      tone: style,
      platform: 'INSTAGRAM',
      inputText: input_text,
      outputText: translated,
      tokensUsed,
    })
    .returning({ id: generations.id });

  const [user] = await db.select().from(users).where(eq(users.id, userId));

  return Response.json({
    translated_text: translated,
    generation_id: row.id,
    usage_this_month: user?.usageCount ?? 0,
  });
}
