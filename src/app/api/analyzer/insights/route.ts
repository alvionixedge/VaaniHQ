import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { contentInsights, postMetrics, users } from '@/db/schema';
import { desc, eq } from 'drizzle-orm';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'Insights require the PRO plan');
  }

  const [latest] = await db
    .select()
    .from(contentInsights)
    .where(eq(contentInsights.userId, userId))
    .orderBy(desc(contentInsights.generatedAt))
    .limit(1);

  const topPosts = await db
    .select()
    .from(postMetrics)
    .where(eq(postMetrics.userId, userId))
    .orderBy(desc(postMetrics.engRate))
    .limit(5);

  return Response.json({
    summary: latest?.summary ?? null,
    suggestions: latest ? JSON.parse(latest.suggestions) : [],
    generatedAt: latest?.generatedAt ?? null,
    topPosts,
  });
}
