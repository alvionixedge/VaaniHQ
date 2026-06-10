'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, Input, Spinner } from '@/components/ui';
import { UpgradeBanner } from '@/components/upgrade-banner';

interface PlanPost {
  day: string;
  language: string;
  tone: string;
  idea: string;
  trend: string | null;
  bestTime: string;
}
interface WeeklyPlan {
  focus: string;
  posts: PlanPost[];
  tip: string;
}
interface ChatMessage {
  id: string;
  role: string;
  content: string;
}

export default function AssistantPage() {
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [locked, setLocked] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const [planRes, chatRes] = await Promise.all([
      fetch('/api/assistant/plan'),
      fetch('/api/assistant/chat'),
    ]);
    if (planRes.ok) setPlan((await planRes.json()).plan);
    if (chatRes.ok) setMessages((await chatRes.json()).messages ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function generatePlan() {
    setWorking('plan');
    const res = await fetch('/api/assistant/plan', { method: 'POST' });
    if (res.status === 403) setLocked(true);
    else if (res.ok) setPlan((await res.json()).plan);
    setWorking(null);
  }

  async function send() {
    const text = input.trim();
    if (!text) return;
    setInput('');
    setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: 'USER', content: text }]);
    setWorking('chat');
    const res = await fetch('/api/assistant/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });
    if (res.status === 403) {
      setLocked(true);
    } else if (res.ok) {
      const { answer } = await res.json();
      setMessages((m) => [...m, { id: `tmp-a-${Date.now()}`, role: 'ASSISTANT', content: answer }]);
    } else {
      const body = await res.json().catch(() => ({}));
      setMessages((m) => [
        ...m,
        { id: `tmp-e-${Date.now()}`, role: 'ASSISTANT', content: body.error ?? 'Something went wrong — try again.' },
      ]);
    }
    setWorking(null);
  }

  if (locked) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-2xl font-bold">AI Growth Coach</h1>
        <div className="mt-6">
          <UpgradeBanner feature="The AI growth coach" plan="PRO" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-display text-2xl font-bold">AI Growth Coach</h1>
      <p className="mt-1 text-sm text-navy/60">
        A weekly plan + answers grounded in your data and live trends — in your language.
      </p>

      <Card className="mt-6">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">This week&apos;s plan</p>
          <Button onClick={generatePlan} disabled={working === 'plan'}>
            {working === 'plan' ? <Spinner /> : plan ? '↻ Refresh plan' : '✨ Generate my plan'}
          </Button>
        </div>
        {plan ? (
          <div className="mt-4">
            <p className="rounded-lg bg-saffron-tint px-3 py-2 text-sm font-semibold text-navy">
              🎯 {plan.focus}
            </p>
            <div className="mt-3 grid gap-2">
              {plan.posts.map((p, i) => (
                <div key={i} className="rounded-lg border border-navy/10 p-3 text-sm">
                  <p className="font-bold">
                    {p.day} · {p.bestTime} · {p.language} · {p.tone}
                  </p>
                  <p className="mt-1 text-navy/80">{p.idea}</p>
                  {p.trend && <p className="mt-1 text-xs text-saffron">📈 Ride: {p.trend}</p>}
                </div>
              ))}
            </div>
            {plan.tip && <p className="mt-3 text-sm italic text-navy/70">💡 {plan.tip}</p>}
          </div>
        ) : (
          <p className="mt-3 text-sm text-navy/60">
            No plan for this week yet — generate one and Vaani will combine your analytics with what&apos;s
            trending in your region.
          </p>
        )}
      </Card>

      <Card className="mt-6">
        <p className="text-sm font-bold">Ask Vaani anything</p>
        <div className="mt-3 max-h-96 space-y-3 overflow-y-auto">
          {messages.length === 0 && (
            <p className="text-sm text-navy/50">
              Try: &ldquo;Why did my reach drop last week?&rdquo; or &ldquo;What should I post for Pongal?&rdquo;
            </p>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-sm ${
                m.role === 'USER' ? 'ml-auto bg-navy text-white' : 'bg-navy-tint text-navy'
              }`}
            >
              {m.content}
            </div>
          ))}
          {working === 'chat' && (
            <div className="w-fit rounded-xl bg-navy-tint px-3.5 py-2.5">
              <Spinner className="border-navy/30 border-t-navy" />
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        <div className="mt-3 flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
            placeholder="Ask in any language…"
          />
          <Button onClick={send} disabled={working === 'chat' || !input.trim()}>
            Send
          </Button>
        </div>
      </Card>
    </div>
  );
}
