'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Spinner } from '@/components/ui';
import { UpgradeBanner } from '@/components/upgrade-banner';

interface Overview {
  headline: {
    totalReach: number;
    avgEngagementBps: number;
    postsAnalyzed: number;
    bestHourIst: number | null;
    bestLanguage: string | null;
  };
  series: Array<{ day: string; reach: number; engRate: number }>;
  latestInsight: { summary: string; suggestions: string[]; generatedAt: string } | null;
}

export default function IntelligencePage() {
  const [data, setData] = useState<Overview | null>(null);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch('/api/intel/overview');
    if (res.status === 403) setLocked(true);
    else if (res.ok) setData(await res.json());
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function run(step: 'sync' | 'run') {
    setWorking(step);
    setNotice(null);
    const res = await fetch(`/api/analyzer/${step}`, { method: 'POST' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(body.error ?? 'Something went wrong');
    } else {
      setNotice(step === 'sync' ? `Synced ${body.synced} posts ✓` : 'Analysis updated ✓');
      await refresh();
    }
    setWorking(null);
  }

  if (loading) {
    return (
      <div className="flex justify-center pt-20">
        <Spinner className="border-navy/30 border-t-navy" />
      </div>
    );
  }

  if (locked) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-2xl font-bold">Creator Intelligence</h1>
        <div className="mt-6">
          <UpgradeBanner feature="Creator Intelligence" plan="PRO" />
        </div>
      </div>
    );
  }

  const h = data?.headline;
  const maxReach = Math.max(...(data?.series ?? []).map((s) => s.reach), 1);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Creator Intelligence</h1>
          <p className="mt-1 text-sm text-navy/60">Your growth, decoded — language-aware.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => run('sync')} disabled={working !== null}>
            {working === 'sync' ? <Spinner /> : '↻ Sync Instagram'}
          </Button>
          <Button onClick={() => run('run')} disabled={working !== null}>
            {working === 'run' ? <Spinner /> : '🔍 Analyze'}
          </Button>
          <a
            href="/api/intel/report"
            className="rounded-lg border border-navy/20 px-4 py-2.5 text-sm font-semibold text-navy hover:bg-navy-tint"
          >
            ⬇ CSV
          </a>
        </div>
      </div>

      {notice && (
        <Card className="mt-4 text-sm font-semibold text-navy">{notice}</Card>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <Card>
          <p className="text-xs font-semibold uppercase text-navy/50">Total reach</p>
          <p className="mt-1 text-2xl font-bold">{(h?.totalReach ?? 0).toLocaleString('en-IN')}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-navy/50">Avg engagement</p>
          <p className="mt-1 text-2xl font-bold">{((h?.avgEngagementBps ?? 0) / 100).toFixed(1)}%</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-navy/50">Best time (IST)</p>
          <p className="mt-1 text-2xl font-bold">
            {h?.bestHourIst != null ? `${h.bestHourIst}:00` : '—'}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-navy/50">Best language</p>
          <p className="mt-1 text-2xl font-bold">{h?.bestLanguage ?? '—'}</p>
        </Card>
      </div>

      {(data?.series?.length ?? 0) > 0 && (
        <Card className="mt-6">
          <p className="text-sm font-bold">Reach — last {data!.series.length} days</p>
          <div className="mt-3 flex h-32 items-end gap-1">
            {data!.series.map((s) => (
              <div
                key={s.day}
                title={`${new Date(s.day).toLocaleDateString('en-IN')}: ${s.reach.toLocaleString('en-IN')}`}
                className="flex-1 rounded-t bg-saffron/80 transition-colors hover:bg-saffron"
                style={{ height: `${Math.max((s.reach / maxReach) * 100, 2)}%` }}
              />
            ))}
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <p className="text-sm font-bold">What&apos;s working for you</p>
        {data?.latestInsight ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-navy/80">{data.latestInsight.summary}</p>
            <ul className="mt-3 space-y-2">
              {data.latestInsight.suggestions.map((s, i) => (
                <li key={i} className="flex gap-2 text-sm text-navy/80">
                  <span className="font-bold text-saffron">{i + 1}.</span> {s}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-sm text-navy/60">
            No analysis yet. Connect Instagram, hit <strong>Sync</strong>, then <strong>Analyze</strong> —
            Vaani will explain what your top posts have in common.
          </p>
        )}
      </Card>
    </div>
  );
}
