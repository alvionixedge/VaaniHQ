import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-cream px-6 text-center">
      <img src="/logo-light.svg" alt="Vaani HQ" className="h-12 w-auto" />
      <h1 className="font-display mt-8 text-6xl font-bold text-navy">404</h1>
      <p className="mt-3 text-lg text-navy/70">This page doesn&apos;t exist — in any of our 7 languages.</p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-saffron px-6 py-3 font-semibold text-white hover:bg-[#d4640f]"
      >
        Back to vaanihq.in
      </Link>
    </main>
  );
}
