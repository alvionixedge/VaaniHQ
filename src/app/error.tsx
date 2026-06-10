'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-cream px-6 text-center">
      <img src="/logo-light.svg" alt="Vaani HQ" className="h-12 w-auto" />
      <h1 className="font-display mt-8 text-4xl font-bold text-navy">Something went wrong</h1>
      <p className="mt-3 text-navy/70">A temporary glitch — your data is safe. Try again.</p>
      <button
        onClick={reset}
        className="mt-6 rounded-lg bg-saffron px-6 py-3 font-semibold text-white hover:bg-[#d4640f]"
      >
        Retry
      </button>
    </main>
  );
}
