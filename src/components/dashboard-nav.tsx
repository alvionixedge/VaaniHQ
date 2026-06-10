'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  Sparkles,
  Languages,
  CalendarClock,
  TrendingUp,
  BarChart3,
  Bot,
  Store,
  CreditCard,
  LayoutDashboard,
} from 'lucide-react';

const NAV = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/generate', label: 'Generate', icon: Sparkles },
  { href: '/dashboard/translate', label: 'Translate', icon: Languages },
  { href: '/dashboard/schedule', label: 'Schedule', icon: CalendarClock },
  { href: '/dashboard/trends', label: 'Trends', icon: TrendingUp, pro: true },
  { href: '/dashboard/analytics', label: 'Intelligence', icon: BarChart3, pro: true },
  { href: '/dashboard/assistant', label: 'AI Coach', icon: Bot, pro: true },
  { href: '/dashboard/marketplace', label: 'Brand Deals', icon: Store, agency: true },
  { href: '/dashboard/billing', label: 'Billing', icon: CreditCard },
];

export function DashboardNav({ plan }: { plan: string }) {
  const pathname = usePathname();
  const isPro = plan === 'PRO' || plan === 'AGENCY';
  const isAgency = plan === 'AGENCY';

  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0">
      {NAV.map(({ href, label, icon: Icon, pro, agency }) => {
        const locked = (pro && !isPro) || (agency && !isAgency);
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              active ? 'bg-saffron text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
            {locked && (
              <span className="ml-auto rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                {agency ? 'Agency' : 'Pro'}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
