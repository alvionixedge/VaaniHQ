import { enqueue } from '@/lib/qstash';
import { TREND_SOURCES } from '@/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Every 3h: enqueue one ingestion job per source (Section 20.4).
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const enqueued: string[] = [];
  for (const source of TREND_SOURCES) {
    try {
      await enqueue(`/api/workers/ingest/${source.toLowerCase()}`, { source });
      enqueued.push(source);
    } catch (e) {
      console.error(`[ingest-trends] enqueue failed for ${source}`, e instanceof Error ? e.message : e);
    }
  }
  return Response.json({ enqueued });
}
