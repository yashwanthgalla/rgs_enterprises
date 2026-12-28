import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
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

  const maxWidths: Record<NonNullable<ModalProps['maxWidth']>, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
    >
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-fadeIn duration-220 ease-out"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={twMerge(
          clsx(
            'relative w-full rounded-modal bg-surface-raised opacity-100 border border-border-ink shadow-pop overflow-hidden z-10 animate-scaleUp duration-220 ease-out max-h-[90vh] flex flex-col',
            maxWidths[maxWidth]
          )
        )}
      >
        <div className="flex items-start justify-between gap-4 px-4 py-4 sm:px-6 lg:px-7 border-b border-border-ink/25">
          <div className="min-w-0">
            <h3
              id="modal-heading"
              className="text-[20px] leading-[28px] font-medium tracking-[-0.015em] text-text"
            >
              {title}
            </h3>
            {description && (
              <p className="text-[13px] leading-[18px] text-muted mt-1">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-10 h-10 touch-target-icon rounded-pill inline-flex items-center justify-center bg-surface-raised text-muted hover:text-text hover:bg-surface-sunken border border-border-ink/70 transition-all duration-150 ease-out active:scale-[0.97] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-6 lg:p-7 overflow-y-auto flex-1">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};
