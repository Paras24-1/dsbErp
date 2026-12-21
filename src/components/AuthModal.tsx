'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ShieldCheck, X, KeyRound, Mail, Eye, EyeOff, AlertTriangle } from 'lucide-react';

export default function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, loginWithPin, loginWithCredentials } = useAuth();
  const [loginMode, setLoginMode] = useState<'pin' | 'email'>('pin');
  const [pin, setPin] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const router = useRouter();

  if (!isAuthModalOpen) return null;

  const handleDigitClick = (digit: string) => {
    if (pin.length < 8) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setErrorMsg('');
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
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
      setPin('');
    } else {
      setErrorMsg('');
      setPin('');
      closeAuthModal();
      router.push('/production');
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
      } else {
        setEmailInput('');
        setPasswordInput('');
        closeAuthModal();
        router.push('/production');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-2xl relative">
        <button
          onClick={closeAuthModal}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-1.5 mb-5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mb-1">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-black">Sign In to ERP</h2>
          <p className="text-xs text-slate-400">
            Use your PIN or Email &amp; Password to sign in
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800 mb-4">
          <button
            type="button"
            onClick={() => {
              setLoginMode('pin');
              setErrorMsg('');
            }}
            className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              loginMode === 'pin' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            PIN
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('email');
              setErrorMsg('');
            }}
            className={`py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              loginMode === 'email' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Email
          </button>
        </div>

        {loginMode === 'pin' ? (
          <>
            <div className="flex justify-center flex-wrap gap-2 mb-4">
              {Array.from({ length: Math.max(4, pin.length) }).map((_, idx) => (
                <div
                  key={idx}
                  className={`w-10 h-12 rounded-xl border-2 flex items-center justify-center text-xl font-mono font-bold transition-all ${
                    pin.length > idx
                      ? 'border-amber-500 bg-amber-500/20 text-amber-400 scale-105'
                      : 'border-slate-800 bg-slate-950 text-slate-600'
                  }`}
                >
                  {pin.length > idx ? '●' : ''}
                </div>
              ))}
            </div>

            {errorMsg && (
              <p className="text-center text-xs text-rose-400 font-semibold mb-3 flex items-center justify-center space-x-1">
                <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                <span>{errorMsg}</span>
              </p>
            )}

            <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto mb-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  onClick={() => handleDigitClick(digit)}
                  className="h-10 rounded-xl bg-slate-950 hover:bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-slate-800 text-base font-bold text-slate-200 transition"
                >
                  {digit}
                </button>
              ))}
              <button
                onClick={handleClear}
                className="h-10 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-[10px] font-bold text-slate-400 transition"
              >
                CLR
              </button>
              <button
                onClick={() => handleDigitClick('0')}
                className="h-10 rounded-xl bg-slate-950 hover:bg-slate-800 active:bg-amber-500 active:text-slate-950 border border-slate-800 text-base font-bold text-slate-200 transition"
              >
                0
              </button>
              <button
                onClick={handleBackspace}
                className="h-10 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-[10px] font-bold text-slate-400 transition"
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
              className="w-full max-w-[240px] mx-auto block py-2.5 mt-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition disabled:opacity-40"
            >
              {isLoggingIn ? 'Verifying…' : 'Unlock with PIN'}
            </button>
          </>
        ) : (
          <form onSubmit={handleEmailLogin} className="space-y-3">
            <div>
              <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1 block">
                Email Address
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="user@company.com"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 outline-none text-sm text-white placeholder-slate-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1 block">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3 py-2 pr-9 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 outline-none text-sm text-white placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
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
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition disabled:opacity-60"
            >
              {isLoggingIn ? 'Signing In…' : 'Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
