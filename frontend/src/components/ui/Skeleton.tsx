import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className, ...props }) => {
  return (
    <div
      className={twMerge(
        clsx('animate-pulse bg-surface-sunken rounded-md', className)
      )}
      {...props}
    />
  );
};

export const CardSkeleton: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <div
      className={twMerge(
        clsx(
          'p-6 lg:p-7 bg-surface rounded-xl shadow-card space-y-5 animate-pulse',
          className
        )
      )}
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-28 rounded-pill" />
        <Skeleton className="h-10 w-10 rounded-pill" />
      </div>
      <div className="space-y-3 mt-4">
        <Skeleton className="h-10 w-36 rounded-lg" />
        <Skeleton className="h-6 w-24 rounded-pill" />
      </div>
    </div>
  );
};

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({ rows = 5, cols = 4 }) => {
  return (
    <div className="bg-surface rounded-xl shadow-card p-6 lg:p-7 space-y-4 animate-pulse">
      <div className="flex items-center justify-between pb-4 border-b border-border/70">
        <Skeleton className="h-6 w-44 rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-pill" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-2.5 border-b border-border/60">
            {Array.from({ length: cols }).map((_, j) => (
              <Skeleton key={j} className="h-4 flex-1 rounded-pill" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export const PageSkeleton: React.FC = () => {
  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div className="space-y-2.5">
          <Skeleton className="h-10 w-56 rounded-lg" />
          <Skeleton className="h-4 w-72 rounded-pill" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-pill" />
          <Skeleton className="h-10 w-10 rounded-pill" />
          <Skeleton className="h-11 w-32 rounded-pill" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>

      <TableSkeleton rows={6} />
    </div>
  );
};
