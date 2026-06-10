'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Badge, Button, Card, Input, Label, Select, Spinner, Textarea } from '@/components/ui';
import { UpgradeBanner } from '@/components/upgrade-banner';
import { LANGUAGES, LANGUAGE_META } from '@/types';
import { formatDate } from '@/lib/utils';

interface ScheduledPost {
  id: string;
  caption: string;
  language: string;
  platform: string;
  scheduledAt: string;
  status: string;
  errorMsg: string | null;
}

export default function SchedulePage() {
  return (
    <Suspense>
      <ScheduleInner />
    </Suspense>
  );
}

function ScheduleInner() {
  const params = useSearchParams();
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [plan, setPlan] = useState<string>('');
  const [igConnected, setIgConnected] = useState(false);
  const [caption, setCaption] = useState('');
  const [language, setLanguage] = useState('HINDI');
  const [when, setWhen] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [postsRes, usageRes] = await Promise.all([fetch('/api/schedule'), fetch('/api/usage')]);
    if (postsRes.ok) setPosts((await postsRes.json()).posts ?? []);
    if (usageRes.ok) {
      const u = await usageRes.json();
      setPlan(u.plan ?? 'FREE');
      setIgConnected(Boolean(u.ig_connected));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function schedulePost() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caption,
          language,
          platform: 'INSTAGRAM',
          scheduled_at: new Date(when).toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not schedule');
      } else {
        setCaption('');
        setWhen('');
        await refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  async function cancelPost(id: string) {
    await fetch(`/api/schedule/${id}`, { method: 'DELETE' });
    await refresh();
  }

  const scheduler = plan === 'STARTER' || plan === 'PRO' || plan === 'AGENCY';

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-2xl font-bold">Schedule posts</h1>
      <p className="mt-1 text-sm text-navy/60">
        Vaani publishes to Instagram on the minute — and emails you if anything fails.
      </p>

      {params.get('ig') === 'connected' && (
        <Card className="mt-4 border-green-200 bg-green-50 text-sm font-semibold text-green-800">
          Instagram connected ✓ — you can schedule posts now.
        </Card>
      )}
      {params.get('ig') === 'error' && (
        <Card className="mt-4 border-red-200 bg-red-50 text-sm font-semibold text-red-700">
          Instagram connection failed. Make sure your account is a Business/Creator account linked to a
          Facebook Page, then try again.
        </Card>
      )}

      {plan && !scheduler ? (
        <div className="mt-6">
          <UpgradeBanner feature="The scheduler" plan="STARTER" />
        </div>
      ) : (
        <>
          {plan && !igConnected && (
            <Card className="mt-6 flex flex-col items-start gap-3 border-saffron/40 bg-saffron-tint sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">Connect Instagram to start scheduling</p>
                <p className="text-sm text-navy/70">
                  Requires an Instagram Business/Creator account linked to a Facebook Page.
                </p>
              </div>
              <a
                href="/api/instagram/connect"
                className="rounded-lg bg-saffron px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#d4640f]"
              >
                Connect Instagram
              </a>
            </Card>
          )}

          <Card className="mt-6 space-y-4">
            <div>
              <Label>Caption</Label>
              <Textarea
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Paste a generated caption or write your own…"
                maxLength={2200}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Language</Label>
                <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_META[l].native} · {LANGUAGE_META[l].english}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Publish at (IST) — min 5 minutes from now, max 90 days</Label>
                <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
              </div>
            </div>
            {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
            <Button
              onClick={schedulePost}
              disabled={loading || !caption.trim() || !when || !igConnected}
              className="w-full"
            >
              {loading ? <Spinner /> : '📅 Schedule post'}
            </Button>
          </Card>

          <h2 className="font-display mt-8 text-lg font-bold">Upcoming &amp; past posts</h2>
          <div className="mt-3 space-y-3">
            {posts.length === 0 && (
              <Card className="text-center text-sm text-navy/60">No scheduled posts yet.</Card>
            )}
            {posts.map((p) => (
              <Card key={p.id} className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="line-clamp-2 whitespace-pre-wrap text-sm">{p.caption}</p>
                  <p className="mt-1 text-xs text-navy/50">
                    {formatDate(p.scheduledAt)} · {p.language}
                    {p.errorMsg ? ` · ${p.errorMsg}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge>{p.status}</Badge>
                  {p.status === 'PENDING' && (
                    <button
                      onClick={() => cancelPost(p.id)}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
