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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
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
      await fetch('/api/production/auth', { method: 'DELETE', credentials: 'same-origin' });
    } catch (e) {
      console.error(e);
    }
  };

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
