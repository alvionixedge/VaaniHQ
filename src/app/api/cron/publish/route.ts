import { db } from '@/db';
import { scheduledPosts, subscriptions, users } from '@/db/schema';
import { and, eq, lte, lt, sql } from 'drizzle-orm';
import { decrypt } from '@/lib/encryption';
import { publishToInstagram } from '@/lib/instagram';
import { presignDownload } from '@/lib/r2';
import { sendPostFailedEmail } from '@/lib/email';
import { PLAN_LANGUAGES } from '@/lib/plans';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_ATTEMPTS = 3;
const BATCH_SIZE = 10;

export async function GET(req: Request) {
  // Vercel Cron sends Authorization: Bearer ${CRON_SECRET} automatically.
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  // Lazy downgrade sweep: cancelled subscriptions past their period end.
  const lapsed = await db
    .select()
    .from(subscriptions)
    .where(
      and(eq(subscriptions.status, 'CANCELLED'), lt(subscriptions.currentPeriodEnd, new Date()))
    )
    .limit(20);
  for (const s of lapsed) {
    await db
      .update(users)
      .set({ plan: 'FREE', languages: PLAN_LANGUAGES.FREE, updatedAt: new Date() })
      .where(eq(users.id, s.userId));
    await db
      .update(subscriptions)
      .set({ status: 'EXPIRED', updatedAt: new Date() })
      .where(eq(subscriptions.id, s.id));
  }

  const due = await db
    .select()
    .from(scheduledPosts)
    .where(and(eq(scheduledPosts.status, 'PENDING'), lte(scheduledPosts.scheduledAt, new Date())))
    .limit(BATCH_SIZE);

  let published = 0;
  let failed = 0;

  for (const post of due) {
    // Optimistic claim — skip if another invocation already took it.
    const claimed = await db
      .update(scheduledPosts)
      .set({ status: 'IN_PROGRESS' })
      .where(and(eq(scheduledPosts.id, post.id), eq(scheduledPosts.status, 'PENDING')))
      .returning({ id: scheduledPosts.id });
    if (claimed.length === 0) continue;

    try {
      const [user] = await db.select().from(users).where(eq(users.id, post.userId));
      if (!user?.igAccessToken || !user.igUserId) {
        throw new Error('Instagram account not connected');
      }
      const token = decrypt(user.igAccessToken);
      const imageUrl = post.mediaKey ? await presignDownload(post.mediaKey) : undefined;
      const igMediaId = await publishToInstagram({
        igUserId: user.igUserId,
        accessToken: token,
        caption: post.caption,
        imageUrl,
      });
      await db
        .update(scheduledPosts)
        .set({ status: 'PUBLISHED', igMediaId, errorMsg: null })
        .where(eq(scheduledPosts.id, post.id));
      published += 1;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      const attempts = post.attempts + 1;
      if (attempts >= MAX_ATTEMPTS) {
        await db
          .update(scheduledPosts)
          .set({ status: 'FAILED', attempts, errorMsg: msg })
          .where(eq(scheduledPosts.id, post.id));
        const [u] = await db.select().from(users).where(eq(users.id, post.userId));
        if (u) await sendPostFailedEmail(u.email, post.caption, msg);
        failed += 1;
      } else {
        // Return to PENDING for the next minute's retry.
        await db
          .update(scheduledPosts)
          .set({ status: 'PENDING', attempts: sql`${scheduledPosts.attempts} + 1`, errorMsg: msg })
          .where(eq(scheduledPosts.id, post.id));
      }
    }
  }

  return Response.json({ checked: due.length, published, failed });
}
