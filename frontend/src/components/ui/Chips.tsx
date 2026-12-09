import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  icon?: React.ReactNode;
  count?: number;
  glass?: boolean;
}

export const Chip: React.FC<ChipProps> = ({
  children,
  selected = false,
  icon,
  count,
  glass = true,
  className,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={twMerge(
        clsx(
          'h-10 px-4 rounded-pill inline-flex items-center justify-center gap-2 text-[13px] leading-[18px] font-medium transition-all duration-150 ease-out select-none active:scale-[0.97] whitespace-nowrap touch-target-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-[3px] focus-visible:ring-offset-transparent',
          selected
            ? 'bg-brand text-brand-contrast border border-border-ink shadow-sm'
            : glass
              ? 'bg-surface-glass hover:bg-surface-raised text-text border border-border-ink/70 backdrop-blur-sm'
              : 'bg-surface-raised hover:bg-surface-sunken text-text border border-border-ink/80',
          className
        )
      )}
      {...props}
    >
      {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
      <span>{children}</span>
      {typeof count === 'number' && (
        <span
          className={clsx(
            'inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-pill text-[11px] font-medium tabular-nums',
            selected
              ? 'bg-brand-contrast/15 text-brand-contrast'
              : 'bg-surface-sunken text-muted'
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
};

export interface FilterChipOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export interface FilterChipGroupProps<T extends string = string> {
  options: FilterChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  glass?: boolean;
  className?: string;
}

export function FilterChipGroup<T extends string = string>({
  options,
  value,
  onChange,
  glass = true,
  className,
}: FilterChipGroupProps<T>) {
  return (
    <div
      role="group"
      className={twMerge('flex flex-wrap items-center gap-2', className)}
    >
      {options.map((opt) => (
        <Chip
          key={opt.value}
          selected={value === opt.value}
          icon={opt.icon}
          count={opt.count}
          glass={glass}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </Chip>
      ))}
    </div>
  );
}

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      className={twMerge(
        'inline-flex items-center gap-1 p-1 rounded-pill bg-surface-glass border border-border-ink/70 backdrop-blur-sm',
        className
      )}
    >
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={clsx(
              'h-9 px-4 rounded-pill inline-flex items-center justify-center gap-1.5 text-[13px] leading-[18px] font-medium transition-all duration-150 ease-out active:scale-[0.97] whitespace-nowrap touch-target-sm',
              selected
                ? 'bg-brand text-brand-contrast shadow-sm'
                : 'text-muted hover:text-text'
            )}
          >
            {opt.icon && <span className="shrink-0 inline-flex items-center">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
