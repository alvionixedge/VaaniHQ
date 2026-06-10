'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, Card, Label, Select, Spinner, Textarea } from '@/components/ui';
import { CopyButton } from '@/components/copy-button';
import { LANGUAGES, LANGUAGE_META, TRANSLATION_STYLES } from '@/types';

export default function TranslatePage() {
  const [input, setInput] = useState('');
  const [target, setTarget] = useState('HINDI');
  const [style, setStyle] = useState('CASUAL');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  async function translate() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input_text: input, target_language: target, style }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError({ code: data.code ?? 'AI_ERROR', message: data.error ?? 'Something went wrong' });
      } else {
        setResult(data.translated_text ?? '');
      }
    } catch {
      setError({ code: 'NETWORK', message: 'Network error — try again' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl font-bold">Translate</h1>
      <p className="mt-1 text-sm text-navy/60">
        Paste any caption — get it back the way a native creator would write it.
      </p>

      <Card className="mt-6 space-y-4">
        <div>
          <Label>Your text (any language)</Label>
          <Textarea
            rows={4}
            placeholder="Delhi winters hit different. Bring out the razai!"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={2000}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Translate to</Label>
            <Select value={target} onChange={(e) => setTarget(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_META[l].native} · {LANGUAGE_META[l].english}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Style</Label>
            <Select value={style} onChange={(e) => setStyle(e.target.value)}>
              {TRANSLATION_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <Button onClick={translate} disabled={loading || input.trim().length < 2} className="w-full">
          {loading ? <Spinner /> : '🌐 Translate'}
        </Button>
      </Card>

      {error && (
        <Card className="mt-4 border-red-200 bg-red-50">
          <p className="text-sm font-semibold text-red-700">{error.message}</p>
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
        </Card>
      )}
    </div>
  );
}
