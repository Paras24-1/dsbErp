'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

export type UserRole = 'owner' | 'manager' | 'staff' | 'contractor' | 'cutting_master' | 'warehouse' | null;

export interface AuthUser {
  id?: string;
  name: string;
  email?: string;
  role: 'owner' | 'manager' | 'staff' | 'contractor' | 'cutting_master' | 'warehouse';
  title: string;
  contractorId?: string;
  contractorName?: string;
  canEdit: boolean;
  canDelete: boolean;
  canPay: boolean;
  allowedSections?: string[];
  loginTime: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  role: UserRole;
  user: AuthUser | null;
  canEdit: boolean;
  canDelete: boolean;
  canPay: boolean;
  loginWithPin: (pin: string) => Promise<{ success: boolean; error?: string; role?: UserRole }>;
  loginWithCredentials: (email: string, password: string) => Promise<{ success: boolean; error?: string; role?: UserRole }>;
  logout: () => Promise<void>;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'jobwork_erp_auth_session';
const LAST_ACTIVITY_KEY = 'jobwork_erp_last_activity';
const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [idleLogoutNotice, setIdleLogoutNotice] = useState(false);
  const userRef = useRef<AuthUser | null>(null);
  userRef.current = user;

  useEffect(() => {
    let active = true;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}

    fetch('/api/production/auth', { method: 'GET', cache: 'no-store', credentials: 'same-origin' })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json?.authenticated && json.user) {
          setUser({
            ...json.user,
            canEdit: json.user.role === 'owner' ? true : Boolean(json.user.canEdit),
            canDelete: json.user.role === 'owner' ? true : Boolean(json.user.canDelete),
            canPay: json.user.role === 'owner' ? true : Boolean(json.user.canPay),
          });
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    if (typeof window === 'undefined') return () => { active = false; };
    const origFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.startsWith('/api/production/')) {
        const current = userRef.current;
        if (current?.name) {
          const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
          if (!headers.has('x-erp-user')) {
            headers.set(
              'x-erp-user',
              encodeURIComponent(JSON.stringify({ id: current.id || '', name: current.name, role: current.role || 'staff' }))
            );
          }
          return origFetch(input, { ...init, headers });
        }
      }
      return origFetch(input, init);
    };
    return () => {
      active = false;
      window.fetch = origFetch;
    };
  }, []);

  const loginWithPin = async (
    pin: string
  ): Promise<{ success: boolean; error?: string; role?: UserRole }> => {
    const cleanPin = pin.trim();
    try {
      const res = await fetch('/api/production/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ pin: cleanPin }),
      });
      const json = await res.json();
      if (json.success && json.user) {
        setIdleLogoutNotice(false);
        try {
          localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
        } catch {}
        setUser(json.user);
        return { success: true, role: json.user.role };
      }
      return { success: false, error: json.error || 'Invalid PIN code' };
    } catch {
      return { success: false, error: 'Connection error while verifying PIN' };
    }
  };

  const loginWithCredentials = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string; role?: UserRole }> => {
    try {
      const res = await fetch('/api/production/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = await res.json();
      if (json.success && json.user) {
        setIdleLogoutNotice(false);
        try {
          localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
        } catch {}
        setUser(json.user);
        return { success: true, role: json.user.role };
      }
      return { success: false, error: json.error || 'Invalid email or password' };
    } catch {
      return { success: false, error: 'Connection error while signing in' };
    }
  };

  const logout = async () => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LAST_ACTIVITY_KEY);
      await fetch('/api/production/auth', { method: 'DELETE', credentials: 'same-origin' });
    } catch (e) {
      console.error(e);
    }
  };

  // Auto sign-out after 5 minutes of inactivity
  useEffect(() => {
    if (!user || typeof window === 'undefined') return;

    let lastActivity = Date.now();
    try {
      const saved = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
      if (saved && !Number.isNaN(saved) && Date.now() - saved < INACTIVITY_TIMEOUT_MS) {
        lastActivity = saved;
      } else {
        localStorage.setItem(LAST_ACTIVITY_KEY, String(lastActivity));
      }
    } catch {}

    let timer: ReturnType<typeof setTimeout> | null = null;
    let loggingOut = false;

    const triggerAutoLogout = () => {
      if (loggingOut) return;
      loggingOut = true;
      setIdleLogoutNotice(true);
      setUser(null);
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(LAST_ACTIVITY_KEY);
      } catch {}
      fetch('/api/production/auth', { method: 'DELETE', credentials: 'same-origin' }).catch(() => {});
    };

    const scheduleCheck = () => {
      if (timer) clearTimeout(timer);
      const elapsed = Date.now() - lastActivity;
      const remaining = INACTIVITY_TIMEOUT_MS - elapsed;
      if (remaining <= 0) {
        triggerAutoLogout();
        return;
      }
      timer = setTimeout(scheduleCheck, Math.min(remaining + 250, INACTIVITY_TIMEOUT_MS));
    };

    const recordActivity = () => {
      const now = Date.now();
      // Check if already expired before updating (e.g. after device wake)
      if (now - lastActivity >= INACTIVITY_TIMEOUT_MS) {
        triggerAutoLogout();
        return;
      }
      // Throttle localStorage writes to once per second
      if (now - lastActivity >= 1000) {
        lastActivity = now;
        try {
          localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
        } catch {}
      } else {
        lastActivity = now;
      }
      scheduleCheck();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        try {
          const saved = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
          if (saved && !Number.isNaN(saved)) lastActivity = Math.max(lastActivity, saved);
        } catch {}
        if (Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS) {
          triggerAutoLogout();
        } else {
          scheduleCheck();
        }
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === LAST_ACTIVITY_KEY && e.newValue) {
        const synced = Number(e.newValue);
        if (synced && !Number.isNaN(synced)) {
          lastActivity = synced;
          scheduleCheck();
        }
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click',
    ];
    events.forEach((ev) => window.addEventListener(ev, recordActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('storage', handleStorage);
    scheduleCheck();

    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, recordActivity));
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('storage', handleStorage);
    };
  }, [user]);

  const isAuthenticated = !!user;
  const role: UserRole = user?.role || null;
  const canEdit = role === 'owner' ? true : Boolean(user?.canEdit);
  const canDelete = role === 'owner' ? true : Boolean(user?.canDelete);
  const canPay = role === 'owner' ? true : Boolean(user?.canPay);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        role,
        user,
        canEdit,
        canDelete,
        canPay,
        loginWithPin,
        loginWithCredentials,
        logout,
        isAuthModalOpen,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
      }}
    >
      {idleLogoutNotice && !user && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] max-w-sm w-[92vw] px-4 py-3 rounded-2xl bg-amber-500 text-slate-950 text-xs font-bold shadow-2xl flex items-center justify-between gap-3"
        >
          <span>Session expired after 5 min of inactivity. Please sign in again.</span>
          <button
            type="button"
            onClick={() => setIdleLogoutNotice(false)}
            className="px-2 py-0.5 rounded-lg bg-slate-950/15 hover:bg-slate-950/25 font-black"
          >
            OK
          </button>
        </div>
      )}
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
