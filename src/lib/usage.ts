import { db } from '@/db';
import { users } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import { PLAN_LIMITS } from '@/lib/plans';

export class UsageError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

/**
 * Validates language access + monthly quota, then increments usage.
 * Throws UsageError(403, LANGUAGE_NOT_UNLOCKED) or UsageError(402, PLAN_LIMIT_REACHED).
 */
export async function checkAndIncrementUsage(userId: string, language: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw new UsageError(401, 'UNAUTHORIZED');

  if (!user.languages.includes(language)) {
    throw new UsageError(403, 'LANGUAGE_NOT_UNLOCKED');
  }

  // Monthly window rollover: reset count on the 1st of the next month.
  if (new Date() > user.usageResetAt) {
    const nextReset = new Date();
    nextReset.setMonth(nextReset.getMonth() + 1, 1);
    nextReset.setHours(0, 0, 0, 0);
    await db
      .update(users)
      .set({ usageCount: 1, usageResetAt: nextReset })
      .where(eq(users.id, userId));
    return user;
  }

  const limit = PLAN_LIMITS[user.plan as keyof typeof PLAN_LIMITS] ?? PLAN_LIMITS.FREE;
  if (user.usageCount >= limit) {
    throw new UsageError(402, 'PLAN_LIMIT_REACHED');
  }

  await db
    .update(users)
    .set({ usageCount: sql`${users.usageCount} + 1` })
    .where(eq(users.id, userId));
  return user;
}
