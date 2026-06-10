import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { postMetrics, users, creatorMetricsDaily } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { decrypt } from '@/lib/encryption';
import { fetchRecentMediaWithMetrics } from '@/lib/instagram';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Pulls the creator's recent posts + insight metrics into post_metrics
// (Section 21.4) and appends today's creator_metrics_daily row.
export async function POST() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'The analyzer requires the PRO plan');
  }
  if (!user.igAccessToken || !user.igUserId) {
    return jsonError(422, 'IG_NOT_CONNECTED', 'Connect your Instagram account first');
  }

  try {
    const token = decrypt(user.igAccessToken);
    const media = await fetchRecentMediaWithMetrics(user.igUserId, token);

    let synced = 0;
    let totalReach = 0;
    let totalEng = 0;

    for (const m of media) {
      const likes = m.like_count ?? 0;
      const comments = m.comments_count ?? 0;
      const engagement = likes + comments + m.saves + m.shares;
      const engRate = m.reach > 0 ? Math.round((engagement / m.reach) * 10000) : 0;
      totalReach += m.reach;
      totalEng += engRate;

      const features = {
        length: m.caption?.length ?? 0,
        hashtags: (m.caption?.match(/#[^\s#]+/g) ?? []).slice(0, 10),
        hour: new Date(m.timestamp).getHours(),
        hasEmoji: /\p{Emoji}/u.test(m.caption ?? ''),
      };

      const [existing] = await db
        .select({ id: postMetrics.id })
        .from(postMetrics)
        .where(and(eq(postMetrics.platform, 'INSTAGRAM'), eq(postMetrics.externalId, m.id)));

      const values = {
        userId,
        platform: 'INSTAGRAM',
        externalId: m.id,
        format: m.media_type === 'VIDEO' ? 'REEL' : m.media_type === 'CAROUSEL_ALBUM' ? 'CAROUSEL' : 'IMAGE',
        postedAt: new Date(m.timestamp),
        reach: m.reach,
        likes,
        comments,
        saves: m.saves,
        shares: m.shares,
        engRate,
        featuresJson: JSON.stringify(features),
        fetchedAt: new Date(),
      };

      if (existing) {
        await db.update(postMetrics).set(values).where(eq(postMetrics.id, existing.id));
      } else {
        await db.insert(postMetrics).values(values);
      }
      synced += 1;
    }

    // Daily growth series point for the intelligence dashboard (Section 23).
    if (synced > 0) {
      const day = new Date();
      day.setUTCHours(0, 0, 0, 0);
      const [todayRow] = await db
        .select({ id: creatorMetricsDaily.id })
        .from(creatorMetricsDaily)
        .where(and(eq(creatorMetricsDaily.userId, userId), eq(creatorMetricsDaily.day, day)));
      const daily = {
        reach: totalReach,
        engRate: Math.round(totalEng / synced),
      };
      if (todayRow) {
        await db.update(creatorMetricsDaily).set(daily).where(eq(creatorMetricsDaily.id, todayRow.id));
      } else {
        await db.insert(creatorMetricsDaily).values({ userId, day, followers: 0, ...daily });
      }
    }

    return Response.json({ synced });
  } catch (e) {
    console.error('[analyzer/sync]', e instanceof Error ? e.message : e);
    return jsonError(500, 'INTERNAL', 'Could not sync Instagram metrics');
  }
}
