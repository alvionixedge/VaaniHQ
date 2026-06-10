import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { LANGUAGES, NICHES } from '@/types';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const profileSchema = z.object({
  free_regional_language: z.enum(LANGUAGES).optional(), // FREE plan: Hindi + 1 regional
  region_code: z.string().max(16).optional(),
  niche: z.enum(NICHES).optional(),
});

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  return Response.json({
    email: user.email,
    name: user.name,
    plan: user.plan,
    languages: user.languages,
    region_code: user.regionCode,
    niche: user.niche,
    ig_connected: Boolean(user.igUserId),
  });
}

export async function PATCH(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');

  const parsed = profileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);
  const { free_regional_language, region_code, niche } = parsed.data;

  const update: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
  if (region_code !== undefined) update.regionCode = region_code;
  if (niche !== undefined) update.niche = niche;

  // FREE users choose exactly one regional language alongside Hindi.
  if (free_regional_language) {
    if (user.plan !== 'FREE') {
      return jsonError(422, 'INVALID_INPUT', 'Paid plans already include all 7 languages');
    }
    if (free_regional_language === 'HINDI') {
      return jsonError(422, 'INVALID_INPUT', 'Pick a regional language other than Hindi');
    }
    update.languages = ['HINDI', free_regional_language];
  }

  await db.update(users).set(update).where(eq(users.id, userId));
  const [updated] = await db.select().from(users).where(eq(users.id, userId));
  return Response.json({
    languages: updated.languages,
    region_code: updated.regionCode,
    niche: updated.niche,
  });
}
