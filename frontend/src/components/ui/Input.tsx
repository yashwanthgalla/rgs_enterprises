import React, { InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes } from 'react';
import { AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface FormFieldProps {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  error,
  hint,
  required,
  htmlFor,
  children,
  className,
}) => {
  return (
    <div className={twMerge('flex flex-col gap-1.5', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="text-[13px] leading-[18px] font-medium text-text"
        >
          {label} {required && <span className="text-accent" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {hint && !error && (
        <span className="text-[12px] leading-[16px] text-muted">{hint}</span>
      )}
      {error && (
        <span
          role="alert"
          className="inline-flex items-center gap-1.5 text-[12px] leading-[16px] text-status-danger font-medium"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </span>
      )}
    </div>
  );
};

const baseFieldStyles =
  'w-full px-4 text-[14px] leading-[20px] font-normal bg-surface-raised border border-border-ink text-text placeholder:text-faint outline-none transition-all duration-150 ease-out hover:border-border-ink focus:border-border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-[3px] focus-visible:ring-offset-transparent disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-surface-sunken';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  pill?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, pill, type, ...props }, ref) => {
    const isPill = pill ?? type === 'search';
    return (
      <input
        ref={ref}
        type={type}
        aria-invalid={error || undefined}
        className={twMerge(
          clsx(
            baseFieldStyles,
            'h-12 touch-target-md',
            isPill ? 'rounded-pill' : 'rounded-[16px]',
            error && 'border-status-danger focus:border-status-danger focus-visible:ring-status-danger',
            className
          )
        )}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        aria-invalid={error || undefined}
        className={twMerge(
          clsx(
            baseFieldStyles,
            'rounded-[16px] py-3 min-h-[96px]',
            error && 'border-status-danger focus:border-status-danger focus-visible:ring-status-danger',
            className
          )
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, children, ...props }, ref) => {
    return (
      <select
        ref={ref}
        aria-invalid={error || undefined}
        className={twMerge(
          clsx(
            baseFieldStyles,
            'h-12 rounded-[16px] touch-target-md cursor-pointer',
            error && 'border-status-danger focus:border-status-danger focus-visible:ring-status-danger',
            className
          )
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);
Select.displayName = 'Select';
