import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { getRazorpay } from '@/lib/razorpay';
import { razorpayPlanId } from '@/lib/plans';
import { subscribeSchema } from '@/lib/validation';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');

  const parsed = subscribeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);
  const plan = parsed.data.plan;

  try {
    const sub = await getRazorpay().subscriptions.create({
      plan_id: razorpayPlanId(plan),
      total_count: 12, // 12 monthly cycles, auto-renews
      customer_notify: 1,
      notes: { user_id: userId, plan },
    });
    return Response.json({
      subscription_id: sub.id,
      razorpay_key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? process.env.RAZORPAY_KEY_ID,
      plan,
    });
  } catch (e) {
    console.error('[subscribe] razorpay error', e instanceof Error ? e.message : e);
    return jsonError(500, 'INTERNAL', 'Could not create subscription — try again');
  }
}
