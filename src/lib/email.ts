import { Resend } from 'resend';

// v5.1 email split: Resend sends ALL automated mail from noreply@vaanihq.in.
// Every send sets reply-to support@vaanihq.in so human replies land in the
// Titan support inbox. The app never sends through Titan SMTP.
let _resend: Resend | null = null;
function getResend(): Resend {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY ?? 're_unset');
  return _resend;
}

const FROM = () => process.env.EMAIL_FROM ?? 'noreply@vaanihq.in';
const REPLY_TO = () => process.env.EMAIL_REPLY_TO ?? 'support@vaanihq.in';

export async function sendEmail(opts: { to: string; subject: string; html: string }) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY unset — skipping send:', opts.subject);
    return;
  }
  await getResend().emails.send({
    from: `Vaani HQ <${FROM()}>`,
    replyTo: REPLY_TO(),
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  });
}

const shell = (body: string) => `
<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#F8F7F4;border-radius:12px;color:#1A3C5E">
  <h2 style="color:#1A3C5E;margin-top:0">Vaani <span style="color:#E8701A">HQ</span></h2>
  ${body}
  <p style="font-size:12px;color:#6b7a8c;margin-top:32px">Questions? Just reply to this email — it reaches a real person at support@vaanihq.in.</p>
</div>`;

export async function sendPostFailedEmail(to: string, caption: string, error: string) {
  await sendEmail({
    to,
    subject: 'Your scheduled post could not be published',
    html: shell(
      `<p>We tried 3 times to publish your scheduled post but it failed.</p>
       <p style="background:#fff;padding:12px;border-radius:8px">${caption.slice(0, 140)}…</p>
       <p><strong>Error:</strong> ${error}</p>
       <p>You can reschedule it from your <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://vaanihq.in'}/dashboard/schedule" style="color:#E8701A">dashboard</a>.</p>`
    ),
  });
}

export async function sendPaymentFailedEmail(to: string) {
  await sendEmail({
    to,
    subject: 'Payment failed — your Vaani HQ plan',
    html: shell(
      `<p>Your latest subscription payment failed. Your plan is unchanged for now — please update your payment method to avoid interruption.</p>
       <p><a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://vaanihq.in'}/dashboard/billing" style="color:#E8701A">Manage billing →</a></p>`
    ),
  });
}

export async function sendSubscriptionHaltedEmail(to: string) {
  await sendEmail({
    to,
    subject: 'Action needed — your Vaani HQ subscription is on hold',
    html: shell(
      `<p>Your subscription has been paused after repeated failed payments. Update your payment method to restore your plan.</p>
       <p><a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://vaanihq.in'}/dashboard/billing" style="color:#E8701A">Fix payment →</a></p>`
    ),
  });
}
