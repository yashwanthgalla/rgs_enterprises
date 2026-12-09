import React from 'react';
import { Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface DockBarProps {
  label?: React.ReactNode;
  summary: React.ReactNode;
  secondaryLabel?: React.ReactNode;
  primaryAction?: {
    label: string;
    onClick?: () => void;
    type?: 'button' | 'submit';
    icon?: React.ReactNode;
    loading?: boolean;
    disabled?: boolean;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  extraActions?: React.ReactNode;
  sticky?: boolean;
  className?: string;
}

export const DockBar: React.FC<DockBarProps> = ({
  label,
  summary,
  secondaryLabel,
  primaryAction,
  secondaryAction,
  extraActions,
  sticky = true,
  className,
}) => {
  return (
    <div
      className={twMerge(
        clsx(
          sticky && 'sticky bottom-11 lg:bottom-12 z-30 mt-6',
          className
        )
      )}
    >
      <div
        className={clsx(
          'min-h-[72px] w-full bg-dock text-dock-text shadow-pop px-5 py-3 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
          'rounded-t-[24px] lg:rounded-[24px]'
        )}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
          {label && (
            <span className="text-[12px] leading-[16px] uppercase tracking-wider font-medium text-dock-muted">
              {label}
            </span>
          )}
          <div className="text-[14px] leading-[20px] font-medium text-dock-text tabular-nums truncate">
            {summary}
          </div>
          {secondaryLabel && (
            <div className="text-[13px] leading-[18px] text-dock-muted tabular-nums">
              {secondaryLabel}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 shrink-0">
          {extraActions}
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              disabled={secondaryAction.disabled}
              className="h-11 px-5 rounded-pill text-[14px] leading-[20px] font-medium text-dock-muted hover:text-dock-text hover:bg-white/10 transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50 touch-target-md"
            >
              {secondaryAction.label}
            </button>
          )}
          {primaryAction && (
            <button
              type={primaryAction.type || 'button'}
              onClick={primaryAction.onClick}
              disabled={primaryAction.disabled || primaryAction.loading}
              className="h-11 px-6 rounded-pill text-[14px] leading-[20px] font-medium bg-dock-text text-dock hover:opacity-90 transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap touch-target-md"
            >
              {primaryAction.loading ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                primaryAction.icon && <span className="shrink-0 inline-flex items-center">{primaryAction.icon}</span>
              )}
              <span>{primaryAction.label}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
