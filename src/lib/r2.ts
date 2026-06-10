import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

let _r2: S3Client | null = null;
export function getR2(): S3Client {
  if (!_r2) {
    _r2 = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID ?? 'unset'}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
      },
    });
  }
  return _r2;
}

export const R2_BUCKET = () => process.env.R2_BUCKET ?? 'vaanihq-media';

/** Pre-signed PUT URL for direct browser→R2 upload (never proxy media through functions). */
export async function presignUpload(key: string, contentType: string): Promise<string> {
  return getSignedUrl(
    getR2(),
    new PutObjectCommand({ Bucket: R2_BUCKET(), Key: key, ContentType: contentType }),
    { expiresIn: 300 }
  );
}

/** Pre-signed GET URL — used by the cron publisher to hand Instagram a fetchable media URL. */
export async function presignDownload(key: string): Promise<string> {
  return getSignedUrl(getR2(), new GetObjectCommand({ Bucket: R2_BUCKET(), Key: key }), {
    expiresIn: 3600,
  });
}
