import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { scheduledPosts, users } from '@/db/schema';
import { desc, eq } from 'drizzle-orm';
import { scheduleSchema } from '@/lib/validation';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'scheduler')) {
    return jsonError(403, 'PLAN_REQUIRED', 'Scheduling requires STARTER or above');
  }

  const parsed = scheduleSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);
  const { caption, language, platform, media_key, scheduled_at } = parsed.data;

  const when = new Date(scheduled_at);
  const now = Date.now();
  if (when.getTime() < now + 5 * 60 * 1000) {
    return jsonError(422, 'INVALID_INPUT', 'scheduled_at must be at least 5 minutes in the future');
  }
  if (when.getTime() > now + 90 * 24 * 60 * 60 * 1000) {
    return jsonError(422, 'INVALID_INPUT', 'scheduled_at must be within 90 days');
  }

  const [row] = await db
    .insert(scheduledPosts)
    .values({ userId, caption, language, platform, mediaKey: media_key, scheduledAt: when })
    .returning({ id: scheduledPosts.id, scheduledAt: scheduledPosts.scheduledAt, status: scheduledPosts.status });

  return Response.json(
    { post_id: row.id, scheduled_at: row.scheduledAt.toISOString(), status: row.status },
    { status: 201 }
  );
}

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const posts = await db
    .select()
    .from(scheduledPosts)
    .where(eq(scheduledPosts.userId, userId))
    .orderBy(desc(scheduledPosts.scheduledAt))
    .limit(100);

  return Response.json({ posts });
}
