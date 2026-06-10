import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { applications, campaigns } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { applySchema } from '@/lib/validation';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, params.id));
  if (!campaign) return jsonError(404, 'NOT_FOUND');
  if (campaign.status !== 'OPEN') return jsonError(422, 'INVALID_INPUT', 'Campaign is not open');

  const parsed = applySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);

  const [existing] = await db
    .select()
    .from(applications)
    .where(and(eq(applications.campaignId, params.id), eq(applications.creatorId, userId)));
  if (existing) return jsonError(422, 'INVALID_INPUT', 'You already applied to this campaign');

  const [row] = await db
    .insert(applications)
    .values({
      campaignId: params.id,
      creatorId: userId,
      pitch: parsed.data.pitch,
      quoteInr: parsed.data.quote_inr,
    })
    .returning();

  return Response.json({ application: row }, { status: 201 });
}
