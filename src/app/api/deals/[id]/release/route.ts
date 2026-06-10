import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { applications, brands, campaigns, deals } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Brand confirms delivery → escrow releases (minus commission).
// Money movement itself goes through Razorpay Route in Wave 2 — this
// endpoint drives the authoritative state machine.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [deal] = await db.select().from(deals).where(eq(deals.id, params.id));
  if (!deal) return jsonError(404, 'NOT_FOUND');

  const [application] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, deal.applicationId));
  if (!application) return jsonError(404, 'NOT_FOUND');
  const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, application.campaignId));
  if (!campaign) return jsonError(404, 'NOT_FOUND');
  const [brand] = await db.select().from(brands).where(eq(brands.id, campaign.brandId));
  if (!brand || brand.ownerUserId !== userId) return jsonError(403, 'UNAUTHORIZED');

  if (deal.deliverStatus !== 'DELIVERED') {
    return jsonError(422, 'INVALID_INPUT', 'Deal must be DELIVERED before release');
  }
  if (deal.escrowStatus !== 'HELD') {
    return jsonError(422, 'INVALID_INPUT', `Escrow is already ${deal.escrowStatus}`);
  }

  const [updated] = await db
    .update(deals)
    .set({ escrowStatus: 'RELEASED' })
    .where(eq(deals.id, params.id))
    .returning();
  await db.update(campaigns).set({ status: 'COMPLETED' }).where(eq(campaigns.id, campaign.id));

  return Response.json({ deal: updated });
}
