import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  apiFetch,
  clearTokens,
  getAccessToken,
  loginApi,
  logoutApi,
  subscribeLive,
} from '../lib/api';
import type { LiveEvent } from '../lib/api';
import type { AuthMe } from '../types';

interface AuthContextValue {
  user: AuthMe | null;
  loading: boolean;
  hasPermission: (code: string) => boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  lastLiveEvent: LiveEvent | null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastLiveEvent, setLastLiveEvent] = useState<LiveEvent | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<AuthMe>('/auth/me');
      setUser(me);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearTokens();
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!user) return;
    const stop = subscribeLive((ev) => {
      if (ev.type === 'change' && (ev.resource === 'ROLE' || ev.resource === 'USER')) {
        refreshUser();
      }
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        setLastLiveEvent({ ...ev });
      }, 300);
    });
    return () => {
      stop();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [user?.id, refreshUser]);

  const login = async (username: string, password: string) => {
    const me = await loginApi(username, password);
    setUser(me);
  };

  const logout = async () => {
    await logoutApi();
    setUser(null);
  };

  const hasPermission = useCallback(
    (code: string) => {
      if (!user) return false;
      if (user.level === 1) return true;
      return Boolean(user.permissions?.includes(code));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        hasPermission,
        login,
        logout,
        refreshUser,
        lastLiveEvent,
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
