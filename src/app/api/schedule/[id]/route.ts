import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { scheduledPosts } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [post] = await db
    .select()
    .from(scheduledPosts)
    .where(and(eq(scheduledPosts.id, params.id), eq(scheduledPosts.userId, userId)));
  if (!post) return jsonError(404, 'NOT_FOUND');
  if (post.status !== 'PENDING') {
    return jsonError(422, 'INVALID_INPUT', 'Only PENDING posts can be cancelled');
  }

  await db
    .update(scheduledPosts)
    .set({ status: 'CANCELLED' })
    .where(eq(scheduledPosts.id, params.id));

  return Response.json({ post_id: params.id, status: 'CANCELLED' });
}
