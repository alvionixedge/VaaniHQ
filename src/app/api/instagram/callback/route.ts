import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { encrypt } from '@/lib/encryption';
import { exchangeForLongLivedToken, findIgUserId } from '@/lib/instagram';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(req: Request) {
  const userId = await requireUserId();
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://vaanihq.in';
  if (!userId) return Response.redirect(`${base}/login`, 302);

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || state !== userId) {
    return Response.redirect(`${base}/dashboard/schedule?ig=error`, 302);
  }

  try {
    // 1) code → short-lived token
    const tokenRes = await fetch(
      `https://graph.facebook.com/v20.0/oauth/access_token?` +
        new URLSearchParams({
          client_id: process.env.INSTAGRAM_APP_ID ?? '',
          client_secret: process.env.INSTAGRAM_APP_SECRET ?? '',
          redirect_uri: `${base}/api/instagram/callback`,
          code,
        }).toString(),
      { cache: 'no-store' }
    );
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) throw new Error('No access token returned');

    // 2) short-lived → long-lived (60 days)
    const longLived = await exchangeForLongLivedToken(tokenJson.access_token);

    // 3) resolve the IG Business/Creator account id
    const igUserId = await findIgUserId(longLived.access_token);
    if (!igUserId) throw new Error('No Instagram Business account linked to your Facebook pages');

    // 4) encrypt + store
    await db
      .update(users)
      .set({
        igAccessToken: encrypt(longLived.access_token),
        igUserId,
        igTokenExpiry: new Date(Date.now() + (longLived.expires_in ?? 5184000) * 1000),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    return Response.redirect(`${base}/dashboard/schedule?ig=connected`, 302);
  } catch (e) {
    console.error('[instagram/callback]', e instanceof Error ? e.message : e);
    return Response.redirect(`${base}/dashboard/schedule?ig=error`, 302);
  }
}
