import React from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageLoader } from '../ui/Spinner';

interface ProtectedRouteProps {
  children: React.ReactNode;
  permission?: string;
  permissions?: string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  permission,
  permissions,
}) => {
  const { user, loading, hasPermission } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <PageLoader label="Verifying session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const requiredList = permissions ?? (permission ? [permission] : []);
  if (requiredList.length > 0 && !requiredList.some((code) => hasPermission(code))) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-4">
        <div className="rounded-full bg-rose-50 p-3 text-rose-600 mb-3">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">Access Restricted</h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          Your role ({user.role}) does not have the{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
            {requiredList.join(' or ')}
          </code>{' '}
          permission required to view this page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
