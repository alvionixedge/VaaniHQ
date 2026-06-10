import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { postMetrics, users } from '@/db/schema';
import { desc, eq } from 'drizzle-orm';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// CSV export of analyzed posts — useful when pitching brands (Section 23.1).
export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'Report export requires the PRO plan');
  }

  const rows = await db
    .select()
    .from(postMetrics)
    .where(eq(postMetrics.userId, userId))
    .orderBy(desc(postMetrics.postedAt))
    .limit(200);

  const header = 'platform,external_id,format,language,posted_at,reach,likes,comments,saves,shares,eng_rate_bps';
  const csv = [
    header,
    ...rows.map((r) =>
      [
        r.platform,
        r.externalId,
        r.format ?? '',
        r.language ?? '',
        r.postedAt?.toISOString() ?? '',
        r.reach,
        r.likes,
        r.comments,
        r.saves,
        r.shares,
        r.engRate,
      ].join(',')
    ),
  ].join('\n');

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="vaanihq-creator-report.csv"',
    },
  });
}
