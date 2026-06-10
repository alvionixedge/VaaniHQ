import { requireUserId } from '@/lib/auth';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Starts the Instagram (Meta) OAuth flow. Instagram content publishing uses
// a Facebook Login dialog with instagram_* scopes against the linked Page.
export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const appId = process.env.INSTAGRAM_APP_ID;
  if (!appId) return jsonError(500, 'INTERNAL', 'Instagram app not configured');

  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://vaanihq.in';
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: `${base}/api/instagram/callback`,
    scope:
      'instagram_basic,instagram_content_publish,instagram_manage_insights,pages_show_list,pages_read_engagement,business_management',
    response_type: 'code',
    state: userId,
  });

  return Response.redirect(`https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}`, 302);
}
