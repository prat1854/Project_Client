import React from 'react';
import { Loader2 } from 'lucide-react';

export const PageLoader: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-16 text-slate-500">
    <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
    <span className="text-sm">{label}</span>
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    {icon && <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-500">{icon}</div>}
    <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
    <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
