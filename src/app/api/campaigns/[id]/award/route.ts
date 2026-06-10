import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { applications, brands, campaigns, deals } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { awardSchema } from '@/lib/validation';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Vaani HQ commission on marketplace deals (basis points).
const COMMISSION_BPS = 1000; // 10%

// Brand awards a deal → creates the deal row with an escrow HOLD.
// NOTE (Section 24.3): actual money movement must go through Razorpay Route
// (or equivalent escrow) — wire transfers in Wave 2 after legal/payments
// review. The deal/escrow state machine is fully tracked here.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, params.id));
  if (!campaign) return jsonError(404, 'NOT_FOUND');

  const [brand] = await db.select().from(brands).where(eq(brands.id, campaign.brandId));
  if (!brand || brand.ownerUserId !== userId) return jsonError(403, 'UNAUTHORIZED');

  const parsed = awardSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);

  const [application] = await db
    .select()
    .from(applications)
    .where(
      and(eq(applications.id, parsed.data.application_id), eq(applications.campaignId, params.id))
    );
  if (!application) return jsonError(404, 'NOT_FOUND', 'Application not found for this campaign');

  const commission = Math.round((application.quoteInr * COMMISSION_BPS) / 10000);

  const [deal] = await db
    .insert(deals)
    .values({
      applicationId: application.id,
      amountInr: application.quoteInr,
      commissionInr: commission,
    })
    .returning();

  await db.update(applications).set({ status: 'AWARDED' }).where(eq(applications.id, application.id));
  await db.update(campaigns).set({ status: 'AWARDED' }).where(eq(campaigns.id, params.id));

  return Response.json({ deal }, { status: 201 });
}
