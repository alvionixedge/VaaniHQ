import crypto from 'crypto';
import { requireUserId } from '@/lib/auth';
import { presignUpload } from '@/lib/r2';
import { uploadUrlSchema } from '@/lib/validation';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
};

export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const url = new URL(req.url);
  const parsed = uploadUrlSchema.safeParse({
    content_type: url.searchParams.get('content_type') ?? 'image/jpeg',
  });
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);

  const key = `media/${userId}/${crypto.randomUUID()}.${EXT[parsed.data.content_type]}`;
  const uploadUrl = await presignUpload(key, parsed.data.content_type);

  return Response.json({ upload_url: uploadUrl, media_key: key, expires_in: 300 });
}
