import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface DatePickerFieldProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  id?: string;
  name?: string;
  minYear?: number;
  maxYear?: number;
  minDate?: string;
  maxDate?: string;
  clearable?: boolean;
  compact?: boolean;
  timeSlots?: string[];
  selectedTime?: string;
  onTimeSelect?: (slot: string) => void;
  className?: string;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoDate(value?: string): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
    return null;
  }
  return d;
}

function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  value,
  onChange,
  placeholder = 'Select date',
  disabled = false,
  error = false,
  id,
  name,
  minYear = 2015,
  maxYear = 2040,
  minDate,
  maxDate,
  clearable = true,
  compact = false,
  timeSlots,
  selectedTime,
  onTimeSelect,
  className,
}) => {
  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<number>(() => (selectedDate || new Date()).getMonth());
  const [viewYear, setViewYear] = useState<number>(() => (selectedDate || new Date()).getFullYear());
  const containerRef = useRef<HTMLDivElement>(null);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && selectedDate) {
      setViewMonth(selectedDate.getMonth());
      setViewYear(selectedDate.getFullYear());
    }
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = minYear; y <= maxYear; y++) list.push(y);
    return list;
  }, [minYear, maxYear]);

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<{ date: Date; outside: boolean }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      cells.push({ date: new Date(viewYear, viewMonth - 1, daysInPrevMonth - i), outside: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(viewYear, viewMonth, d), outside: false });
    }
    while (cells.length % 7 !== 0 || cells.length < 42) {
      const nextIdx = cells.length - (firstDayOfWeek + daysInMonth) + 1;
      cells.push({ date: new Date(viewYear, viewMonth + 1, nextIdx), outside: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => Math.max(minYear, y - 1));
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => Math.min(maxYear, y + 1));
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const formattedDisplay = selectedDate
    ? selectedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';

  const cellSizeClass = compact ? 'w-10 h-10' : 'w-11 h-11';

  return (
    <div ref={containerRef} className={twMerge('relative', className)}>
      {name && <input type="hidden" name={name} value={value || ''} />}
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-invalid={error || undefined}
          onClick={toggleOpen}
          className={twMerge(
            clsx(
              'w-full h-12 touch-target-md px-4 rounded-[16px] text-[14px] leading-[20px] bg-surface-raised border border-border-ink text-left flex items-center justify-between gap-2 transition-all duration-150 ease-out hover:border-border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-[3px] focus-visible:ring-offset-transparent disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-surface-sunken',
              error && 'border-status-danger',
              selectedDate ? 'text-text tabular-nums' : 'text-faint'
            )
          )}
        >
          <span className="inline-flex items-center gap-2.5 truncate">
            <CalendarIcon className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
            <span className="truncate">{formattedDisplay || placeholder}</span>
            {selectedTime && formattedDisplay && (
              <span className="inline-flex items-center h-6 px-2.5 rounded-pill bg-brand text-brand-contrast text-[12px] font-medium tabular-nums">
                {selectedTime}
              </span>
            )}
          </span>
          {clearable && value && !disabled ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="w-7 h-7 rounded-pill inline-flex items-center justify-center hover:bg-surface-sunken text-muted hover:text-text transition-colors duration-150"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          ) : null}
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Calendar date picker"
          className="absolute left-0 top-full mt-2 z-50 w-[356px] max-w-[calc(100vw-2rem)] rounded-modal bg-surface-raised opacity-100 border border-border-ink shadow-pop p-4 sm:p-5 animate-scaleUp duration-220 ease-out"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-ink/25">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="w-9 h-9 touch-target-icon rounded-pill inline-flex items-center justify-center bg-surface-raised text-muted hover:text-text border border-border-ink/70 transition-all duration-150 ease-out active:scale-[0.97]"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Select month"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="h-9 px-3 rounded-pill text-[13px] font-medium bg-surface-raised border border-border-ink/70 text-text cursor-pointer"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                aria-label="Select year"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="h-9 px-3 rounded-pill text-[13px] font-medium bg-surface-raised border border-border-ink/70 text-text tabular-nums cursor-pointer"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="w-9 h-9 touch-target-icon rounded-pill inline-flex items-center justify-center bg-surface-raised text-muted hover:text-text border border-border-ink/70 transition-all duration-150 ease-out active:scale-[0.97]"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 pt-3 pb-1.5">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[12px] leading-[16px] font-medium text-muted py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 justify-items-center">
            {calendarDays.map(({ date, outside }) => {
              const iso = formatIsoDate(date);
              const isSelected = value === iso;
              const isToday = iso === formatIsoDate(new Date());
              const isDisabled =
                (minDate ? iso < minDate : false) || (maxDate ? iso > maxDate : false);

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(iso);
                    if (!timeSlots || timeSlots.length === 0) {
                      setOpen(false);
                    }
                  }}
                  className={clsx(
                    cellSizeClass,
                    'rounded-pill text-[13px] leading-[18px] tabular-nums inline-flex items-center justify-center transition-all duration-150 ease-out active:scale-[0.97]',
                    isDisabled
                      ? 'bg-transparent text-text-disabled cursor-not-allowed'
                      : isSelected
                        ? 'bg-brand text-brand-contrast font-medium shadow-sm'
                        : outside
                          ? 'bg-surface-sunken/40 text-faint hover:bg-surface-sunken hover:text-text'
                          : isToday
                            ? 'bg-surface-raised text-text font-semibold ring-2 ring-accent ring-offset-1 ring-offset-surface hover:bg-surface-sunken'
                            : 'bg-surface-raised text-text hover:bg-surface-sunken'
                  )}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          {timeSlots && timeSlots.length > 0 && onTimeSelect && (
            <div className="mt-4 pt-3.5 border-t border-border/70 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[12px] leading-[16px] font-medium text-muted">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Select Time</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {timeSlots.map((slot) => {
                  const activeSlot = selectedTime === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        onTimeSelect(slot);
                        setOpen(false);
                      }}
                      className={clsx(
                        'h-9 px-4 rounded-pill text-[13px] font-medium tabular-nums transition-all duration-150 ease-out active:scale-[0.97]',
                        activeSlot
                          ? 'bg-brand text-brand-contrast'
                          : 'bg-surface-raised text-text border border-border/70 hover:bg-surface-sunken'
                      )}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
