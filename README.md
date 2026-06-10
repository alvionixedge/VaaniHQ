# Vaani HQ

**Vernacular Content Platform for Indian Creators** — AI caption generation, translation, and Instagram scheduling in 7 Indian languages (Hindi, Kannada, Tamil, Telugu, Malayalam, Bengali, Marathi), plus the Creator Intelligence platform: trend engine, regional trend monitoring, viral content analyzer, intelligence dashboard, AI growth coach, and a brand-deal marketplace.

Built from **Tech Spec v5.1 · Creator Intelligence Platform**.

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 14 (App Router) · TypeScript strict · Tailwind CSS |
| Database | Neon PostgreSQL 15 + Drizzle ORM (migrations via drizzle-kit) |
| Auth | NextAuth.js v5 — Google OAuth, JWT sessions |
| AI | Anthropic Claude (`claude-haiku-4-5`), server-side only |
| Payments | Razorpay subscriptions + HMAC-validated webhooks |
| Storage | Cloudflare R2 (private, pre-signed URLs) |
| Email | Resend (`noreply@vaanihq.in`, reply-to `support@vaanihq.in`) + Titan support inbox |
| Scheduling | Vercel Cron → `/api/cron/publish` (every minute) |
| Trend ingestion | Vercel Cron + QStash workers → `/api/workers/ingest/[source]` |
| Hosting | Vercel (auto-deploy from `main`, preview URLs per PR) |

## Local development

```bash
npm install
cp .env.example .env.local   # fill in your keys
npm run db:migrate           # apply migrations to your Neon DB
npm run dev
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (works with no env vars — clients are lazy) |
| `npm run lint` / `npm run typecheck` | CI checks |
| `npm run db:generate` | Generate SQL migration from schema changes |
| `npm run db:migrate` | Apply migrations (uses `DATABASE_URL`) |
| `npm run db:studio` | Visual DB browser |

## Deployment

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** — the complete pre/post deployment runbook (accounts, DNS, email coexistence, env vars, go-live checklist).

## Plan matrix

| Plan | Languages | Generations/mo | Scheduler | Intelligence | Marketplace |
|---|---|---|---|---|---|
| FREE | Hindi + 1 regional | 30 | — | — | — |
| STARTER ₹299 | All 7 | 300 | ✓ | — | — |
| PRO ₹799 | All 7 | Unlimited | ✓ | ✓ | — |
| AGENCY ₹2499 | All 7 | Unlimited | ✓ | ✓ | ✓ (5 seats) |

## Build waves (Section 17 of the spec)

- **Wave 0 (shipped here):** caption / translate / schedule core — fully functional.
- **Wave 1 (scaffolded):** trend engine, regional monitoring, viral analyzer, intelligence dashboard — schema, APIs, ingestion workers, and UI are implemented; YouTube ingestion activates when `YOUTUBE_API_KEY` is set, internal first-party ingestion works from day one, Instagram ingestion awaits Meta scope approval.
- **Wave 2 (scaffolded):** AI growth assistant (fully working, PRO-gated) and brand-deal marketplace (data model, application/award/escrow state machine, UI). Razorpay Route money movement is deliberately NOT wired — get payments/legal advice first (spec Section 24.3).

> CONFIDENTIAL — developer handoff project. Do not distribute.
