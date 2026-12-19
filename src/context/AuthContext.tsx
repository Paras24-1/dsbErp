'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type UserRole = 'owner' | 'manager' | 'staff' | 'contractor' | null;

export interface AuthUser {
  id?: string;
  name: string;
  email?: string;
  role: 'owner' | 'manager' | 'staff' | 'contractor';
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
  role: UserRole;
  user: AuthUser | null;
  canEdit: boolean;
  canDelete: boolean;
  canPay: boolean;
  loginWithPin: (pin: string) => Promise<{ success: boolean; error?: string; role?: UserRole }>;
  loginWithCredentials: (email: string, password: string) => Promise<{ success: boolean; error?: string; role?: UserRole }>;
  logout: () => void;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'jobwork_erp_auth_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && (parsed.role === 'owner' || parsed.role === 'manager' || parsed.role === 'staff' || parsed.role === 'contractor')) {
          setUser({
            ...parsed,
            canEdit: parsed.role === 'owner' ? true : Boolean(parsed.canEdit),
            canDelete: parsed.role === 'owner' ? true : Boolean(parsed.canDelete),
            canPay: parsed.role === 'owner' ? true : Boolean(parsed.canPay),
          });
        }
      }
    } catch (e) {
      console.error('Error reading auth state from localStorage:', e);
    }

    if (typeof window === 'undefined') return;
    const origFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (urlStr.startsWith('/api/production/')) {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.name) {
              const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
              if (!headers.has('x-erp-user')) {
                headers.set(
                  'x-erp-user',
                  encodeURIComponent(JSON.stringify({ id: parsed.id || '', name: parsed.name, role: parsed.role || 'staff' }))
                );
              }
              return origFetch(input, { ...init, headers });
            }
          }
        } catch {
          // ignore
        }
      }
      return origFetch(input, init);
    };
    return () => {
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
        body: JSON.stringify({ pin: cleanPin }),
      });
      const json = await res.json();
      if (json.success && json.user) {
        setUser(json.user);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(json.user));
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
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = await res.json();
      if (json.success && json.user) {
        setUser(json.user);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(json.user));
        return { success: true, role: json.user.role };
      }
      return { success: false, error: json.error || 'Invalid email or password' };
    } catch {
      return { success: false, error: 'Connection error while signing in' };
    }
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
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
