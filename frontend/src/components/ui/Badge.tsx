import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface BadgeProps {
  children: React.ReactNode;
  variant?:
    | 'active'
    | 'maint'
    | 'pending'
    | 'closed'
    | 'danger'
    | 'accent'
    | 'brand'
    | 'success'
    | 'warning'
    | 'neutral'
    | 'dock'
    | 'online'
    | 'offline'
    | 'yellow';
  size?: 'sm' | 'md';
  dot?: boolean;
  icon?: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  dot = false,
  icon,
  className,
}) => {
  const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
    active: 'bg-status-active-bg text-status-active border-status-active/20',
    success: 'bg-status-active-bg text-status-active border-status-active/20',
    maint: 'bg-status-maint-bg text-status-maint border-status-maint/20',
    warning: 'bg-status-maint-bg text-status-maint border-status-maint/20',
    pending: 'bg-status-pending-bg text-status-pending border-status-pending/20',
    closed: 'bg-status-closed-bg text-status-closed border-border-ink/50',
    neutral: 'bg-surface-raised text-muted border-border-ink/70',
    danger: 'bg-status-danger-bg text-status-danger border-status-danger/20',
    accent: 'bg-accent-soft text-accent border-accent/20',
    brand: 'bg-brand text-brand-contrast border-transparent',
    dock: 'bg-brand-soft text-accent border-transparent',
    online: 'bg-dock text-dock-text border-transparent',
    offline: 'bg-dock text-dock-text border-transparent',
    yellow: 'bg-badge text-badge-contrast border-transparent',
  };

  const sizes: Record<NonNullable<BadgeProps['size']>, string> = {
    sm: 'h-6 px-2.5 text-[12px] leading-[16px] gap-1.5',
    md: 'h-6 px-2.5 text-[12px] leading-[16px] gap-1.5',
  };

  return (
    <span
      className={twMerge(
        clsx(
          'inline-flex items-center font-medium rounded-pill border select-none whitespace-nowrap',
          variants[variant],
          sizes[size],
          className
        )
      )}
    >
      {dot && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
      {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
      <span className="inline-flex items-center gap-1.5">{children}</span>
    </span>
  );
};
