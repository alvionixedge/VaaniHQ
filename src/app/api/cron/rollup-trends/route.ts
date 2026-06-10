import { db } from '@/db';
import { trendSnapshots } from '@/db/schema';
import { topTrends } from '@/lib/trends';
import { LANGUAGES } from '@/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Daily 00:30 UTC: snapshot top-N trends per language (and overall) so
// Regional Trend Monitoring can compute rising/peaking/fading day-over-day.
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  let written = 0;

  for (const language of [...LANGUAGES, null]) {
    const top = await topTrends({ language: language ?? undefined, limit: 50 });
    if (top.length === 0) continue;
    await db.insert(trendSnapshots).values({
      day,
      language,
      region: null,
      topJson: JSON.stringify(
        top.map((t) => ({ label: t.label, kind: t.kind, score: t.score, source: t.source }))
      ),
    });
    written += 1;
  }

  return Response.json({ day: day.toISOString(), snapshots: written });
}
