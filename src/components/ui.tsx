import { cn } from '@/lib/utils';
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

// Lightweight shadcn-style primitives, brand-tokened.

export function Button({
  className,
  variant = 'primary',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'bg-saffron text-white hover:bg-[#d4640f]',
        variant === 'secondary' && 'bg-navy text-white hover:bg-[#142f4a]',
        variant === 'ghost' && 'bg-transparent text-navy hover:bg-navy-tint',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
        className
      )}
      {...props}
    />
  );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-xl border border-navy/10 bg-white p-5 shadow-sm', className)}
      {...props}
    />
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full rounded-lg border border-navy/20 bg-white px-3 py-2.5 text-sm text-navy outline-none placeholder:text-navy/40 focus:border-saffron focus:ring-2 focus:ring-saffron/20',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-lg border border-navy/20 bg-white px-3 py-2.5 text-sm text-navy outline-none placeholder:text-navy/40 focus:border-saffron focus:ring-2 focus:ring-saffron/20',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full rounded-lg border border-navy/20 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/20',
        className
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: HTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('mb-1.5 block text-xs font-medium text-navy/70', className)} {...props} />;
}

const BADGE_STYLES: Record<string, string> = {
  PENDING: 'bg-navy-tint text-navy',
  IN_PROGRESS: 'bg-amber-100 text-amber-800',
  PUBLISHED: 'bg-green-100 text-green-800',
  FAILED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-gray-200 text-gray-600',
  OPEN: 'bg-green-100 text-green-800',
  AWARDED: 'bg-saffron-tint text-saffron',
  COMPLETED: 'bg-navy-tint text-navy',
  HELD: 'bg-amber-100 text-amber-800',
  RELEASED: 'bg-green-100 text-green-800',
  DISPUTED: 'bg-red-100 text-red-700',
};

export function Badge({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold',
        BADGE_STYLES[children] ?? 'bg-navy-tint text-navy',
        className
      )}
    >
      {children}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white',
        className
      )}
      aria-label="Loading"
    />
  );
}
