import React, { createContext, useContext } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

type TableDensity = 'comfortable' | 'compact';

const TableDensityContext = createContext<TableDensity>('comfortable');

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  density?: TableDensity;
}

export const Table: React.FC<TableProps> = ({
  density = 'comfortable',
  className,
  children,
  ...props
}) => (
  <TableDensityContext.Provider value={density}>
    <div className="w-full overflow-x-auto rounded-lg border border-border-ink bg-surface-raised">
      <table
        className={twMerge(clsx('w-full border-collapse text-left text-[14px] leading-[22px] text-text', className))}
        {...props}
      >
        {children}
      </table>
    </div>
  </TableDensityContext.Provider>
);

export const TableHeader: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  ...props
}) => (
  <thead
    className={twMerge(clsx('sticky top-0 z-10 bg-surface-sunken border-b border-border-ink', className))}
    {...props}
  />
);

export const TableBody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  ...props
}) => <tbody className={twMerge(clsx('divide-y divide-border-ink/20', className))} {...props} />;

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  className,
  ...props
}) => {
  const density = useContext(TableDensityContext);
  return (
    <tr
      className={twMerge(
        clsx(
          'transition-colors duration-150 ease-out hover:bg-surface-raised',
          density === 'compact' ? 'h-11' : 'h-[52px]',
          className
        )
      )}
      {...props}
    />
  );
};

export const TableHead: React.FC<React.ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }> = ({
  numeric = false,
  className,
  ...props
}) => (
  <th
    className={twMerge(
      clsx(
        'h-11 px-4 text-[12px] leading-[16px] font-medium uppercase tracking-wider text-muted whitespace-nowrap',
        numeric && 'text-right',
        className
      )
    )}
    {...props}
  />
);

export const TableCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }> = ({
  numeric = false,
  className,
  ...props
}) => {
  const density = useContext(TableDensityContext);
  return (
    <td
      className={twMerge(
        clsx(
          'px-4 align-middle text-[14px] leading-[22px] text-text font-normal',
          density === 'compact' ? 'py-2.5' : 'py-3',
          numeric && 'tabular-nums text-right font-medium',
          className
        )
      )}
      {...props}
    />
  );
};

export const TableEmpty: React.FC<{
  colSpan: number;
  title: string;
  description?: string;
  icon?: React.ReactNode;
}> = ({ colSpan, title, description, icon }) => (
  <tr>
    <td colSpan={colSpan} className="px-4 py-12 text-center">
      <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
        {icon && <div className="text-muted">{icon}</div>}
        <p className="text-[14px] leading-[22px] font-medium text-text">{title}</p>
        {description && <p className="text-[13px] leading-[18px] text-muted">{description}</p>}
      </div>
    </td>
  </tr>
);
