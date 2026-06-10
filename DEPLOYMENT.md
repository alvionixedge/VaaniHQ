# Vaani HQ — Deployment Runbook (v5.1)

Everything you must do **before** and **after** deployment. The app deploys to **Vercel** (testing = Preview deployments, production = vaanihq.in). There is no local deployment — all verification happens on Vercel URLs.

---

## PART A — PRE-DEPLOYMENT (one-time platform setup)

Work through these in order. Steps 1–8 are independent accounts; step 9 collects everything into Vercel.

### A1. Domain — Cloudflare Registrar

1. Create a Cloudflare account → **Domain Registration → Register Domain** → buy `vaanihq.in` (~$10/yr, at-cost).
2. (Recommended, spec §18.7) Also register `vaanihq.com` for a 301 redirect later.
3. The domain automatically uses Cloudflare DNS. Open **DNS → Records** — leave it empty for now; records are added in A9/A10.

### A2. GitHub repo

Already done — the code lives at `https://github.com/alvionixedge/VaaniHQ` (branch `main`). Nothing to do unless you want to add collaborators: **Settings → Collaborators**.

### A3. Neon (PostgreSQL)

1. Sign up at neon.tech → **New Project** → name `vaanihq-db`, Postgres 15, region **AWS ap-southeast-1 (Singapore)** (closest to India).
2. On the project dashboard, copy the **pooled** connection string — it contains `-pooler` in the host. This is your `DATABASE_URL`. Append `?sslmode=require` if not present.
3. Create a staging branch: **Branches → New Branch** → name `staging` (isolated copy for preview deployments). Copy its pooled connection string too — this is the Preview `DATABASE_URL`.
4. **Run migrations** (from your machine, once per schema change):
   ```bash
   cd vaanihq
   DATABASE_URL='<production pooled url>' npx drizzle-kit migrate
   DATABASE_URL='<staging pooled url>' npx drizzle-kit migrate
   ```

### A4. Anthropic (Claude API)

1. console.anthropic.com → **API Keys → Create Key** → name `vaanihq-prod`. Copy `sk-ant-…` → this is `ANTHROPIC_API_KEY`.
2. Set a monthly spend limit (Settings → Limits) — e.g. $25 to start.
3. Verify the model `claude-haiku-4-5` is current at docs.claude.com; override with the `CLAUDE_MODEL` env var if the lineup changed.

### A5. Google OAuth (login)

1. console.cloud.google.com → create project `vaanihq`.
2. **APIs & Services → OAuth consent screen**: External; app name `Vaani HQ`; support email; domain `vaanihq.in`; publish the app (move out of Testing, otherwise only test users can log in).
3. **Credentials → Create Credentials → OAuth client ID** → Web application:
   - Authorized JavaScript origins: `https://vaanihq.in`, `https://www.vaanihq.in`, and your Vercel preview origin `https://vaanihq.vercel.app`
   - Authorized redirect URIs:
     - `https://vaanihq.in/api/auth/callback/google`
     - `https://vaanihq.vercel.app/api/auth/callback/google`
4. Copy Client ID → `GOOGLE_CLIENT_ID`, Client secret → `GOOGLE_CLIENT_SECRET`.

### A6. Cloudflare R2 (media storage)

1. Cloudflare dashboard → **R2** → enable (needs a card on file; free tier covers MVP).
2. **Create bucket** → name `vaanihq-media`, location Asia-Pacific. Leave it **private** (no public access).
3. **Manage R2 API Tokens → Create API Token** → permissions **Object Read & Write**, scope **Apply to specific buckets → vaanihq-media only**.
4. Copy: Access Key ID → `R2_ACCESS_KEY_ID`, Secret Access Key → `R2_SECRET_ACCESS_KEY`, and your Account ID (R2 overview page) → `R2_ACCOUNT_ID`. Set `R2_BUCKET=vaanihq-media`.
5. Optional: bucket **Settings → Object lifecycle rules** → expire objects after 90 days.

### A7. Razorpay (payments)

1. razorpay.com → create account → complete **KYC** (PAN, bank account — takes 1–3 days; you can build with Test Mode keys meanwhile).
2. **Settings → API Keys → Generate Key** → `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET`. Also set `NEXT_PUBLIC_RAZORPAY_KEY_ID` to the same key id.
3. **Subscriptions → Plans → Create Plan** (×3), all monthly, INR:
   - Starter ₹299 → copy plan id into `RAZORPAY_PLAN_STARTER`
   - Pro ₹799 → `RAZORPAY_PLAN_PRO`
   - Agency ₹2499 → `RAZORPAY_PLAN_AGENCY`
   (7-day trials for Starter/Pro are configured on the plan or at subscription time per Razorpay's current UI.)
4. **Settings → Webhooks → Add New Webhook** (do this AFTER first deploy so the URL exists):
   - URL: `https://vaanihq.in/api/webhooks/razorpay`
   - Secret: generate one (`openssl rand -hex 24`) → `RAZORPAY_WEBHOOK_SECRET`
   - Events: `subscription.activated`, `subscription.charged`, `subscription.cancelled`, `subscription.halted`, `payment.failed`

### A8. Email — Resend (automated) + Titan via GoDaddy (support inbox)

**Order matters (spec §9.5): set up Titan first, confirm receiving works, then add Resend.**

1. **Titan:** godaddy.com → buy **Professional Email (Titan)** for `vaanihq.in` (~$1–2/mo, often free first year) → create mailbox `support@vaanihq.in`.
2. Titan gives you DNS records. Add to **Cloudflare DNS**:
   - **MX** records for `vaanihq.in` → Titan mail servers, exactly the priorities Titan specifies
   - Titan **DKIM** record (TXT/CNAME at `<selector>._domainkey.vaanihq.in`)
   - Note Titan's SPF include value — do **not** add it as its own record yet (see step 4)
3. **Resend:** resend.com → **Domains → Add Domain** → `vaanihq.in`. Resend gives you a DKIM record (add it to Cloudflare as-is) and an SPF include value.
4. **THE ONE-SPF RULE:** create exactly **one** TXT record on `vaanihq.in` merging both senders:
   ```
   v=spf1 include:<titan-spf-domain> include:<resend-spf-domain> ~all
   ```
   Two separate SPF records breaks SPF entirely — merge into one.
5. Optional but recommended: DMARC TXT at `_dmarc.vaanihq.in`: `v=DMARC1; p=quarantine; rua=mailto:support@vaanihq.in`
6. In Resend: wait for domain status **Verified**, then **API Keys → Create** (Sending access only) → `RESEND_API_KEY`. Set `EMAIL_FROM=noreply@vaanihq.in`, `EMAIL_REPLY_TO=support@vaanihq.in`.
7. **Test:** send any email to `support@vaanihq.in` from a personal account → confirm it arrives in Titan webmail (app.titan.email).

### A9. Meta / Instagram Graph API — **apply in week 1, review takes 1–3 weeks**

1. developers.facebook.com → **Create App** → type **Business** → name `Vaani HQ`.
2. Add the **Instagram Graph API** and **Facebook Login** products.
3. Facebook Login → Settings → Valid OAuth Redirect URIs: `https://vaanihq.in/api/instagram/callback`
4. App Review → request: `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`, `business_management`. You'll need the Privacy Policy URL (`https://vaanihq.in/privacy`) — already live after first deploy.
5. Copy App ID → `INSTAGRAM_APP_ID`, App Secret → `INSTAGRAM_APP_SECRET`.
6. Until review is approved, you can test with an Instagram **Business/Creator** account that is added as a tester/admin on the app.

### A10. Generate the app's own secrets

```bash
openssl rand -base64 32   # → NEXTAUTH_SECRET
openssl rand -hex 32      # → IG_ENCRYPTION_KEY (must be 64 hex chars)
openssl rand -hex 24      # → CRON_SECRET
```

### A11. Optional services (can be added later, app degrades gracefully)

- **Upstash Redis** (distributed rate limiting): console.upstash.com → create Redis DB (ap-south-1) → copy `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`.
- **Upstash QStash** (durable job queue for trend ingestion): copy `QSTASH_TOKEN` + signing keys. Without it, ingestion workers run inline — fine for MVP.
- **YouTube Data API** (trend source): Google Cloud console → enable *YouTube Data API v3* → API key → `YOUTUBE_API_KEY`.
- **Sentry** (error tracking): create a Next.js project at sentry.io → set `NEXT_PUBLIC_SENTRY_DSN`; run `npx @sentry/wizard@latest -i nextjs` in the repo when you want full instrumentation.

---

## PART B — DEPLOYMENT (Vercel)

### B1. Create the Vercel project

1. vercel.com → sign up **with your GitHub account** (alvionixedge).
2. **Add New → Project → Import** `alvionixedge/VaaniHQ`.
3. Framework preset: **Next.js** (auto-detected). Build command `next build`, Node 20 — defaults are correct.
4. **Settings → Functions → Function Region**: `bom1` (Mumbai) — lowest latency for India.
5. Do NOT deploy yet — add env vars first (next step). (If it auto-deployed, that's fine; redeploy after env vars.)

### B2. Environment variables

**Settings → Environment Variables.** Add every variable from `.env.example`, with real values, to **Production**. Then repeat for **Preview** with these differences:

| Variable | Production | Preview |
|---|---|---|
| `DATABASE_URL` | Neon **main** pooled URL | Neon **staging** branch pooled URL |
| `NEXTAUTH_URL` | `https://vaanihq.in` | `https://vaanihq.vercel.app` |
| `NEXT_PUBLIC_APP_URL` | `https://vaanihq.in` | `https://vaanihq.vercel.app` |
| Razorpay keys | **Live** keys | **Test mode** keys |
| Everything else | same | same |

### B3. First deploy

1. **Deployments → Deploy** (or push any commit to `main`).
2. Watch the build — it must finish green (the repo builds with zero env vars, so any failure here is env-value related).
3. Open `https://vaanihq.vercel.app` → landing page renders; `/api/health` returns `{"ok":true}`.

### B4. Custom domain + SSL

1. **Settings → Domains → Add** → `vaanihq.in` and `www.vaanihq.in` (set www to redirect to apex).
2. Vercel shows the DNS targets. In **Cloudflare DNS** add them:
   - `vaanihq.in` → A record (or CNAME, per Vercel's instruction)
   - `www` → CNAME → `cname.vercel-dns.com`
   - **CRITICAL: set both records to "DNS only" (grey cloud), NOT proxied (orange cloud)** — Vercel must manage TLS.
3. Wait for Vercel to show **Valid Configuration** + certificate issued (minutes). `https://vaanihq.in` is live with auto-renewing SSL.

### B5. Verify cron jobs

**Settings → Cron Jobs** — Vercel reads `vercel.json` automatically. You should see:
- `/api/cron/publish` — every minute
- `/api/cron/ingest-trends` — every 3 hours
- `/api/cron/rollup-trends` — daily 00:30 UTC

Vercel sends `Authorization: Bearer $CRON_SECRET` automatically because the env var is named `CRON_SECRET`.

> **Vercel Hobby plan note:** Hobby allows daily crons only. The per-minute publisher requires **Vercel Pro ($20/mo)** — upgrade when you enable the scheduler, or temporarily relax the schedule in `vercel.json`.

---

## PART C — POST-DEPLOYMENT (verification & go-live)

### C1. Smoke test (Preview first, then Production)

1. `https://vaanihq.in/api/health` → `{"ok":true}`.
2. Landing page: hero, 7 language cards, pricing render; `/privacy` and `/terms` load.
3. **Login**: Sign in with Google → lands on `/dashboard`. (If redirect error: check `NEXTAUTH_URL` and the Google redirect URI match exactly.)
4. **Generate**: topic "Bengaluru traffic", Kannada, Funny → caption in Kannada script appears; usage meter increments.
5. **Translate**: English → Hindi works.
6. **FREE plan gating**: select a locked language → clean "not in your plan" error with upgrade prompt.

### C2. Payments end-to-end (use Preview + Razorpay Test Mode first)

1. Billing → Upgrade to STARTER → Razorpay checkout opens → pay with test card `4111 1111 1111 1111` (any CVV/future expiry) / test UPI `success@razorpay`.
2. Confirm the webhook fired: Razorpay dashboard → Webhooks → recent deliveries → 200.
3. Refresh dashboard → plan shows STARTER, all 7 languages unlocked.
4. Repeat once on Production with a real ₹299 payment, then cancel/refund it from the Razorpay dashboard.

### C3. Instagram scheduling end-to-end

Requires: Meta app approved (A9) and an Instagram **Business/Creator** account linked to a Facebook Page.

1. Dashboard → Schedule → **Connect Instagram** → complete the Meta OAuth dialog → redirected back with "Instagram connected ✓".
2. Schedule a text post 6–10 minutes in the future.
3. Watch it flip PENDING → PUBLISHED (~the scheduled minute); confirm the post on Instagram.
4. Failure path: disconnect the IG account, schedule a post → after 3 retry attempts it goes FAILED and a failure email arrives from `noreply@vaanihq.in`.

### C4. Email verification

1. Trigger any automated email (e.g. the failed-post email above).
2. Confirm: sender shows `noreply@vaanihq.in`, **Reply-To is `support@vaanihq.in`**, SPF/DKIM pass (Gmail → Show original → `spf=pass dkim=pass`).
3. Reply to that email → reply arrives in the **Titan** inbox.

### C5. Intelligence features (PRO)

1. Upgrade a test account to PRO (test mode).
2. **Trends**: after the first `ingest-trends` cron run (≤3h, or trigger manually: `curl -H "Authorization: Bearer $CRON_SECRET" https://vaanihq.in/api/cron/ingest-trends`), the feed shows entries (INTERNAL source works from day one; YOUTUBE if key set).
3. **Intelligence**: Sync Instagram → Analyze → insight summary + suggestions render; CSV export downloads.
4. **AI Coach**: Generate weekly plan; ask a chat question → grounded answer in the creator's language.

### C6. Security checklist (all enforced in code — verify once)

- [ ] `curl https://vaanihq.in/api/cron/publish` (no auth header) → 401
- [ ] `curl -X POST https://vaanihq.in/api/webhooks/razorpay -d '{}'` → 401 (bad signature)
- [ ] `curl https://vaanihq.in/api/generate -X POST` (no cookie) → 401
- [ ] R2 bucket has no public access; media URLs are pre-signed and expire
- [ ] No `ANTHROPIC_API_KEY` anywhere in browser DevTools → Sources
- [ ] HTTPS forced (http:// redirects)

### C7. Operations & monitoring

- **Logs:** Vercel → Deployments → Functions — watch `/api/cron/publish` for errors.
- **Rollback:** Vercel → Deployments → ⋯ on any previous deployment → **Promote to Production** (instant).
- **DB browser:** `DATABASE_URL='<url>' npx drizzle-kit studio`.
- **Schema changes:** edit `src/db/schema.ts` → `npm run db:generate` → commit → `npx drizzle-kit migrate` against staging, then production, then merge to `main`.
- **Branch flow:** feature branches → PR (CI runs lint/typecheck/build; Vercel posts a Preview URL) → merge to `main` → auto production deploy.
- **Quotas to watch monthly:** Neon storage/compute, Resend 3k emails & 100/day, R2 10 GB, Anthropic spend, Vercel function invocations.

### C8. Launch tasks (spec §17, Week 9–10)

- [ ] Human quality review of generated captions across all 7 languages × 6 tones
- [ ] Verify Razorpay live-mode webhook (one real subscription)
- [ ] Brand verification flow: mark early brands VERIFIED manually in DB before marketplace use
- [ ] Register `vaanihq.com` → Cloudflare Bulk Redirect (301 → vaanihq.in)
- [ ] Submit to Product Hunt / Indian creator communities

---

## Quick reference — every environment variable

See [.env.example](./.env.example). Required for core launch: `ANTHROPIC_API_KEY`, `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`. Payments: 7 Razorpay vars. Scheduling: 3 Instagram vars + R2 (4 vars) for media. Email: 3 Resend vars. Optional: Upstash (5), `YOUTUBE_API_KEY`, Sentry.
