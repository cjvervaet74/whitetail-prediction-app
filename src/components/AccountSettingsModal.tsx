// src/components/AccountSettingsModal.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { AuthUser } from './AuthModal';

interface AccountSettingsModalProps {
  isOpen: boolean;
  user: AuthUser | null;
  standCount: number;
  onClose: () => void;
  onAccountDeleted: () => void;
}

export function AccountSettingsModal({
  isOpen,
  user,
  standCount,
  onClose,
  onAccountDeleted,
}: AccountSettingsModalProps) {
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [confirmed, setConfirmed] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user) return null;

  const isAdmin = Boolean(user.isAdmin) || user.username.toLowerCase() === 'admin';

  const handleClose = () => {
    setCurrentPassword('');
    setConfirmed(false);
    setError(null);
    onClose();
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!confirmed) {
      setError('Please check the confirmation box before deleting your account.');
      return;
    }
    if (!currentPassword) {
      setError('Please enter your current password to confirm account deletion.');
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to delete account right now. Please try again.');
        return;
      }

      setCurrentPassword('');
      setConfirmed(false);
      setError(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('wt-auth-changed'));
      }
      onAccountDeleted();
    } catch {
      setError('Network error while contacting server. Please check your connection.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-settings-title"
    >
      <div className="w-full max-w-md max-h-[92dvh] bg-stone-900 border-t sm:border border-stone-700 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-stone-800 bg-stone-950/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <User className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2
              id="account-settings-title"
              className="text-base sm:text-lg font-bold text-white truncate"
            >
              Account Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close account settings"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5">
          {/* Account Summary */}
          <div className="rounded-xl bg-stone-950/75 border border-stone-800 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-400">Signed in as</span>
              <span className="font-mono font-bold text-emerald-300">@{user.username}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-400">Cloud-synced stands</span>
              <span className="font-mono font-bold text-white">{standCount}</span>
            </div>
            <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-stone-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Zero-PII account
              </span>
              <Link
                href="/privacy"
                onClick={handleClose}
                className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4 font-semibold"
              >
                Privacy Policy
              </Link>
            </div>
          </div>

          {/* Delete Account Danger Zone */}
          <div className="rounded-xl border border-rose-800/70 bg-rose-950/20 p-4 space-y-3.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-rose-200">Delete Account</h3>
                <p className="text-xs text-stone-300 leading-relaxed">
                  {isAdmin
                    ? 'The built-in administrator account cannot be self-deleted. Use the Admin Console to manage accounts and rotate your password.'
                    : 'Permanently delete your account, password hash, and all cloud-synced hunting stands from MI Whitetails. This action cannot be undone.'}
                </p>
              </div>
            </div>

            {!isAdmin && (
              <form onSubmit={(e) => void handleDeleteAccount(e)} className="space-y-3">
                {error && (
                  <div className="text-xs bg-rose-950/80 border border-rose-500/70 text-rose-200 px-3 py-2 rounded-lg leading-snug">
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="delete-account-password"
                    className="block text-xs font-medium text-stone-300 mb-1"
                  >
                    Confirm Current Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="delete-account-password"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-rose-500 placeholder:text-stone-600"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-stone-950/70 border border-stone-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-stone-600 bg-stone-900 accent-rose-500"
                  />
                  <span className="text-xs text-stone-300 leading-snug">
                    I understand that my account (@{user.username}) and all {standCount} saved
                    stands will be permanently deleted.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={deleting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-bold px-4 py-2.5 transition-colors"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Deleting Account...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      Permanently Delete Account
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
