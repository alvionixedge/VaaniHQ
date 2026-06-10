import { db } from '@/db';
import { generations } from '@/db/schema';
import { gte, sql } from 'drizzle-orm';
import { isWorkerRequestAuthorized } from '@/lib/qstash';
import { upsertTrend } from '@/lib/trends';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Ingestion workers (Section 20.4). Each source fetches, normalizes, and
// upserts into `trends`. Sources without configured credentials skip
// gracefully — COMPLIANCE: only official APIs, within their ToS/quotas.

const YT_LANG_HINTS: Array<{ language: string; match: RegExp }> = [
  { language: 'HINDI', match: /[ऀ-ॿ]/ },
  { language: 'BENGALI', match: /[ঀ-৿]/ },
  { language: 'TAMIL', match: /[஀-௿]/ },
  { language: 'TELUGU', match: /[ఀ-౿]/ },
  { language: 'KANNADA', match: /[ಀ-೿]/ },
  { language: 'MALAYALAM', match: /[ഀ-ൿ]/ },
];

function detectLanguage(text: string): string | null {
  for (const { language, match } of YT_LANG_HINTS) {
    if (match.test(text)) return language;
  }
  return null;
}

async function ingestYouTube(): Promise<number> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    console.warn('[ingest:youtube] YOUTUBE_API_KEY unset — skipping');
    return 0;
  }
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/videos?' +
      new URLSearchParams({
        part: 'snippet,statistics',
        chart: 'mostPopular',
        regionCode: 'IN',
        maxResults: '50',
        key,
      }).toString(),
    { cache: 'no-store' }
  );
  if (!res.ok) throw new Error(`YouTube API ${res.status}`);
  const json = (await res.json()) as {
    items: Array<{
      snippet: { title: string; tags?: string[] };
      statistics: { viewCount?: string };
    }>;
  };
  let count = 0;
  for (const item of json.items ?? []) {
    const views = Number(item.statistics?.viewCount ?? 0);
    const language = detectLanguage(item.snippet.title);
    await upsertTrend({
      source: 'YOUTUBE',
      kind: 'TOPIC',
      label: item.snippet.title.slice(0, 120),
      language,
      region: 'IN',
      volume: Math.round(views / 1000), // store in thousands to fit int
    });
    count += 1;
  }
  return count;
}

// First-party signal — the moat (Section 20.2): aggregate anonymized
// topic/hashtag usage across Vaani HQ generations from the last 7 days.
async function ingestInternal(): Promise<number> {
  const recent = await db
    .select({
      topic: generations.topic,
      language: generations.language,
      uses: sql<number>`count(*)::int`,
    })
    .from(generations)
    .where(gte(generations.createdAt, sql`now() - interval '7 days'`))
    .groupBy(generations.topic, generations.language)
    .orderBy(sql`count(*) desc`)
    .limit(100);

  let count = 0;
  for (const row of recent) {
    if (row.topic === 'TRANSLATION' || row.topic.length < 3) continue;
    await upsertTrend({
      source: 'INTERNAL',
      kind: 'TOPIC',
      label: row.topic.slice(0, 120),
      language: row.language,
      region: 'IN',
      volume: row.uses,
    });
    count += 1;
  }
  return count;
}

export async function POST(req: Request, { params }: { params: { source: string } }) {
  if (!isWorkerRequestAuthorized(req)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const source = params.source.toUpperCase();
  try {
    let ingested = 0;
    switch (source) {
      case 'YOUTUBE':
        ingested = await ingestYouTube();
        break;
      case 'INTERNAL':
        ingested = await ingestInternal();
        break;
      case 'INSTAGRAM':
        // Hashtag insights require a connected IG business token per request;
        // ingestion via app-level token is limited. Enabled in Wave 1 once
        // Meta app review grants the required scopes. Skipping is safe.
        console.warn('[ingest:instagram] deferred to Wave 1 (Meta review scopes) — skipping');
        break;
      case 'GOOGLE':
        // No official Google Trends API — spec marks this best-effort via a
        // maintained library/paid proxy. Deferred; skipping is safe.
        console.warn('[ingest:google] no official API — skipping');
        break;
      default:
        return Response.json({ error: 'Unknown source' }, { status: 422 });
    }
    return Response.json({ source, ingested });
  } catch (e) {
    console.error(`[ingest:${source}]`, e instanceof Error ? e.message : e);
    return Response.json({ source, error: 'ingest failed' }, { status: 500 });
  }
}
