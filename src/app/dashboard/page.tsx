import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/db';
import { generations, users } from '@/db/schema';
import { desc, eq } from 'drizzle-orm';
import { PLAN_LIMITS } from '@/lib/plans';
import { LANGUAGE_META, type Language } from '@/types';
import { Card } from '@/components/ui';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function DashboardOverview() {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');
  const userId = session.user.id;

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) redirect('/login');

  const recent = await db
    .select()
    .from(generations)
    .where(eq(generations.userId, userId))
    .orderBy(desc(generations.createdAt))
    .limit(20);

  const limit = PLAN_LIMITS[user.plan as keyof typeof PLAN_LIMITS] ?? 30;
  const finite = Number.isFinite(limit);
  const pct = finite ? Math.min(100, Math.round((user.usageCount / limit) * 100)) : 0;

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="font-display text-2xl font-bold">
        Namaste, {user.name?.split(' ')[0] ?? 'creator'} 👋
      </h1>
      <p className="mt-1 text-sm text-navy/60">Here&apos;s how your month is going.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">Generations</p>
          <p className="mt-1 text-3xl font-bold">
            {user.usageCount}
            <span className="text-base font-medium text-navy/50">{finite ? ` / ${limit}` : ' / ∞'}</span>
          </p>
          {finite && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-navy-tint">
              <div
                className={`h-full rounded-full ${pct >= 90 ? 'bg-red-500' : 'bg-saffron'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
          <p className="mt-2 text-xs text-navy/50">Resets {formatDate(user.usageResetAt)}</p>
          {finite && pct >= 90 && (
            <Link href="/dashboard/billing" className="mt-2 inline-block text-xs font-semibold text-saffron">
              Running low — upgrade →
            </Link>
          )}
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">Your languages</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {user.languages.map((l) => (
              <span key={l} className="rounded-full bg-navy-tint px-2.5 py-1 text-xs font-semibold">
                {LANGUAGE_META[l as Language]?.native ?? l}
              </span>
            ))}
          </div>
          {user.plan === 'FREE' && (
            <Link href="/dashboard/billing" className="mt-3 inline-block text-xs font-semibold text-saffron">
              Unlock all 7 languages →
            </Link>
          )}
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">Instagram</p>
          <p className="mt-1 text-lg font-bold">{user.igUserId ? 'Connected ✓' : 'Not connected'}</p>
          <Link
            href="/dashboard/schedule"
            className="mt-2 inline-block text-xs font-semibold text-saffron"
          >
            {user.igUserId ? 'Schedule a post →' : 'Connect to schedule posts →'}
          </Link>
        </Card>
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">Recent generations</h2>
        <Link href="/dashboard/generate" className="text-sm font-semibold text-saffron">
          + New caption
        </Link>
      </div>
      <div className="mt-3 space-y-3">
        {recent.length === 0 && (
          <Card className="text-center text-sm text-navy/60">
            Nothing yet — generate your first caption in{' '}
            <Link href="/dashboard/generate" className="font-semibold text-saffron">
              Generate
            </Link>
            .
          </Card>
        )}
        {recent.map((g) => (
          <Card key={g.id} className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="line-clamp-2 whitespace-pre-wrap text-sm">{g.outputText}</p>
              <p className="mt-1 text-xs text-navy/50">
                {g.topic === 'TRANSLATION' ? 'Translation' : g.topic} · {formatDate(g.createdAt)}
              </p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <span className="rounded-full bg-navy-tint px-2 py-0.5 text-[11px] font-semibold">
                {LANGUAGE_META[g.language as Language]?.english ?? g.language}
              </span>
              <span className="rounded-full bg-saffron-tint px-2 py-0.5 text-[11px] font-semibold text-saffron">
                {g.tone}
              </span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
