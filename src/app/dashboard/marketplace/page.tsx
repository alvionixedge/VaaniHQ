'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, Input, Label, Spinner, Textarea } from '@/components/ui';
import { formatDate } from '@/lib/utils';

interface Campaign {
  id: string;
  title: string;
  brief: string;
  languages: string[];
  niche: string | null;
  budgetMin: number;
  budgetMax: number;
  status: string;
  createdAt: string;
  brandName: string;
  brandVerified: string;
}

const inr = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`;

export default function MarketplacePage() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [applying, setApplying] = useState<Campaign | null>(null);
  const [pitch, setPitch] = useState('');
  const [quote, setQuote] = useState('');
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/campaigns');
    if (res.ok) setCampaigns((await res.json()).campaigns ?? []);
    else setCampaigns([]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function apply() {
    if (!applying) return;
    setWorking(true);
    const res = await fetch(`/api/campaigns/${applying.id}/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pitch, quote_inr: Math.round(Number(quote) * 100) }),
    });
    const body = await res.json().catch(() => ({}));
    setNotice(res.ok ? 'Application sent ✓ — the brand will review your verified analytics.' : body.error ?? 'Could not apply');
    setWorking(false);
    if (res.ok) {
      setApplying(null);
      setPitch('');
      setQuote('');
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-2xl font-bold">Brand deals</h1>
      <p className="mt-1 text-sm text-navy/60">
        Campaigns matched to your languages. Brands see your verified Vaani analytics — no fake metrics.
      </p>

      {notice && <Card className="mt-4 text-sm font-semibold">{notice}</Card>}

      {campaigns === null ? (
        <div className="flex justify-center pt-16">
          <Spinner className="border-navy/30 border-t-navy" />
        </div>
      ) : campaigns.length === 0 ? (
        <Card className="mt-6 text-center text-sm text-navy/60">
          No open campaigns right now. The marketplace opens fully in Wave 2 — brands are being onboarded.
          Keep your Intelligence dashboard synced so your profile is ready.
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {campaigns.map((c) => (
            <Card key={c.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold">{c.title}</p>
                  <p className="text-xs text-navy/50">
                    {c.brandName} {c.brandVerified === 'VERIFIED' && '✓'} · {formatDate(c.createdAt)}
                  </p>
                </div>
                <Badge>{c.status}</Badge>
              </div>
              <p className="mt-2 line-clamp-3 text-sm text-navy/80">{c.brief}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {c.languages.map((l) => (
                    <span key={l} className="rounded-full bg-navy-tint px-2 py-0.5 text-[11px] font-semibold">
                      {l}
                    </span>
                  ))}
                  {c.niche && (
                    <span className="rounded-full bg-saffron-tint px-2 py-0.5 text-[11px] font-semibold text-saffron">
                      {c.niche}
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold">
                  {inr(c.budgetMin)} – {inr(c.budgetMax)}
                </p>
              </div>
              <Button className="mt-3" onClick={() => setApplying(c)}>
                Apply with your analytics
              </Button>
            </Card>
          ))}
        </div>
      )}

      {applying && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4">
          <Card className="w-full max-w-lg">
            <p className="font-display text-lg font-bold">Apply — {applying.title}</p>
            <div className="mt-4 space-y-3">
              <div>
                <Label>Your pitch</Label>
                <Textarea
                  rows={3}
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                  placeholder="Why you're the right creator for this campaign…"
                />
              </div>
              <div>
                <Label>Your quote (₹)</Label>
                <Input
                  type="number"
                  min={1}
                  value={quote}
                  onChange={(e) => setQuote(e.target.value)}
                  placeholder="15000"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setApplying(null)}>
                Cancel
              </Button>
              <Button onClick={apply} disabled={working || !quote}>
                {working ? <Spinner /> : 'Submit application'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
