import React from 'react';
import { Loader2 } from 'lucide-react';

export const PageLoader: React.FC<{ label?: string; variant?: 'cards' | 'table' | 'spinner' }> = ({
  label = 'Loading...',
  variant = 'cards',
}) => {
  if (variant === 'spinner') {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
        <span className="text-sm">{label}</span>
      </div>
    );
  }

  return (
    <div className="space-y-5" aria-label={label}>
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-48 rounded-lg bg-slate-200/80 animate-pulse" />
          <div className="h-4 w-72 rounded-md bg-slate-200/60 animate-pulse" />
        </div>
        <div className="h-9 w-28 rounded-lg bg-slate-200/70 animate-pulse" />
      </div>

      {variant === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-24 rounded bg-slate-200/80 animate-pulse" />
                <div className="h-7 w-7 rounded-lg bg-slate-200/70 animate-pulse" />
              </div>
              <div className="h-7 w-16 rounded bg-slate-200/90 animate-pulse" />
              <div className="h-3 w-28 rounded bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm divide-y divide-slate-100">
        {[1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="px-5 py-3.5 flex items-center justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <div className="h-4 w-1/3 rounded bg-slate-200/80 animate-pulse" />
              <div className="h-3 w-1/4 rounded bg-slate-100 animate-pulse" />
            </div>
            <div className="h-6 w-20 rounded-full bg-slate-200/70 animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-2xs">
    {icon && <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-500">{icon}</div>}
    <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
    <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
