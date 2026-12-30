'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { COMPANY_INFO } from '@/data/company';
import { 
  Lock, 
  Unlock, 
  ShieldAlert, 
  ShieldCheck, 
  KeyRound, 
  Factory, 
  Truck, 
  Settings, 
  ArrowLeft, 
  LogOut, 
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Eye,
  EyeOff
} from 'lucide-react';

interface ErpGateProps {
  children: React.ReactNode;
  requiredRole?: 'owner' | 'manager';
  disallowContractor?: boolean;
  pageTitle: string;
  pageSubtitle?: string;
}

export default function ErpGate({
  children,
  requiredRole = 'manager',
  disallowContractor = false,
  pageTitle,
  pageSubtitle
}: ErpGateProps) {
  const { isAuthenticated, isLoading, role, user, loginWithPin, loginWithCredentials, logout } = useAuth();
  const [loginMode, setLoginMode] = useState<'pin' | 'email'>('pin');
  const [pin, setPin] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shake, setShake] = useState(false);

  const handleDigitClick = (digit: string) => {
    if (pin.length < 8) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setErrorMsg('');
    }
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
    setErrorMsg('');
  };

  const handleClear = () => {
    setPin('');
    setErrorMsg('');
  };

  const attemptLogin = async (pinToTest: string) => {
    const res = await loginWithPin(pinToTest);
    if (!res.success) {
      setErrorMsg(res.error || 'Invalid PIN code');
      setShake(true);
      setTimeout(() => setShake(false), 500);
      setPin('');
    } else {
      setErrorMsg('');
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput) {
      setErrorMsg('Enter both email and password');
      return;
    }
    setIsLoggingIn(true);
    setErrorMsg('');
    try {
      const res = await loginWithCredentials(emailInput, passwordInput);
      if (!res.success) {
        setErrorMsg(res.error || 'Invalid email or password');
        setShake(true);
        setTimeout(() => setShake(false), 500);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Wait for server-side session verification before showing login screen
  if (isLoading) {
    return (
      <div className="min-h-[85vh] bg-slate-900 text-white flex flex-col items-center justify-center p-6">
        <div className="w-10 h-10 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-400">Verifying session…</p>
      </div>
    );
  }

  // If not authenticated, render the secure ERP Access Gate
  if (!isAuthenticated) {
    return (
      <div className="min-h-[85vh] bg-slate-900 text-white flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-slate-950/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md relative overflow-hidden">
          {/* Top Amber Accents */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />

          {/* Header */}
          <div className="text-center space-y-2 mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mb-2">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div className="flex items-center justify-center space-x-2">
              <span className="text-xs font-black uppercase tracking-widest text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                User Sign In
              </span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              JOBWORK ERP
            </h1>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Garment Job-Work Lots, Contractors, Day Book, Payments &amp; Product Master
            </p>
          </div>

          {/* Target Section Notice */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 mb-6 flex items-center space-x-3 text-xs text-slate-300">
            <Factory className="w-5 h-5 text-amber-400 flex-shrink-0" />
            <div>
              <p className="font-bold text-white">Requested: {pageTitle}</p>
              <p className="text-[11px] text-slate-400">{pageSubtitle || 'Restricted internal module'}</p>
            </div>
          </div>

          {/* Login Mode Switcher: PIN vs Email & Password */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 mb-5">
            <button
              type="button"
              onClick={() => {
                setLoginMode('pin');
                setErrorMsg('');
              }}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                loginMode === 'pin'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              PIN Login
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode('email');
                setErrorMsg('');
              }}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                loginMode === 'email'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Email &amp; Password
            </button>
          </div>

          {loginMode === 'pin' ? (
            <>
              {/* PIN Input Display */}
              <div className={`mb-6 ${shake ? 'animate-bounce' : ''}`}>
                <div className="flex justify-center flex-wrap gap-2.5 mb-2">
                  {Array.from({ length: Math.max(4, pin.length) }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`w-11 h-14 rounded-xl border-2 flex items-center justify-center text-2xl font-mono font-bold transition-all ${
                        pin.length > idx
                          ? 'border-amber-500 bg-amber-500/20 text-amber-400 scale-105'
                          : 'border-slate-800 bg-slate-900/60 text-slate-600'
                      }`}
                    >
                      {pin.length > idx ? '●' : ''}
                    </div>
                  ))}
                </div>

                {errorMsg && (
                  <p className="text-center text-xs text-rose-400 font-semibold mt-2 flex items-center justify-center space-x-1">
                    <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                    <span>{errorMsg}</span>
                  </p>
                )}
              </div>

              {/* Numeric Keypad */}
              <div className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto mb-6">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <button
                    key={digit}
                    onClick={() => handleDigitClick(digit)}
                    className="h-12 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-slate-800 text-lg font-bold text-slate-200 transition"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  onClick={handleClear}
                  className="h-12 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-400 transition"
                >
                  CLEAR
                </button>
                <button
                  onClick={() => handleDigitClick('0')}
                  className="h-12 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-slate-800 text-lg font-bold text-slate-200 transition"
                >
                  0
                </button>
                <button
                  onClick={handleBackspace}
                  className="h-12 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-400 transition"
                >
                  ⌫
                </button>
              </div>
              <button
                type="button"
                disabled={pin.length < 4 || isLoggingIn}
                onClick={async () => {
                  setIsLoggingIn(true);
                  try {
                    await attemptLogin(pin);
                  } finally {
                    setIsLoggingIn(false);
                  }
                }}
                className="w-full max-w-[280px] mx-auto block py-3 mb-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition disabled:opacity-40"
              >
                {isLoggingIn ? 'Verifying…' : 'Unlock with PIN'}
              </button>
            </>
          ) : (
            <form onSubmit={handleEmailLogin} className={`space-y-4 mb-6 ${shake ? 'animate-bounce' : ''}`}>
              <div>
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5 block">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="manager@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 focus:border-amber-500 outline-none text-sm text-white placeholder-slate-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5 block">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-900 border border-slate-800 focus:border-amber-500 outline-none text-sm text-white placeholder-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {errorMsg && (
                <p className="text-center text-xs text-rose-400 font-semibold flex items-center justify-center space-x-1">
                  <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                  <span>{errorMsg}</span>
                </p>
              )}
              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition disabled:opacity-60"
              >
                {isLoggingIn ? 'Signing In…' : 'Sign In with Email'}
              </button>
            </form>
          )}

          {/* Back to Public Showroom */}
          <div className="mt-6 text-center">
            <Link
              href="/"
              className="inline-flex items-center text-xs text-slate-500 hover:text-slate-300 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" />
              <span>Return to Public Wholesale Showroom</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // If authenticated as a contractor and this module disallows contractor access (e.g. Dispatch & Sales)
  if (disallowContractor && role === 'contractor') {
    return (
      <div className="min-h-[70vh] bg-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-slate-900">Staff Access Required</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            You are signed in as <strong>{user?.name}</strong> (Job-Work Contractor, View Only).
            Sales, Dispatch &amp; Party Accounts are restricted to internal staff and management.
          </p>
          <Link
            href="/production"
            className="inline-block w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl text-xs transition"
          >
            Return to My Contractor Portal
          </Link>
        </div>
      </div>
    );
  }

  // If authenticated but role lacks required permission (e.g. manager visiting owner-only admin)
  if (requiredRole === 'owner' && role !== 'owner') {
    return (
      <div className="min-h-[70vh] bg-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-slate-900">Owner Access Required</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            You are currently logged in as <strong>{user?.name}</strong> ({user?.title}).
            This section contains business settings and financial configurations reserved strictly for the Business Owner.
          </p>
          <div className="pt-4 flex flex-col space-y-2">
            <button
              onClick={() => logout()}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl text-xs transition"
            >
              Sign Out &amp; Switch Account
            </button>
            <Link
              href="/production"
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2.5 rounded-xl text-xs transition"
            >
              Back to JOBWORK ERP
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // User is authenticated and authorized: render top ERP status bar + page contents
  return (
    <div>
      {/* Top ERP Operational Bar */}
      <aside aria-label="ERP Operational Status" className="bg-slate-950 text-white border-b border-slate-800 px-3 sm:px-4 py-1.5 sm:py-2 text-xs print:hidden">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 overflow-x-auto whitespace-nowrap">
          {/* User & Role Badge */}
          <div className="flex items-center space-x-2 flex-shrink-0">
            <div className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full ${role === 'owner' ? 'bg-amber-400' : 'bg-emerald-400'} animate-pulse`} />
            <span className="font-extrabold text-slate-200 text-[11px] sm:text-xs">
              {role === 'owner'
                ? '👑 OWNER'
                : role === 'contractor'
                ? '🧵 CONTRACTOR (VIEW ONLY)'
                : role === 'cutting_master'
                ? '✂️ CUTTING MASTER'
                : role === 'warehouse'
                ? '📦 WAREHOUSE'
                : '👔 MANAGER'}
            </span>
            <span className="text-slate-500 hidden sm:inline">•</span>
            <span className="text-slate-400 hidden sm:inline">{user?.name}</span>
          </div>

          {/* Quick Internal Navigation */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 flex-shrink-0">
            <Link
              href="/production"
              className={`px-2 sm:px-2.5 py-1 rounded-md font-bold transition flex items-center space-x-1 ${
                pageTitle.includes('Production') || pageTitle.includes('Job-Work')
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Factory className="w-3.5 h-3.5" />
              <span>Production</span>
            </Link>

            {role !== 'contractor' && role !== 'cutting_master' && role !== 'warehouse' && (
              <Link
                href="/dispatch"
                className={`px-2 sm:px-2.5 py-1 rounded-md font-bold transition flex items-center space-x-1 ${
                  pageTitle.includes('Dispatch') || pageTitle.includes('Accounts')
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Dispatch</span>
              </Link>
            )}

            {role === 'owner' && (
              <Link
                href="/admin"
                className={`px-2 sm:px-2.5 py-1 rounded-md font-bold transition flex items-center space-x-1 ${
                  pageTitle.includes('Admin')
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Owner Admin</span>
              </Link>
            )}
          </div>

          {/* Sign Out Button */}
          <div className="flex items-center space-x-2 flex-shrink-0">
            <button
              onClick={logout}
              className="flex items-center space-x-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 px-2.5 py-1 rounded-md font-bold transition"
              title="Sign out of your account"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Page Content */}
      {children}
    </div>
  );
}
