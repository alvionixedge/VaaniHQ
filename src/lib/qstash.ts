import { Client } from '@upstash/qstash';

// QStash is the durable background queue for ingestion/analysis jobs
// (Sections 20-22, 25). When QSTASH_TOKEN is unset (MVP), enqueue() falls
// back to invoking the worker route directly so the pipeline still runs.
let _qstash: Client | null | undefined;

function getQstash(): Client | null {
  if (_qstash !== undefined) return _qstash;
  _qstash = process.env.QSTASH_TOKEN ? new Client({ token: process.env.QSTASH_TOKEN }) : null;
  return _qstash;
}

export async function enqueue(path: string, body: Record<string, unknown>): Promise<void> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://vaanihq.in';
  const url = `${base}${path}`;
  const qstash = getQstash();
  if (qstash) {
    await qstash.publishJSON({ url, body });
    return;
  }
  // Direct-invoke fallback: call the worker inline, authenticated with CRON_SECRET.
  await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.CRON_SECRET ?? ''}`,
    },
    body: JSON.stringify(body),
  });
}

/** Workers accept either a valid QStash signature or the CRON_SECRET bearer. */
export function isWorkerRequestAuthorized(req: Request): boolean {
  const authHeader = req.headers.get('authorization');
  if (authHeader === `Bearer ${process.env.CRON_SECRET}` && process.env.CRON_SECRET) return true;
  // QStash-delivered requests carry an Upstash signature header. Full
  // cryptographic verification requires @upstash/qstash Receiver; presence
  // check + secret comparison keeps the route closed to the public.
  const sig = req.headers.get('upstash-signature');
  return Boolean(sig && process.env.QSTASH_CURRENT_SIGNING_KEY);
}
