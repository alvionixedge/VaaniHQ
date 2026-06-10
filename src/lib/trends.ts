import { db } from '@/db';
import { trends, trendSnapshots } from '@/db/schema';
import { and, desc, eq, gte, isNull, sql } from 'drizzle-orm';

export interface TrendRow {
  id: string;
  source: string;
  kind: string;
  label: string;
  language: string | null;
  region: string | null;
  niche: string | null;
  volume: number;
  velocity: number;
  score: number;
  capturedAt: Date;
}

/** score = volume-weighted velocity; simple, monotonic, cheap to recompute. */
export function computeScore(volume: number, velocity: number): number {
  return Math.round(velocity * 2 + Math.log10(Math.max(volume, 1)) * 100);
}

export async function upsertTrend(t: {
  source: string;
  kind: string;
  label: string;
  language?: string | null;
  region?: string | null;
  niche?: string | null;
  volume: number;
}) {
  const [existing] = await db
    .select()
    .from(trends)
    .where(
      and(
        eq(trends.source, t.source),
        eq(trends.kind, t.kind),
        eq(trends.label, t.label),
        t.language ? eq(trends.language, t.language) : isNull(trends.language),
        t.region ? eq(trends.region, t.region) : isNull(trends.region)
      )
    )
    .limit(1);

  if (existing) {
    const velocity = t.volume - existing.volume;
    await db
      .update(trends)
      .set({
        volume: t.volume,
        velocity,
        score: computeScore(t.volume, velocity),
        niche: t.niche ?? existing.niche,
        capturedAt: new Date(),
      })
      .where(eq(trends.id, existing.id));
  } else {
    await db.insert(trends).values({
      source: t.source,
      kind: t.kind,
      label: t.label,
      language: t.language ?? null,
      region: t.region ?? null,
      niche: t.niche ?? null,
      volume: t.volume,
      velocity: t.volume, // first sighting: velocity = volume
      score: computeScore(t.volume, t.volume),
    });
  }
}

export async function topTrends(opts: {
  language?: string;
  region?: string;
  niche?: string;
  limit?: number;
}): Promise<TrendRow[]> {
  const conds = [gte(trends.capturedAt, sql`now() - interval '7 days'`)];
  if (opts.language) conds.push(eq(trends.language, opts.language));
  if (opts.region) conds.push(eq(trends.region, opts.region));
  if (opts.niche) conds.push(eq(trends.niche, opts.niche));
  return db
    .select()
    .from(trends)
    .where(and(...conds))
    .orderBy(desc(trends.score))
    .limit(opts.limit ?? 20);
}

/**
 * Classifies current trends vs the prior snapshot for the same
 * language/region: rising (score up), peaking (stable high), fading (down).
 */
export async function classifyMovement(language?: string, region?: string) {
  const current = await topTrends({ language, region, limit: 50 });
  const [snapshot] = await db
    .select()
    .from(trendSnapshots)
    .where(
      and(
        language ? eq(trendSnapshots.language, language) : isNull(trendSnapshots.language),
        region ? eq(trendSnapshots.region, region) : isNull(trendSnapshots.region)
      )
    )
    .orderBy(desc(trendSnapshots.day))
    .limit(1);

  const prior = new Map<string, number>();
  if (snapshot) {
    try {
      for (const t of JSON.parse(snapshot.topJson) as Array<{ label: string; score: number }>) {
        prior.set(t.label, t.score);
      }
    } catch {
      // malformed snapshot — treat all as new
    }
  }

  const rising: TrendRow[] = [];
  const peaking: TrendRow[] = [];
  const fading: TrendRow[] = [];
  for (const t of current) {
    const before = prior.get(t.label);
    if (before === undefined || t.score > before * 1.15) rising.push(t);
    else if (t.score < before * 0.85) fading.push(t);
    else peaking.push(t);
  }
  return { rising, peaking, fading, asOf: new Date().toISOString() };
}
