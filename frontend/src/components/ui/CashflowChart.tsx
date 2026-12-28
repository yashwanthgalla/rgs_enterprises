import { useState } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { Card } from './Card';

interface Month {
  month: string;
  monthLabel: string;
  revenue: number;
  expenses: number;
}

const series = [
  { key: 'revenue', label: 'Rent collected', color: 'var(--chart-1)' },
  { key: 'expenses', label: 'Operating bills', color: 'var(--chart-5)' },
] as const;

export function CashflowChart({ months, loading, error }: {
  months: Month[];
  loading: boolean;
  error: boolean;
}) {
  const { formatCurrency, settings } = useSettings();
  const [selected, setSelected] = useState<number>();
  const [range, setRange] = useState(6);
  const data = months.slice(-range);
  const peak = Math.max(0, ...data.flatMap(m => [m.revenue, m.expenses]));
  const unit = 10 ** Math.floor(Math.log10(peak || 1) - 1);
  const step = Math.ceil(peak / (4 * unit)) * unit || 1;
  const current = data[selected ?? data.length - 1];
  const x = (i: number) => i * 500 / Math.max(1, data.length - 1);
  const y = (amount: number) => 160 - 160 * amount / (4 * step);

  return (
    <Card padded className="min-w-0 lg:col-span-7">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[19px]">Cash flow</h2>
        <div role="group" aria-label="Cash flow period" className="flex p-[3px] bg-surface-sunken rounded-[10px]">
          {[3, 6].map(n => (
            <button key={n} type="button" aria-pressed={range === n}
              className="text-xs px-2.5 h-7 rounded-[8px] text-muted aria-pressed:bg-surface-raised aria-pressed:text-text aria-pressed:shadow-sm"
              onClick={() => { setSelected(undefined); setRange(n); }}>{n}M</button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-[12px] text-muted">
        {series.map(s => <span key={s.key} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />{s.label}
        </span>)}
      </div>
      {error || !peak ? (
        <div className="h-[210px] flex items-center text-center justify-center text-muted text-[13px]">
          {error ? 'Cash flow could not be loaded.' : loading ? 'Loading cash flow…' : 'No rent payments or bills recorded for this period.'}
        </div>
      ) : (
        <div className="relative h-[160px] ml-12 mr-3 mt-7 mb-7">
          {[0, 1, 2, 3, 4].map(tick => (
            <div key={tick} style={{ bottom: tick * 25 + '%' }}
              className="absolute w-full border-t border-dashed border-border">
              <span className="absolute right-full -translate-y-1/2 pr-3 whitespace-nowrap text-[11px] text-muted tabular-nums">
                {settings.currency}{(tick * step).toLocaleString('en-IN', { notation: 'compact', maximumFractionDigits: 1 })}
              </span>
            </div>
          ))}
          <svg viewBox="0 0 500 160" className="absolute w-full h-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
            {series.map(s => {
              const path = data.map((m, i) => {
                if (!i) return 'M0 ' + y(m[s.key]);
                const mid = (x(i - 1) + x(i)) / 2;
                return ['C', mid, y(data[i - 1][s.key]), mid, y(m[s.key]), x(i), y(m[s.key])].join(' ');
              }).join(' ');
              return (
                <g key={s.key}>
                  <defs>
                    <linearGradient id={s.key} x2="0" y2="1">
                      <stop stopColor={s.color} stopOpacity=".23" />
                      <stop offset="1" stopColor={s.color} stopOpacity=".01" />
                    </linearGradient>
                  </defs>
                  <path d={path + ' L500 160 H0 Z'} fill={'url(#' + s.key + ')'} />
                  <path d={path} fill="none" stroke={s.color} strokeWidth="2.6" vectorEffect="non-scaling-stroke" />
                </g>
              );
            })}
          </svg>
          {data.map((m, i) => (
            <button key={m.month} type="button" onFocus={() => setSelected(i)} onClick={() => setSelected(i)}
              onMouseEnter={() => setSelected(i)} onMouseLeave={() => setSelected(undefined)} onBlur={() => setSelected(undefined)}
              aria-label={m.monthLabel + ', rent collected ' + formatCurrency(m.revenue) + ', bills ' + formatCurrency(m.expenses)}
              className="absolute top-0 h-full w-9 -translate-x-1/2"
              style={{ left: x(i) / 5 + '%' }}>
              {series.map(s => (
                <span key={s.key} style={{ top: y(m[s.key]) / 1.6 + '%', backgroundColor: s.color }}
                  className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-surface" />
              ))}
              <span className="absolute top-full mt-3 left-1/2 -translate-x-1/2 text-[11px] text-muted">{m.monthLabel.split(' ')[0]}</span>
            </button>
          ))}
          {selected !== undefined && current && (
            <div role="tooltip" className="absolute top-0 bg-surface-raised shadow-pop p-3 rounded-md text-xs pointer-events-none"
              style={selected < data.length / 2 ? {right: 0} : {left: 0}}>
              <strong>{current.monthLabel}</strong>
              {series.map(s => <p className="mt-1" key={s.key}>{s.label} {formatCurrency(current[s.key])}</p>)}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
