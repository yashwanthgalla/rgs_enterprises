import React, { useEffect } from 'react';
import * as SheetPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  side?: 'left' | 'right';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

const sheetSizes: Record<NonNullable<SheetProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-xl',
};

export const Sheet: React.FC<SheetProps> = ({
  isOpen,
  onClose,
  title,
  description,
  side = 'right',
  size = 'md',
  children,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-heading"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-fadeIn duration-220 ease-out"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={twMerge(
          clsx(
            'relative z-10 w-full h-full bg-surface-raised opacity-100 border-border-ink shadow-pop flex flex-col animate-fadeIn duration-220 ease-out',
            sheetSizes[size],
            side === 'right'
              ? 'ml-auto border-l sm:rounded-l-modal'
              : 'mr-auto border-r sm:rounded-r-modal'
          )
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 lg:px-7 border-b border-border-ink/25">
          <div className="min-w-0">
            <h3
              id="sheet-heading"
              className="text-[20px] leading-[28px] font-medium tracking-[-0.015em] text-text"
            >
              {title}
            </h3>
            {description && (
              <p className="text-[13px] leading-[18px] text-muted mt-1">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="w-10 h-10 touch-target-icon rounded-pill inline-flex items-center justify-center bg-surface-raised text-muted hover:text-text hover:bg-surface-sunken border border-border-ink/70 transition-all duration-150 ease-out active:scale-[0.97] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 lg:p-7 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

const SheetRoot = SheetPrimitive.Root;
const SheetPortal = SheetPrimitive.Portal;

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    ref={ref}
    className={twMerge('fixed inset-0 z-50 bg-black/70 backdrop-blur-sm animate-fadeIn', className)}
    {...props}
  />
));
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName;

const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content> & { side?: 'top' | 'bottom' | 'left' | 'right' }
>(({ side = 'left', className, children, ...props }, ref) => (
  <SheetPortal>
    <SheetOverlay />
    <SheetPrimitive.Content
      ref={ref}
      className={twMerge(
        clsx(
          'fixed z-50 gap-4 bg-surface-raised border-border-ink shadow-pop transition ease-out duration-220 flex flex-col',
          side === 'left' && 'inset-y-0 left-0 h-full w-3/4 max-w-sm border-r rounded-r-[24px]',
          side === 'right' && 'inset-y-0 right-0 h-full w-3/4 max-w-sm border-l rounded-l-[24px]',
          side === 'top' && 'inset-x-0 top-0 border-b',
          side === 'bottom' && 'inset-x-0 bottom-0 border-t',
          className
        )
      )}
      {...props}
    >
      {children}
    </SheetPrimitive.Content>
  </SheetPortal>
));
SheetContent.displayName = SheetPrimitive.Content.displayName;

const SheetHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={twMerge('flex flex-col space-y-2 text-left', className)} {...props} />
);

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={twMerge('text-[18px] font-medium text-text', className)}
    {...props}
  />
));
SheetTitle.displayName = SheetPrimitive.Title.displayName;

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description
    ref={ref}
    className={twMerge('text-[13px] text-muted', className)}
    {...props}
  />
));
SheetDescription.displayName = SheetPrimitive.Description.displayName;

export { SheetRoot, SheetContent, SheetHeader, SheetTitle, SheetDescription };
