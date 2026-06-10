import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { classifyMovement } from '@/lib/trends';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'Regional monitoring requires the PRO plan');
  }

  const url = new URL(req.url);
  const language = url.searchParams.get('language') ?? user.languages[0];
  const region = url.searchParams.get('region') ?? user.regionCode ?? undefined;

  const movement = await classifyMovement(language ?? undefined, region);
  return Response.json(movement);
}
