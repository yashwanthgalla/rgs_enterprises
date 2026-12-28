import React, { ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | 'primary'
    | 'accent'
    | 'secondary'
    | 'outline'
    | 'ghost'
    | 'destructive'
    | 'danger'
    | 'solid'
    | 'dock';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
  icon?: React.ReactNode;
}

const baseButtonStyles =
  'inline-flex items-center justify-center font-medium rounded-md transition-all duration-150 ease-out select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-[3px] focus-visible:ring-offset-transparent';

const buttonVariants: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-brand hover:bg-brand-hover active:bg-brand-pressed text-brand-contrast border border-transparent',
  solid: 'bg-brand hover:bg-brand-hover active:bg-brand-pressed text-brand-contrast border border-transparent',
  secondary: 'bg-surface-raised hover:bg-surface-sunken text-text border border-border-ink',
  outline: 'bg-surface-raised hover:bg-surface-sunken text-text border border-border-ink',
  accent: 'bg-brand hover:bg-brand-hover active:bg-brand-pressed text-brand-contrast border border-transparent',
  ghost: 'bg-surface-glass hover:bg-surface-raised text-text border border-border-ink/40 backdrop-blur-sm',
  dock: 'bg-dock-text hover:opacity-90 text-dock border border-transparent',
  destructive:
    'border border-status-danger/30 bg-status-danger-bg text-status-danger hover:bg-status-danger hover:text-accent-contrast',
  danger:
    'border border-status-danger/30 bg-status-danger-bg text-status-danger hover:bg-status-danger hover:text-accent-contrast',
};

const buttonSizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-9 px-4 text-[13px] leading-[18px] gap-1.5 touch-target-sm',
  md: 'h-10 px-[18px] text-[14px] leading-[20px] gap-2 touch-target-md',
  lg: 'h-12 px-7 text-[15px] leading-[22px] gap-2.5 touch-target',
  icon: 'w-9 h-9 p-0 touch-target-icon',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      loading = false,
      icon,
      className,
      disabled,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={twMerge(clsx(baseButtonStyles, buttonVariants[variant], buttonSizes[size], className))}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          icon && <span className="shrink-0 inline-flex items-center">{icon}</span>
        )}
        {children !== undefined && children !== null && <span>{children}</span>}
      </button>
    );
  }
);
Button.displayName = 'Button';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'secondary' | 'ghost' | 'destructive' | 'dock';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  label: string;
  badgeCount?: number;
}

const iconButtonSizes: Record<NonNullable<IconButtonProps['size']>, string> = {
  sm: 'w-8 h-8 touch-target-icon',
  md: 'w-10 h-10 touch-target-icon',
  lg: 'w-12 h-12 touch-target-icon',
};

export const IconButton: React.FC<IconButtonProps> = ({
  children,
  variant = 'ghost',
  size = 'md',
  loading = false,
  label,
  badgeCount,
  className,
  disabled,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      aria-label={label}
      title={props.title || label}
      className={twMerge(
        clsx(
          baseButtonStyles,
          buttonVariants[variant],
          iconButtonSizes[size],
          'relative rounded-pill px-0 shrink-0',
          className
        )
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : children}
      {typeof badgeCount === 'number' && badgeCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-pill bg-badge text-badge-contrast text-[10px] leading-[18px] font-semibold tabular-nums text-center shadow-sm"
        >
          {badgeCount > 99 ? '99+' : badgeCount}
        </span>
      )}
    </button>
  );
};
