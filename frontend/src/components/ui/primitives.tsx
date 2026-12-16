import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'panel border border-border bg-surface',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('border-b border-border px-5 py-3.5', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardContent({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('px-5 py-4', className)} {...props}>
      {children}
    </div>
  );
}

export function Badge({
  className,
  variant = 'neutral',
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: 'neutral' | 'accent' | 'crimson' | 'saffron' | 'emerald';
}) {
  const styles: Record<NonNullable<typeof variant>, string> = {
    neutral: 'bg-subtle text-ink border-border',
    accent: 'bg-accent-soft text-accent border-accent/25',
    crimson: 'bg-crimson-soft text-crimson border-crimson/25',
    saffron: 'bg-saffron-soft text-saffron border-saffron/25',
    emerald: 'bg-emerald-soft text-emerald border-emerald/25',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium leading-tight',
        styles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const variants: Record<NonNullable<typeof variant>, string> = {
    primary:
      'bg-accent text-accent-foreground hover:bg-accent/90 border border-accent shadow-sm disabled:opacity-50',
    secondary:
      'bg-subtle text-ink hover:bg-border/60 border border-border disabled:opacity-50',
    outline:
      'bg-surface text-ink hover:bg-subtle border border-border disabled:opacity-50',
    ghost: 'bg-transparent text-muted hover:text-ink hover:bg-subtle',
  };
  const sizes: Record<NonNullable<typeof size>, string> = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-sm',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
