import Link from 'next/link';

export function UpgradeBanner({ feature, plan }: { feature: string; plan: string }) {
  return (
    <div className="rounded-xl border border-saffron/40 bg-saffron-tint p-6 text-center">
      <p className="font-display text-lg font-bold text-navy">{feature} is a {plan} feature</p>
      <p className="mt-1 text-sm text-navy/70">
        Upgrade to unlock it — takes under a minute with UPI.
      </p>
      <Link
        href="/dashboard/billing"
        className="mt-4 inline-block rounded-lg bg-saffron px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d4640f]"
      >
        See plans →
      </Link>
    </div>
  );
}
