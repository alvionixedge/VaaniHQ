import crypto from 'crypto';
import { db } from '@/db';
import { subscriptions, users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { ALL_LANGUAGES } from '@/lib/plans';
import { sendPaymentFailedEmail, sendSubscriptionHaltedEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

interface RazorpayEvent {
  event: string;
  payload: {
    subscription?: {
      entity: {
        id: string;
        plan_id: string;
        customer_id: string;
        status: string;
        current_end?: number;
        notes?: { user_id?: string; plan?: string };
      };
    };
    payment?: { entity: { email?: string; notes?: { user_id?: string } } };
  };
}

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get('x-razorpay-signature') ?? '';
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET ?? '')
    .update(body)
    .digest('hex');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return new Response('Invalid signature', { status: 401 });
  }

  const event = JSON.parse(body) as RazorpayEvent;
  const sub = event.payload.subscription?.entity;
  const userId = sub?.notes?.user_id ?? event.payload.payment?.entity.notes?.user_id;

  switch (event.event) {
    case 'subscription.activated': {
      if (!sub || !userId) break;
      const plan = sub.notes?.plan ?? 'STARTER';
      const periodEnd = sub.current_end
        ? new Date(sub.current_end * 1000)
        : new Date(Date.now() + 30 * 24 * 3600 * 1000);
      await db
        .insert(subscriptions)
        .values({
          userId,
          razorpaySubId: sub.id,
          razorpayCustomerId: sub.customer_id ?? 'unknown',
          plan,
          status: 'ACTIVE',
          currentPeriodEnd: periodEnd,
        })
        .onConflictDoUpdate({
          target: subscriptions.userId,
          set: {
            razorpaySubId: sub.id,
            plan,
            status: 'ACTIVE',
            currentPeriodEnd: periodEnd,
            updatedAt: new Date(),
          },
        });
      // Paid plans unlock all 7 languages.
      await db
        .update(users)
        .set({ plan, languages: ALL_LANGUAGES, updatedAt: new Date() })
        .where(eq(users.id, userId));
      break;
    }
    case 'subscription.charged': {
      if (!sub) break;
      const periodEnd = sub.current_end
        ? new Date(sub.current_end * 1000)
        : new Date(Date.now() + 30 * 24 * 3600 * 1000);
      await db
        .update(subscriptions)
        .set({ currentPeriodEnd: periodEnd, status: 'ACTIVE', updatedAt: new Date() })
        .where(eq(subscriptions.razorpaySubId, sub.id));
      break;
    }
    case 'subscription.cancelled': {
      if (!sub) break;
      // Mark cancelled now; access continues to period end. Downgrade is
      // enforced lazily: the cron publisher and usage checks read users.plan,
      // which is reset when the period lapses (see cron/publish sweep).
      await db
        .update(subscriptions)
        .set({ status: 'CANCELLED', updatedAt: new Date() })
        .where(eq(subscriptions.razorpaySubId, sub.id));
      break;
    }
    case 'subscription.halted': {
      if (!sub) break;
      await db
        .update(subscriptions)
        .set({ status: 'PAST_DUE', updatedAt: new Date() })
        .where(eq(subscriptions.razorpaySubId, sub.id));
      if (userId) {
        const [u] = await db.select().from(users).where(eq(users.id, userId));
        if (u) await sendSubscriptionHaltedEmail(u.email);
      }
      break;
    }
    case 'payment.failed': {
      // Log + notify; never change the plan immediately.
      console.warn('[webhook] payment.failed', { userId });
      const email = event.payload.payment?.entity.email;
      if (email) await sendPaymentFailedEmail(email);
      break;
    }
    default:
      break;
  }

  return new Response('ok', { status: 200 });
}
