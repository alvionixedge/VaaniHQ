import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth, signOut } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { DashboardNav } from '@/components/dashboard-nav';

export const metadata = { title: 'Dashboard' };
export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');

  const [user] = await db.select().from(users).where(eq(users.id, session.user.id));
  const plan = user?.plan ?? 'FREE';

  return (
    <div className="flex min-h-screen flex-col bg-cream lg:flex-row">
      <aside className="flex w-full flex-col border-b border-navy/10 bg-navy lg:min-h-screen lg:w-64 lg:border-b-0">
        <div className="flex items-center justify-between p-5">
          <Link href="/dashboard">
            <img src="/logo-dark.svg" alt="Vaani HQ" className="h-10 w-auto" />
          </Link>
          <span className="rounded-full bg-saffron px-2.5 py-0.5 text-xs font-bold text-white lg:hidden">
            {plan}
          </span>
        </div>
        <DashboardNav plan={plan} />
        <div className="mt-auto hidden p-5 lg:block">
          <p className="mb-2 truncate text-xs text-white/60">{session.user.email}</p>
          <span className="mb-3 inline-block rounded-full bg-saffron px-2.5 py-0.5 text-xs font-bold text-white">
            {plan} plan
          </span>
          <form
            action={async () => {
              'use server';
              await signOut({ redirectTo: '/' });
            }}
          >
            <button className="w-full rounded-lg border border-white/20 px-3 py-2 text-sm text-white/80 hover:bg-white/10">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-5 sm:p-8">{children}</main>
    </div>
  );
}
