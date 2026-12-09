import React, { createContext, useContext } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface TabsContextValue {
  value: string;
  onValueChange: (val: string) => void;
  variant: 'underline' | 'pill';
}

const TabsContext = createContext<TabsContextValue | null>(null);

export interface TabsProps {
  value: string;
  onValueChange: (value: string) => void;
  variant?: 'underline' | 'pill';
  children: React.ReactNode;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  value,
  onValueChange,
  variant = 'pill',
  children,
  className,
}) => (
  <TabsContext.Provider value={{ value, onValueChange, variant }}>
    <div className={twMerge('w-full', className)}>{children}</div>
  </TabsContext.Provider>
);

export const TabsList: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => {
  const ctx = useContext(TabsContext);
  const isUnderline = ctx?.variant === 'underline';
  return (
    <div
      role="tablist"
      className={twMerge(
        clsx(
          'inline-flex flex-wrap items-center',
          isUnderline
            ? 'gap-2 pb-2 border-b border-border/70 w-full'
            : 'gap-2',
          className
        )
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
  icon?: React.ReactNode;
}

export const TabsTrigger: React.FC<TabsTriggerProps> = ({
  value,
  icon,
  children,
  className,
  ...props
}) => {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error('TabsTrigger must be used inside Tabs');
  const active = ctx.value === value;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={() => ctx.onValueChange(value)}
      className={twMerge(
        clsx(
          'h-10 px-4 rounded-pill inline-flex items-center justify-center gap-2 text-[13px] leading-[18px] font-medium transition-all duration-150 ease-out active:scale-[0.97] whitespace-nowrap touch-target-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-[3px] focus-visible:ring-offset-transparent',
          active
            ? 'bg-brand text-brand-contrast border border-border-ink shadow-sm'
            : 'bg-surface-glass hover:bg-surface-raised text-text border border-border-ink/70',
          className
        )
      )}
      {...props}
    >
      {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
      <span>{children}</span>
    </button>
  );
};

export interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
}

export const TabsContent: React.FC<TabsContentProps> = ({
  value,
  children,
  className,
  ...props
}) => {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error('TabsContent must be used inside Tabs');
  if (ctx.value !== value) return null;
  return (
    <div role="tabpanel" className={twMerge('pt-5 animate-fadeIn duration-220 ease-out', className)} {...props}>
      {children}
    </div>
  );
};
