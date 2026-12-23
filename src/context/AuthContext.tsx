import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../lib/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  allowSelfRegistration: boolean;
  hasPermission: (module: string, action: string) => boolean;
  hasAnyModulePermission: (module: string) => boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; jobTitle?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [allowSelfRegistration, setAllowSelfRegistration] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ user: User }>('/auth/me');
      setUser(res.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    apiFetch<{ allowSelfRegistration: boolean }>('/auth/config')
      .then((res) => setAllowSelfRegistration(res.allowSelfRegistration))
      .catch(() => {});
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    setUser(res.user);
  };

  const register = async (data: { name: string; email: string; password: string; jobTitle?: string }) => {
    const res = await apiFetch<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setStoredToken(res.token);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await apiFetch('/auth/logout', { method: 'POST' });
      }
    } catch {
      // ignore logout errors
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  };

  const hasPermission = useCallback(
    (module: string, action: string) => {
      if (!user || !user.permissions) return false;
      return user.permissions.includes(`${module}:${action}`);
    },
    [user]
  );

  const hasAnyModulePermission = useCallback(
    (module: string) => {
      if (!user || !user.permissions) return false;
      return user.permissions.some((p) => p.startsWith(`${module}:`));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        allowSelfRegistration,
        hasPermission,
        hasAnyModulePermission,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
