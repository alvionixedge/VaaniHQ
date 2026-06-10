import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { brands, users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { brandSchema } from '@/lib/validation';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Brand accounts start PENDING; verification is a manual trust-and-safety
// step (Section 24.3) before campaigns go live.
export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const parsed = brandSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);

  const [existing] = await db.select().from(brands).where(eq(brands.ownerUserId, userId));
  if (existing) return jsonError(422, 'INVALID_INPUT', 'You already have a brand account');

  const [row] = await db
    .insert(brands)
    .values({ ownerUserId: userId, name: parsed.data.name, website: parsed.data.website })
    .returning();

  return Response.json({ brand: row }, { status: 201 });
}

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  const [brand] = await db.select().from(brands).where(eq(brands.ownerUserId, userId));
  return Response.json({ brand: brand ?? null });
}
