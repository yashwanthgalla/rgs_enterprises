import React from 'react';
import { LucideIcon } from 'lucide-react';
import { clsx } from 'clsx';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  color?: 'brand' | 'accent' | 'active' | 'maint' | 'pending' | 'danger' | 'blue' | 'green' | 'amber' | 'purple' | 'red';
  onClick?: () => void;
}

const iconToneClasses: Record<NonNullable<StatCardProps['color']>, string> = {
  brand: 'bg-brand-soft text-accent',
  blue: 'bg-status-pending-bg text-status-pending',
  accent: 'bg-accent-soft text-accent',
  red: 'bg-accent-soft text-accent',
  active: 'bg-status-active-bg text-status-active',
  green: 'bg-status-active-bg text-status-active',
  maint: 'bg-status-maint-bg text-status-maint',
  amber: 'bg-status-maint-bg text-status-maint',
  pending: 'bg-status-pending-bg text-status-pending',
  purple: 'bg-brand-soft text-accent',
  danger: 'bg-status-danger-bg text-status-danger',
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  color = 'brand',
  onClick,
}) => {
  const Element = onClick ? 'button' : 'div';
  return (
    <Element
      onClick={onClick}
      className={clsx('min-w-0 rounded-xl bg-surface border border-border-ink shadow-card text-left p-4 lg:p-5',
        onClick && 'transition hover:-translate-y-0.5 hover:shadow-pop active:scale-[.99]')}
    >
      <span className="flex items-center gap-2.5 text-[13px] font-medium text-muted">
        <span className={clsx('flex w-8 h-8 shrink-0 items-center justify-center rounded-[10px]', iconToneClasses[color])}>
          <Icon size={17} strokeWidth={2} aria-hidden="true" />
        </span>
        {title}
      </span>
      <span className="block mt-3 text-[clamp(20px,2vw,30px)] leading-tight font-semibold tracking-[-.035em] tabular-nums break-words">{value}</span>
      <span className="flex items-center flex-wrap gap-2 mt-1.5 text-[12px] text-muted">
        {trend && <span className={trend.isPositive ? 'text-status-active' : 'text-status-maint'}>{trend.value}</span>}
        {subtitle}
      </span>
    </Element>
  );
};
