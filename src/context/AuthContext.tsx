'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type UserRole = 'owner' | 'manager' | null;

interface AuthUser {
  name: string;
  role: 'owner' | 'manager';
  title: string;
  pinUsed?: string;
  loginTime: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  role: UserRole;
  user: AuthUser | null;
  loginWithPin: (pin: string) => { success: boolean; error?: string; role?: UserRole };
  logout: () => void;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'dsb_erp_auth_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    // Check localStorage on mount
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && (parsed.role === 'owner' || parsed.role === 'manager')) {
          setUser(parsed);
        }
      }
    } catch (e) {
      console.error('Error reading auth state from localStorage:', e);
    } finally {
      setIsInitialized(true);
    }
  }, []);

  const loginWithPin = (pin: string): { success: boolean; error?: string; role?: UserRole } => {
    const cleanPin = pin.trim().toLowerCase();

    // Owner credentials (PIN 1984 or owner)
    if (cleanPin === '1984' || cleanPin === '8484' || cleanPin === 'owner' || cleanPin === 'dsbajaj') {
      const ownerUser: AuthUser = {
        name: 'Parveen Bajaj',
        role: 'owner',
        title: 'Managing Director & Owner',
        pinUsed: cleanPin,
        loginTime: new Date().toISOString()
      };
      setUser(ownerUser);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ownerUser));
      setIsAuthModalOpen(false);
      return { success: true, role: 'owner' };
    }

    // Manager credentials (PIN 2004 or 1234 or manager)
    if (cleanPin === '2004' || cleanPin === '1234' || cleanPin === 'manager' || cleanPin === 'dsbmanager') {
      const managerUser: AuthUser = {
        name: 'Factory Production Manager',
        role: 'manager',
        title: 'Operations & Dispatch Manager',
        pinUsed: cleanPin,
        loginTime: new Date().toISOString()
      };
      setUser(managerUser);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(managerUser));
      setIsAuthModalOpen(false);
      return { success: true, role: 'manager' };
    }

    return { 
      success: false, 
      error: 'Invalid PIN. Please enter authorized Owner PIN (1984) or Manager PIN (2004).' 
    };
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('Error removing auth state:', e);
    }
  };

  const openAuthModal = () => setIsAuthModalOpen(true);
  const closeAuthModal = () => setIsAuthModalOpen(false);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!user,
        role: user?.role || null,
        user,
        loginWithPin,
        logout,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal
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
