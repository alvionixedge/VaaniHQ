import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { topTrends, type TrendRow } from '@/lib/trends';
import { planAllows } from '@/lib/plans';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function reason(t: TrendRow, language: string): string {
  const parts: string[] = [];
  if (t.velocity > 0) parts.push(`rising fast (+${t.velocity})`);
  if (t.language === language) parts.push(`trending in ${language.toLowerCase()} content`);
  if (t.niche) parts.push(`matches your ${t.niche.toLowerCase()} niche`);
  if (t.source === 'INTERNAL') parts.push('popular with Vaani HQ creators like you');
  return parts.length ? parts.join(' · ') : 'high overall reach right now';
}

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return jsonError(401, 'UNAUTHORIZED');
  if (!planAllows(user.plan, 'intelligence')) {
    return jsonError(403, 'PLAN_REQUIRED', 'The trend feed requires the PRO plan');
  }

  // Personalized: blend trends across every language the creator has unlocked,
  // weighted toward their niche, then rank by score.
  const perLanguage = await Promise.all(
    user.languages.map((lang) => topTrends({ language: lang, niche: user.niche ?? undefined, limit: 10 }))
  );
  const general = await topTrends({ limit: 10 });
  const seen = new Set<string>();
  const merged = [...perLanguage.flat(), ...general]
    .filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);

  return Response.json({
    feed: merged.map((t) => ({
      id: t.id,
      kind: t.kind,
      label: t.label,
      language: t.language,
      score: t.score,
      velocity: t.velocity,
      source: t.source,
      why: reason(t, user.languages[0] ?? 'HINDI'),
    })),
  });
}
