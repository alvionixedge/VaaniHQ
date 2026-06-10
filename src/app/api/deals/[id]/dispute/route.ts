import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { applications, brands, campaigns, deals } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { sendEmail } from '@/lib/email';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Either party opens a dispute → escrow stays HELD, support is notified
// (manual review workflow, Section 24.3).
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
  const [brand] = campaign
    ? await db.select().from(brands).where(eq(brands.id, campaign.brandId))
    : [undefined];

  const isCreator = application.creatorId === userId;
  const isBrand = brand?.ownerUserId === userId;
  if (!isCreator && !isBrand) return jsonError(403, 'UNAUTHORIZED');

  if (deal.escrowStatus !== 'HELD') {
    return jsonError(422, 'INVALID_INPUT', 'Only HELD deals can be disputed');
  }

  const [updated] = await db
    .update(deals)
    .set({ deliverStatus: 'DISPUTED' })
    .where(eq(deals.id, params.id))
    .returning();

  await sendEmail({
    to: process.env.EMAIL_REPLY_TO ?? 'support@vaanihq.in',
    subject: `Marketplace dispute opened — deal ${deal.id}`,
    html: `<p>Deal <strong>${deal.id}</strong> was disputed by the ${isCreator ? 'creator' : 'brand'}. Amount: ₹${(deal.amountInr / 100).toFixed(2)}. Review required.</p>`,
  });

  return Response.json({ deal: updated });
}
