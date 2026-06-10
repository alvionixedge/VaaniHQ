'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button, Card, Input, Label, Select, Spinner } from '@/components/ui';
import { CopyButton } from '@/components/copy-button';
import { LANGUAGES, LANGUAGE_META, PLATFORMS, TONES } from '@/types';

interface GenerateResponse {
  caption?: string;
  usage_this_month?: number;
  usage_limit?: number | null;
  error?: string;
  code?: string;
}

export default function GeneratePage() {
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState('HINDI');
  const [tone, setTone] = useState('CONVERSATIONAL');
  const [platform, setPlatform] = useState('INSTAGRAM');
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [usage, setUsage] = useState<string | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  useEffect(() => {
    fetch('/api/usage')
      .then((r) => r.json())
      .then((d) => setUnlocked(d.languages_unlocked ?? []))
      .catch(() => setUnlocked([]));
  }, []);

  async function generate() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, language, tone, platform }),
      });
      const data = (await res.json()) as GenerateResponse;
      if (!res.ok) {
        setError({ code: data.code ?? 'AI_ERROR', message: data.error ?? 'Something went wrong' });
      } else {
        setResult(data.caption ?? '');
        if (data.usage_limit != null) {
          setUsage(`${data.usage_this_month} / ${data.usage_limit} this month`);
        }
      }
    } catch {
      setError({ code: 'NETWORK', message: 'Network error — try again' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl font-bold">Generate a caption</h1>
      <p className="mt-1 text-sm text-navy/60">
        Tell Vaani the topic — get a caption that sounds local, not translated.
      </p>

      <Card className="mt-6 space-y-4">
        <div>
          <Label>Topic</Label>
          <Input
            placeholder="e.g. दिल्ली की सर्दी, Bengaluru traffic, onam sadya recipe…"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={500}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <Label>Language</Label>
            <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l} disabled={unlocked.length > 0 && !unlocked.includes(l)}>
                  {LANGUAGE_META[l].native} · {LANGUAGE_META[l].english}
                  {unlocked.length > 0 && !unlocked.includes(l) ? ' 🔒' : ''}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Tone</Label>
            <Select value={tone} onChange={(e) => setTone(e.target.value)}>
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0) + t.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Platform</Label>
            <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <Button onClick={generate} disabled={loading || topic.trim().length < 2} className="w-full">
          {loading ? <Spinner /> : '✨ Generate caption'}
        </Button>
      </Card>

      {error && (
        <Card className="mt-4 border-red-200 bg-red-50">
          <p className="text-sm font-semibold text-red-700">
            {error.code === 'PLAN_LIMIT_REACHED'
              ? "You've used all your generations this month."
              : error.code === 'LANGUAGE_NOT_UNLOCKED'
                ? 'This language is not in your plan.'
                : error.message}
          </p>
          {(error.code === 'PLAN_LIMIT_REACHED' || error.code === 'LANGUAGE_NOT_UNLOCKED') && (
            <Link href="/dashboard/billing" className="mt-2 inline-block text-sm font-semibold text-saffron">
              Upgrade to fix this →
            </Link>
          )}
        </Card>
      )}

      {result && (
        <Card className="mt-4">
          <div className="flex items-start justify-between gap-3">
            <p className="whitespace-pre-wrap text-base leading-relaxed">{result}</p>
            <CopyButton text={result} />
          </div>
          {usage && <p className="mt-3 text-xs text-navy/50">{usage}</p>}
        </Card>
      )}
    </div>
  );
}
