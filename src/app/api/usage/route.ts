import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { PLAN_LIMITS } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');

  const limit = PLAN_LIMITS[user.plan as keyof typeof PLAN_LIMITS] ?? PLAN_LIMITS.FREE;
  const finite = Number.isFinite(limit);

  return Response.json({
    plan: user.plan,
    usage_this_month: user.usageCount,
    usage_limit: finite ? limit : null,
    reset_at: user.usageResetAt.toISOString(),
    percentage_used: finite ? Math.round((user.usageCount / limit) * 1000) / 10 : 0,
    languages_unlocked: user.languages,
    ig_connected: Boolean(user.igUserId),
  });
}
