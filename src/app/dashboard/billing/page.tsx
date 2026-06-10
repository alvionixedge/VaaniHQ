'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { Button, Card, Spinner } from '@/components/ui';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const PLANS = [
  {
    name: 'STARTER' as const,
    price: 299,
    features: ['All 7 languages', '300 generations/mo', 'Instagram scheduler', '7-day free trial'],
  },
  {
    name: 'PRO' as const,
    price: 799,
    features: ['Unlimited generations', 'Trend engine + analyzer', 'Intelligence dashboard', 'AI growth coach'],
  },
  {
    name: 'AGENCY' as const,
    price: 2499,
    features: ['Everything in Pro', '5 seats', 'Brand deal marketplace', 'Priority support'],
  },
];

export default function BillingPage() {
  const [currentPlan, setCurrentPlan] = useState<string>('');
  const [resetAt, setResetAt] = useState<string>('');
  const [working, setWorking] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/usage')
      .then((r) => r.json())
      .then((d) => {
        setCurrentPlan(d.plan ?? 'FREE');
        setResetAt(d.reset_at ?? '');
      })
      .catch(() => setCurrentPlan('FREE'));
  }, []);

  async function subscribe(plan: string) {
    setWorking(plan);
    setNotice(null);
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error ?? 'Could not start checkout');
        return;
      }
      if (!window.Razorpay) {
        setNotice('Payment library still loading — try again in a second.');
        return;
      }
      new window.Razorpay({
        key: data.razorpay_key_id,
        subscription_id: data.subscription_id,
        name: 'Vaani HQ',
        description: `${plan} plan — monthly`,
        theme: { color: '#E8701A' },
        handler: () => {
          setNotice('Payment received! Your plan activates within a minute (webhook confirmation).');
        },
      }).open();
    } finally {
      setWorking(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <h1 className="font-display text-2xl font-bold">Billing</h1>
      <p className="mt-1 text-sm text-navy/60">
        Current plan: <strong>{currentPlan || '…'}</strong>
        {resetAt && ` · usage resets ${new Date(resetAt).toLocaleDateString('en-IN')}`}
      </p>

      {notice && <Card className="mt-4 text-sm font-semibold">{notice}</Card>}

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {PLANS.map((p) => {
          const isCurrent = currentPlan === p.name;
          return (
            <Card key={p.name} className={isCurrent ? 'border-saffron bg-saffron-tint' : ''}>
              <p className="text-xs font-bold uppercase tracking-widest text-saffron">{p.name}</p>
              <p className="mt-1 text-3xl font-bold">
                ₹{p.price}
                <span className="text-sm font-medium text-navy/60">/mo</span>
              </p>
              <ul className="mt-3 space-y-1.5 text-sm text-navy/80">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="text-saffron">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                className="mt-4 w-full"
                disabled={isCurrent || working !== null}
                onClick={() => subscribe(p.name)}
              >
                {working === p.name ? <Spinner /> : isCurrent ? 'Current plan' : `Upgrade to ${p.name}`}
              </Button>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6 text-sm text-navy/70">
        <p className="font-bold text-navy">Cancellations &amp; help</p>
        <p className="mt-1">
          To cancel or change billing details, email{' '}
          <a href="mailto:support@vaanihq.in" className="font-semibold text-saffron">
            support@vaanihq.in
          </a>{' '}
          — a human replies within one business day. Access continues until the end of your paid period.
        </p>
      </Card>
    </div>
  );
}
