import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { topTrends } from '@/lib/trends';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'Trends require the PRO plan');
  }

  const url = new URL(req.url);
  const language = url.searchParams.get('language') ?? user.languages[0];
  const niche = url.searchParams.get('niche') ?? undefined;
  const limit = Math.min(Number(url.searchParams.get('limit') ?? 20), 50);

  const rows = await topTrends({ language, niche, limit });
  return Response.json({
    trends: rows.map((t) => ({
      id: t.id,
      kind: t.kind,
      label: t.label,
      score: t.score,
      velocity: t.velocity,
      source: t.source,
      capturedAt: t.capturedAt,
    })),
  });
}
