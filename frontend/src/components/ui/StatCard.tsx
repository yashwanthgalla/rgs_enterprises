import React from 'react';
import { Card } from './Card';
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
  brand: 'bg-brand-soft text-brand',
  blue: 'bg-status-pending-bg text-status-pending',
  accent: 'bg-accent-soft text-accent',
  red: 'bg-accent-soft text-accent',
  active: 'bg-status-active-bg text-status-active',
  green: 'bg-status-active-bg text-status-active',
  maint: 'bg-status-maint-bg text-status-maint',
  amber: 'bg-status-maint-bg text-status-maint',
  pending: 'bg-status-pending-bg text-status-pending',
  purple: 'bg-brand-soft text-brand',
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
  return (
    <Card
      hoverable={!!onClick}
      onClick={onClick}
      className="p-5 flex flex-col justify-between min-w-0"
    >
      <div className="flex items-start justify-between gap-2.5 min-w-0">
        <span className="text-[12px] leading-[17px] font-medium text-muted line-clamp-2 min-w-0 pt-0.5">
          {title}
        </span>
        <div className={clsx('w-9 h-9 rounded-pill flex items-center justify-center shrink-0', iconToneClasses[color])}>
          <Icon className="w-4 h-4" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-3.5 flex-1 flex flex-col justify-between min-w-0">
        <div className="text-[22px] sm:text-[24px] leading-[28px] font-medium tracking-[-0.015em] text-text tabular-nums break-words">
          {value}
        </div>
        <div className="min-h-[24px] flex items-center flex-wrap gap-2 mt-3 text-[12px] leading-[16px] min-w-0">
          {trend && (
            <span
              className={clsx(
                'inline-flex items-center h-7 px-3 rounded-pill text-[12px] leading-[16px] font-medium border shrink-0 tabular-nums',
                trend.isPositive
                  ? 'border-status-active/20 text-status-active bg-status-active-bg'
                  : 'border-accent/20 text-accent bg-accent-soft'
              )}
            >
              {trend.value}
            </span>
          )}
          {subtitle ? (
            <span className="text-[12px] leading-[16px] text-muted truncate">
              {subtitle}
            </span>
          ) : (
            <span className="text-[12px] text-transparent select-none" aria-hidden="true">
              &nbsp;
            </span>
          )}
        </div>
      </div>
    </Card>
  );
};
