'use client';

import { useEffect, useState } from 'react';
import { Card, Spinner } from '@/components/ui';
import { UpgradeBanner } from '@/components/upgrade-banner';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface FeedItem {
  id: string;
  kind: string;
  label: string;
  language: string | null;
  score: number;
  velocity: number;
  source: string;
  why: string;
}

interface Movement {
  rising: Array<{ id: string; label: string; score: number }>;
  peaking: Array<{ id: string; label: string; score: number }>;
  fading: Array<{ id: string; label: string; score: number }>;
  asOf: string;
}

export default function TrendsPage() {
  const [feed, setFeed] = useState<FeedItem[] | null>(null);
  const [movement, setMovement] = useState<Movement | null>(null);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [feedRes, regRes] = await Promise.all([
        fetch('/api/trends/feed'),
        fetch('/api/trends/regional'),
      ]);
      if (feedRes.status === 403) {
        setLocked(true);
      } else if (feedRes.ok) {
        setFeed((await feedRes.json()).feed ?? []);
      }
      if (regRes.ok) setMovement(await regRes.json());
      setLoading(false);
    })();
  }, []);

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
        <h1 className="font-display text-2xl font-bold">Trends</h1>
        <div className="mt-6">
          <UpgradeBanner feature="The trend engine" plan="PRO" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-2xl font-bold">Your trend feed</h1>
      <p className="mt-1 text-sm text-navy/60">
        What&apos;s working right now — filtered to your languages and niche, refreshed every 3 hours.
      </p>

      {movement && (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {(
            [
              ['Rising', movement.rising, TrendingUp, 'text-green-600'],
              ['Peaking', movement.peaking, Minus, 'text-amber-600'],
              ['Fading', movement.fading, TrendingDown, 'text-red-500'],
            ] as const
          ).map(([title, items, Icon, color]) => (
            <Card key={title}>
              <p className={`flex items-center gap-1.5 text-sm font-bold ${color}`}>
                <Icon className="h-4 w-4" /> {title}
              </p>
              <ul className="mt-2 space-y-1 text-sm text-navy/80">
                {items.slice(0, 5).map((t) => (
                  <li key={t.id} className="truncate">
                    {t.label}
                  </li>
                ))}
                {items.length === 0 && <li className="text-navy/40">Nothing yet</li>}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-8 space-y-3">
        {(feed ?? []).map((t) => (
          <Card key={t.id} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">{t.label}</p>
              <p className="mt-0.5 text-xs text-navy/55">{t.why}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="rounded-full bg-navy-tint px-2 py-0.5 text-[11px] font-bold">
                {t.kind} · {t.source}
              </span>
              <span className="text-xs font-bold text-saffron">score {t.score}</span>
            </div>
          </Card>
        ))}
        {feed !== null && feed.length === 0 && (
          <Card className="text-center text-sm text-navy/60">
            The trend store is still warming up — ingestion runs every 3 hours. Check back soon.
          </Card>
        )}
      </div>
    </div>
  );
}
