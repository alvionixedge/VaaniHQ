import Link from 'next/link';

export const metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/" className="text-sm text-saffron hover:underline">
        ← Back to vaanihq.in
      </Link>
      <h1 className="font-display mt-4 text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-1 text-sm text-navy/60">Last updated: June 2026</p>

      <div className="prose-sm mt-8 space-y-6 leading-relaxed text-navy/85">
        <section>
          <h2 className="text-lg font-bold text-navy">1. Who we are</h2>
          <p>
            Vaani HQ (&ldquo;we&rdquo;, &ldquo;us&rdquo;) operates vaanihq.in, an AI content platform for Indian
            creators. Contact: support@vaanihq.in.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-navy">2. Data we collect</h2>
          <p>
            <strong>Account data:</strong> name, email, and profile photo from Google when you sign in.
            <br />
            <strong>Content data:</strong> topics you enter, captions we generate, and posts you schedule.
            <br />
            <strong>Instagram data:</strong> if you connect Instagram, we store an encrypted access token, your
            Instagram Business account ID, and — for analytics features — per-post metrics (reach, likes,
            comments, saves, shares) fetched from the Instagram Graph API.
            <br />
            <strong>Payment data:</strong> handled by Razorpay; we store subscription identifiers, never card
            or UPI details.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-navy">3. How we use it</h2>
          <p>
            To generate and translate captions (sent server-side to Anthropic&rsquo;s Claude API), publish posts
            you schedule, compute analytics and trends, process subscriptions, and send transactional email
            (from noreply@vaanihq.in via Resend). Aggregated, anonymized topic signals may inform platform-wide
            trend features. We do not sell personal data.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-navy">4. Instagram &amp; Meta platform data</h2>
          <p>
            Instagram tokens are encrypted with AES-256-GCM at rest. We access only the permissions you grant
            (content publishing, insights) and use them solely to provide the scheduling and analytics features
            you request. You can disconnect Instagram at any time from the dashboard; doing so deletes the
            stored token. We comply with Meta&rsquo;s Platform Terms; you may also request data deletion via
            support@vaanihq.in.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-navy">5. Storage &amp; security</h2>
          <p>
            Data is stored in Neon (PostgreSQL, TLS-required) and Cloudflare R2 (private buckets, pre-signed
            URLs). All traffic is HTTPS. Secrets live in encrypted environment variables. We do not log
            personal content.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-navy">6. Retention &amp; deletion</h2>
          <p>
            We keep your data while your account is active. Email support@vaanihq.in to delete your account —
            we remove personal data within 30 days, except records we must keep for tax/legal compliance.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-navy">7. Your rights</h2>
          <p>
            You may access, correct, export, or delete your data, and withdraw consents (including Instagram
            access) at any time. Write to support@vaanihq.in — a human reads that inbox.
          </p>
        </section>
      </div>
    </main>
  );
}
