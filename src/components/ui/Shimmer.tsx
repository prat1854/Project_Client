import React from 'react';

export const Shimmer: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`shimmer-bg rounded-md ${className}`} />
);

export const ShimmerPageSkeleton: React.FC<{ variant?: 'cards' | 'table' }> = ({
  variant = 'cards',
}) => (
  <div className="space-y-5 animate-tab-enter">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-2">
        <Shimmer className="h-7 w-52 rounded-lg" />
        <Shimmer className="h-4 w-80" />
      </div>
      <Shimmer className="h-9 w-32 rounded-lg" />
    </div>

    {variant === 'cards' && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <Shimmer className="h-3.5 w-20" />
              <Shimmer className="h-7 w-7 rounded-lg" />
            </div>
            <Shimmer className="h-7 w-14" />
            <Shimmer className="h-3 w-28" />
          </div>
        ))}
      </div>
    )}

    <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm divide-y divide-slate-100">
      {[1, 2, 3, 4, 5].map((row) => (
        <div key={row} className="px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <Shimmer className="h-4 w-1/3" />
            <Shimmer className="h-3 w-1/4" />
          </div>
          <Shimmer className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  </div>
);
