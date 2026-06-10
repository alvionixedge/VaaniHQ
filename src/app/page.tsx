import Link from 'next/link';
import { LANGUAGE_META, LANGUAGES } from '@/types';

const PLANS = [
  {
    name: 'FREE',
    price: '₹0',
    tagline: 'Try it in your language',
    features: ['Hindi + 1 regional language', '30 generations / month', 'Captions + translation'],
    cta: 'Start free',
  },
  {
    name: 'STARTER',
    price: '₹299',
    tagline: 'For consistent creators',
    features: ['All 7 languages', '300 generations / month', 'Instagram scheduler', '7-day free trial'],
    cta: 'Start writing in Hindi',
    highlight: true,
  },
  {
    name: 'PRO',
    price: '₹799',
    tagline: 'Grow with intelligence',
    features: [
      'Everything in Starter',
      'Unlimited generations',
      'Trend engine + viral analyzer',
      'AI growth assistant',
    ],
    cta: 'Go Pro',
  },
  {
    name: 'AGENCY',
    price: '₹2499',
    tagline: 'For teams & agencies',
    features: ['Everything in Pro', '5 seats', 'Brand deal marketplace', 'Priority support'],
    cta: 'Scale up',
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen">
      {/* Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <img src="/logo-light.svg" alt="Vaani HQ" className="h-12 w-auto" />
        <nav className="flex items-center gap-4">
          <Link href="#pricing" className="hidden text-sm font-medium text-navy/80 hover:text-navy sm:block">
            Pricing
          </Link>
          <Link
            href="/login"
            className="rounded-lg bg-saffron px-4 py-2 text-sm font-semibold text-white hover:bg-[#d4640f]"
          >
            Sign in with Google
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 text-center">
        <p className="mb-4 inline-block rounded-full bg-saffron-tint px-4 py-1 text-xs font-semibold uppercase tracking-widest text-saffron">
          For 800M+ Indians who don&apos;t create in English
        </p>
        <h1 className="font-display mx-auto max-w-3xl text-4xl font-bold leading-tight text-navy sm:text-6xl">
          Your captions, in <span className="text-saffron">your</span> language.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-navy/70">
          Vaani HQ writes, translates, and schedules social content that sounds like a real person —
          not machine-translated — across 7 Indian languages. Plus trends, analytics, and an AI growth
          coach that speaks your language too.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-saffron px-6 py-3 font-semibold text-white hover:bg-[#d4640f]"
          >
            Try Kannada — it&apos;s free
          </Link>
          <Link
            href="#languages"
            className="rounded-lg border border-navy/20 px-6 py-3 font-semibold text-navy hover:bg-navy-tint"
          >
            See all 7 languages
          </Link>
        </div>
      </section>

      {/* 7-language showcase */}
      <section id="languages" className="bg-navy py-16">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="font-display text-center text-3xl font-bold text-white">
            All 7 languages. Live from day one.
          </h2>
          <p className="mt-2 text-center text-white/70">
            No &lsquo;coming soon&rsquo;. Every language card below works right now.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
            {LANGUAGES.map((code) => (
              <div key={code} className="rounded-xl bg-white/5 p-4 text-center ring-1 ring-white/10">
                <p className="text-2xl font-bold text-white">{LANGUAGE_META[code].native}</p>
                <p className="mt-1 text-sm text-white/70">{LANGUAGE_META[code].english}</p>
                <p className="mt-1 text-xs font-semibold text-saffron">{LANGUAGE_META[code].speakers} speakers</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature trio */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              title: 'Write like a local',
              body: 'Claude-powered captions tuned per language — Bangalore slang for Kannada Gen Z, Chennai dialect for Tamil, Puneri wit for Marathi. Never literal translation.',
            },
            {
              title: 'Schedule & forget',
              body: 'Connect Instagram once. Schedule posts up to 90 days out — Vaani publishes them on the minute and emails you if anything goes wrong.',
            },
            {
              title: 'Know what works',
              body: 'Regional trend monitoring, a viral content analyzer, and a weekly AI growth plan — grounded in your own numbers, in your own language.',
            },
          ].map((f) => (
            <div key={f.title} className="rounded-xl border border-navy/10 bg-white p-6 shadow-sm">
              <h3 className="font-display text-lg font-bold text-navy">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-navy/70">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-6 pb-20">
        <h2 className="font-display text-center text-3xl font-bold text-navy">Simple INR pricing</h2>
        <p className="mt-2 text-center text-navy/70">UPI &amp; cards via Razorpay. Cancel anytime.</p>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((p) => (
            <div
              key={p.name}
              className={`flex flex-col rounded-xl border p-6 ${
                p.highlight
                  ? 'border-saffron bg-saffron-tint shadow-md'
                  : 'border-navy/10 bg-white shadow-sm'
              }`}
            >
              <p className="text-xs font-bold uppercase tracking-widest text-saffron">{p.name}</p>
              <p className="mt-2 text-3xl font-bold text-navy">
                {p.price}
                <span className="text-sm font-medium text-navy/60">/month</span>
              </p>
              <p className="mt-1 text-sm text-navy/70">{p.tagline}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-navy/80">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="text-saffron">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/login"
                className={`mt-6 rounded-lg px-4 py-2.5 text-center text-sm font-semibold ${
                  p.highlight
                    ? 'bg-saffron text-white hover:bg-[#d4640f]'
                    : 'bg-navy text-white hover:bg-[#142f4a]'
                }`}
              >
                {p.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <img src="/logo-dark.svg" alt="Vaani HQ" className="h-10 w-auto" />
          <div className="flex gap-6 text-sm text-white/70">
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <a href="mailto:support@vaanihq.in" className="hover:text-white">
              support@vaanihq.in
            </a>
          </div>
          <p className="text-xs text-white/50">© {new Date().getFullYear()} Vaani HQ · Made in India</p>
        </div>
      </footer>
    </main>
  );
}
