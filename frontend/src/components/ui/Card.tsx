import React, { HTMLAttributes } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  highlighted?: boolean;
  padded?: boolean;
  variant?: 'cream' | 'nested' | 'hero' | 'form';
}

export const Card: React.FC<CardProps> = ({
  children,
  hoverable = false,
  highlighted = false,
  padded = false,
  variant = 'cream',
  className,
  ...props
}) => {
  const variantClasses: Record<NonNullable<CardProps['variant']>, string> = {
    cream: 'bg-surface rounded-xl border border-border-ink shadow-card',
    nested: 'bg-surface-sunken rounded-lg border border-transparent',
    hero: 'bg-hero rounded-xl border border-border-ink shadow-card',
    form: 'bg-surface-raised rounded-xl border border-border-ink shadow-card opacity-100',
  };

  return (
    <div
      className={twMerge(
        clsx(
          'transition-all duration-150 ease-out',
          variantClasses[variant],
          highlighted && 'ring-2 ring-accent',
          hoverable && 'hover:-translate-y-0.5 hover:shadow-pop cursor-pointer',
          padded && 'p-5 lg:p-6',
          className
        )
      )}
      {...props}
    >
      {children}
    </div>
  );
};
