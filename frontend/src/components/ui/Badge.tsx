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
    dock: 'bg-dock text-dock-text border-transparent',
    online: 'bg-dock text-dock-text border-transparent',
    offline: 'bg-dock text-dock-text border-transparent',
    yellow: 'bg-badge text-badge-contrast border-transparent',
  };

  const dotColors: Partial<Record<NonNullable<BadgeProps['variant']>, string>> = {
    active: 'bg-status-active',
    success: 'bg-status-active',
    online: 'bg-status-active',
    maint: 'bg-status-maint',
    warning: 'bg-status-maint',
    pending: 'bg-status-pending',
    closed: 'bg-status-closed',
    offline: 'bg-status-closed',
    danger: 'bg-status-danger',
    accent: 'bg-accent',
    brand: 'bg-brand-contrast',
    dock: 'bg-status-active',
    neutral: 'bg-muted',
    yellow: 'bg-badge-contrast',
  };

  const sizes: Record<NonNullable<BadgeProps['size']>, string> = {
    sm: 'h-7 px-3 text-[12px] leading-[16px] gap-1.5',
    md: 'h-7 px-3 text-[12px] leading-[16px] gap-1.5',
  };

  const showDot = dot || variant === 'online' || variant === 'offline' || variant === 'dock';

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
      {showDot && (
        <span
          aria-hidden="true"
          className={clsx('w-2 h-2 rounded-full shrink-0', dotColors[variant] || 'bg-current')}
        />
      )}
      {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};
