// src/components/AuthModal.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  User,
  Lock,
  ShieldCheck,
  Loader2,
  LogIn,
  UserPlus,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import type { StandProfile } from '@/lib/huntEngine';

export interface AuthUser {
  id: number;
  username: string;
  isAdmin?: boolean;
}

interface AuthModalProps {
  isOpen: boolean;
  guestStands: StandProfile[];
  guestActiveStandId: string;
  onClose: () => void;
  onAuthSuccess: (
    user: AuthUser,
    initialStands?: StandProfile[],
    initialActiveStandId?: string
  ) => void;
}

interface PasswordResetState {
  username: string;
  isFirstAdminSetup: boolean;
}

export function AuthModal({
  isOpen,
  guestStands,
  guestActiveStandId,
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [websiteHoneypot, setWebsiteHoneypot] = useState<string>('');
  const formLoadedAtRef = useRef<number>(0);
  const [importGuestStands, setImportGuestStands] = useState<boolean>(true);
  const [resetFlow, setResetFlow] = useState<PasswordResetState | null>(null);
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && mode === 'register') {
      formLoadedAtRef.current = Date.now();
    }
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const resetForm = () => {
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setWebsiteHoneypot('');
    formLoadedAtRef.current = Date.now();
    setResetFlow(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setError(null);
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setWebsiteHoneypot('');
    formLoadedAtRef.current = Date.now();
    setResetFlow(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setError(null);
  };

  const notifyAuthChanged = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('wt-auth-changed'));
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetFlow) return;
    setError(null);

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: resetFlow.username,
          newPassword,
        }),
      });

      const data = (await res.json()) as {
        user?: AuthUser;
        error?: string;
      };

      if (!res.ok || !data.user) {
        setError(data.error || 'Unable to set new password. Please try again.');
        return;
      }

      resetForm();
      notifyAuthChanged();
      onAuthSuccess(data.user);
    } catch {
      setError('Network error while contacting server. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError('Please enter a username.');
      return;
    }

    if (mode === 'register') {
      if (trimmedUsername.toLowerCase() === 'admin') {
        setError('The username "admin" is reserved and cannot be registered.');
        return;
      }
      if (!/^[a-zA-Z0-9_-]{3,24}$/.test(trimmedUsername)) {
        setError('Username must be 3–24 characters (letters, numbers, underscores, or hyphens).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? {
              username: trimmedUsername,
              password,
              website: websiteHoneypot,
              formLoadedAt: formLoadedAtRef.current || undefined,
              guestStands: importGuestStands ? guestStands : undefined,
              activeStandId: importGuestStands ? guestActiveStandId : undefined,
            }
          : {
              username: trimmedUsername,
              password,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        status?: string;
        username?: string;
        isFirstAdminSetup?: boolean;
        user?: AuthUser;
        stands?: StandProfile[];
        activeStandId?: string;
        error?: string;
      };

      if (res.ok && data.status === 'PASSWORD_RESET_REQUIRED' && data.username) {
        setResetFlow({
          username: data.username,
          isFirstAdminSetup: Boolean(data.isFirstAdminSetup),
        });
        setPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setError(null);
        return;
      }

      if (!res.ok || !data.user) {
        setError(data.error || 'Authentication failed. Please try again.');
        return;
      }

      resetForm();
      notifyAuthChanged();
      onAuthSuccess(data.user, data.stands, data.activeStandId);
    } catch {
      setError('Network error while contacting server. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md max-h-[92dvh] bg-stone-900 border-t sm:border border-stone-700 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-stone-800 bg-stone-950/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {resetFlow ? (
              <KeyRound className="w-5 h-5 text-amber-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <h2 id="auth-modal-title" className="text-base sm:text-lg font-bold text-white truncate">
              {resetFlow
                ? 'Set New Password'
                : mode === 'login'
                ? 'Sign In to Your Stands'
                : 'Create Hunter Account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
          {resetFlow ? (
            <>
              <div className="rounded-lg bg-amber-950/40 border border-amber-600/50 px-3.5 py-3 space-y-1">
                <p className="text-xs font-semibold text-amber-200">
                  Account: <span className="font-mono text-white">@{resetFlow.username}</span>
                </p>
                <p className="text-xs text-amber-100/90 leading-relaxed">
                  {resetFlow.isFirstAdminSetup
                    ? 'Welcome, Admin — create your administrator password to activate your account.'
                    : 'An administrator reset your password. Please set a new password to continue.'}
                </p>
              </div>

              {error && (
                <div className="text-xs bg-rose-950/60 border border-rose-500/70 text-rose-200 px-3 py-2.5 rounded-lg leading-snug">
                  {error}
                </div>
              )}

              <form onSubmit={(e) => void handlePasswordResetSubmit(e)} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="auth-new-password"
                    className="block text-xs font-medium text-stone-300 mb-1"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-new-password"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-confirm-new-password"
                    className="block text-xs font-medium text-stone-300 mb-1"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-confirm-new-password"
                      type="password"
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-bold px-4 py-2.5 transition-colors"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving Password...
                    </>
                  ) : (
                    'Set Password & Sign In'
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setResetFlow(null);
                    setNewPassword('');
                    setConfirmNewPassword('');
                    setError(null);
                  }}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-stone-400 hover:text-stone-200 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Sign In
                </button>
              </form>
            </>
          ) : (
            <>
              {/* Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-950 border border-stone-800">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Create Account
                </button>
              </div>

              <p className="text-xs text-stone-400 leading-relaxed bg-stone-950/60 border border-stone-800/80 rounded-lg px-3 py-2.5">
                {mode === 'login'
                  ? 'Sign in with your username and password. First-time admin setup or admin-reset account? Enter your username and tap Sign In.'
                  : 'No email or personal info required — used only to sync your hunting stands across devices.'}
              </p>

              {error && (
                <div className="text-xs bg-rose-950/60 border border-rose-500/70 text-rose-200 px-3 py-2.5 rounded-lg leading-snug">
                  {error}
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                {mode === 'register' && (
                  <div
                    aria-hidden="true"
                    className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
                  >
                    <label htmlFor="auth-website">Website</label>
                    <input
                      id="auth-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={websiteHoneypot}
                      onChange={(e) => setWebsiteHoneypot(e.target.value)}
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-xs font-medium text-stone-300 mb-1"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g., livingston_hunter"
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-stone-300 mb-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type="password"
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
                    />
                  </div>
                </div>

                {mode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-confirm-password"
                        className="block text-xs font-medium text-stone-300 mb-1"
                      >
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-confirm-password"
                          type="password"
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-stone-950/60 border border-stone-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={importGuestStands}
                        onChange={(e) => setImportGuestStands(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-stone-600 bg-stone-900 accent-emerald-500"
                      />
                      <span className="text-xs text-stone-300 leading-snug">
                        Import my current guest stands ({guestStands.length}) into my new account
                      </span>
                    </label>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-bold px-4 py-2.5 transition-colors"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {mode === 'login' ? 'Signing In...' : 'Creating Account...'}
                    </>
                  ) : mode === 'login' ? (
                    'Sign In'
                  ) : (
                    'Create Account & Sync Stands'
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
