import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { applications, deals } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Creator marks the deal delivered (Section 24.3).
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [deal] = await db.select().from(deals).where(eq(deals.id, params.id));
  if (!deal) return jsonError(404, 'NOT_FOUND');

  const [application] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, deal.applicationId));
  if (!application || application.creatorId !== userId) return jsonError(403, 'UNAUTHORIZED');
  if (deal.deliverStatus !== 'PENDING') {
    return jsonError(422, 'INVALID_INPUT', `Deal is already ${deal.deliverStatus}`);
  }

  const [updated] = await db
    .update(deals)
    .set({ deliverStatus: 'DELIVERED' })
    .where(eq(deals.id, params.id))
    .returning();

  return Response.json({ deal: updated });
}
