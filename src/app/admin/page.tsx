// src/app/admin/page.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Ban,
  Calendar,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Map as MapIcon,
  MapPin,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AdminUserSummary } from '@/lib/db';

interface PendingConfirmation {
  user: AdminUserSummary;
  action: 'reset-password' | 'block';
}

function formatDateTime(value: string | null): string {
  if (!value) return 'Never';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function AdminPage() {
  const router = useRouter();
  const [authState, setAuthState] = useState<'checking' | 'authorized' | 'unauthorized'>('checking');
  const [adminUsername, setAdminUsername] = useState<string>('admin');

  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(true);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  // Admin self-password change form
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [savingPassword, setSavingPassword] = useState<boolean>(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setUsersError(null);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        setAuthState('unauthorized');
        router.replace('/');
        return;
      }
      const data = (await res.json()) as { users?: AdminUserSummary[]; error?: string };
      if (!res.ok || !Array.isArray(data.users)) {
        setUsersError(data.error || 'Failed to load registered users.');
        return;
      }
      setUsers(data.users);
    } catch {
      setUsersError('Network error while loading user list.');
    } finally {
      setLoadingUsers(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;

    const verifyAccess = async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!res.ok) {
          if (active) {
            setAuthState('unauthorized');
            router.replace('/');
          }
          return;
        }
        const data = (await res.json()) as {
          user?: { id: number; username: string; isAdmin?: boolean } | null;
        };
        if (!data.user || !data.user.isAdmin) {
          if (active) {
            setAuthState('unauthorized');
            router.replace('/');
          }
          return;
        }
        if (active) {
          setAdminUsername(data.user.username);
          setAuthState('authorized');
          void loadUsers();
        }
      } catch {
        if (active) {
          setAuthState('unauthorized');
          router.replace('/');
        }
      }
    };

    void verifyAccess();
    return () => {
      active = false;
    };
  }, [router, loadUsers]);

  const executeUserAction = async (
    target: AdminUserSummary,
    action: 'reset-password' | 'block' | 'unblock'
  ) => {
    setBusyUserId(target.id);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${target.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });

      if (res.status === 401 || res.status === 403) {
        router.replace('/');
        return;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        users?: AdminUserSummary[];
        error?: string;
      };

      if (!res.ok) {
        setActionNotice({
          type: 'error',
          text: data.error || 'Unable to update user account.',
        });
        return;
      }

      if (Array.isArray(data.users)) {
        setUsers(data.users);
      } else {
        await loadUsers();
      }

      const successMessage =
        action === 'reset-password'
          ? `Password reset triggered for @${target.username}. They must set a new password on their next login.`
          : action === 'block'
          ? `@${target.username} has been blocked from signing in.`
          : `@${target.username} has been unblocked and restored to active access.`;

      setActionNotice({ type: 'success', text: successMessage });
    } catch {
      setActionNotice({
        type: 'error',
        text: 'Network error while updating user account.',
      });
    } finally {
      setBusyUserId(null);
      setPendingConfirm(null);
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({ type: 'error', text: 'Please enter your current password.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: 'error',
        text: 'New password must be at least 6 characters long.',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setPasswordFeedback({
          type: 'error',
          text: data.error || 'Unable to update administrator password.',
        });
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordFeedback({
        type: 'success',
        text: data.message || 'Admin password updated successfully.',
      });
    } catch {
      setPasswordFeedback({
        type: 'error',
        text: 'Network error while updating password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  if (authState !== 'authorized') {
    return (
      <main className="min-h-screen bg-stone-950 text-stone-100 flex items-center justify-center px-4">
        <div className="flex items-center gap-2.5 text-sm text-stone-400">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          <span>Verifying administrator access...</span>
        </div>
      </main>
    );
  }

  const totalUsers = users.length;
  const blockedUsers = users.filter((u) => u.isBlocked).length;
  const pendingResetUsers = users.filter((u) => !u.isBlocked && u.mustResetPassword).length;
  const activeUsers = users.filter((u) => !u.isBlocked && !u.mustResetPassword).length;
  const totalStands = users.reduce((sum, u) => sum + u.standCount, 0);

  return (
    <main className="min-h-screen bg-stone-950 text-stone-100 pb-16 overflow-x-hidden">
      <div className="max-w-5xl mx-auto w-full px-3.5 sm:px-6 md:px-8 pt-6 sm:pt-8 space-y-6">
        {/* Header */}
        <header className="rounded-2xl border border-stone-800 bg-gradient-to-br from-stone-900 via-stone-900 to-amber-950/30 p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold uppercase tracking-wide">
              <Shield className="w-3.5 h-3.5" />
              <span>Administrator Console</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              User &amp; Security Management
            </h1>
            <p className="text-xs sm:text-sm text-stone-400">
              Signed in as{' '}
              <span className="font-mono font-semibold text-amber-200">@{adminUsername}</span>.
              Manage hunter accounts, trigger password resets, or rotate your administrator password.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadUsers()}
              disabled={loadingUsers}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loadingUsers ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              href="/"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 text-xs sm:text-sm font-semibold transition-colors"
            >
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span>Forecast</span>
            </Link>
            <Link
              href="/map"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 text-xs sm:text-sm font-semibold transition-colors"
            >
              <MapIcon className="w-4 h-4 text-emerald-400" />
              <span>Hunt Map</span>
            </Link>
          </div>
        </header>

        {/* 1. Summary Stats Strip */}
        <section
          aria-label="System Statistics"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
        >
          <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-4">
            <div className="flex items-center gap-2 text-xs text-stone-400 font-medium">
              <Users className="w-4 h-4 text-stone-300 shrink-0" />
              <span>Total Users</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white font-mono">{totalUsers}</p>
          </div>

          <div className="rounded-xl border border-emerald-900/60 bg-emerald-950/20 p-4">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Active Users</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-emerald-300 font-mono">{activeUsers}</p>
          </div>

          <div className="rounded-xl border border-rose-900/60 bg-rose-950/20 p-4">
            <div className="flex items-center gap-2 text-xs text-rose-300 font-medium">
              <Ban className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Blocked Users</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-rose-300 font-mono">{blockedUsers}</p>
          </div>

          <div className="rounded-xl border border-amber-900/60 bg-amber-950/20 p-4">
            <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
              <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Pending Resets</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-amber-300 font-mono">
              {pendingResetUsers}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-xl border border-stone-800 bg-stone-900/80 p-4">
            <div className="flex items-center gap-2 text-xs text-stone-400 font-medium">
              <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Saved Stands</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white font-mono">{totalStands}</p>
          </div>
        </section>

        {/* 2. User Management Section */}
        <section className="rounded-2xl border border-stone-800 bg-stone-900/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>Registered Accounts</span>
              </h2>
              <p className="text-xs text-stone-400 mt-0.5">
                Passwords and cryptographic hashes are never exposed. Triggering a reset requires
                the user to choose a new password on their next login.
              </p>
            </div>
          </div>

          {actionNotice && (
            <div
              className={`mx-5 mt-4 px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm flex items-start gap-2 ${
                actionNotice.type === 'success'
                  ? 'bg-emerald-950/50 border-emerald-600/60 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-600/60 text-rose-200'
              }`}
            >
              {actionNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              )}
              <span>{actionNotice.text}</span>
            </div>
          )}

          {usersError && (
            <div className="mx-5 mt-4 px-3.5 py-2.5 rounded-lg bg-rose-950/50 border border-rose-600/60 text-rose-200 text-xs sm:text-sm">
              {usersError}
            </div>
          )}

          {loadingUsers && users.length === 0 ? (
            <div className="p-8 flex items-center justify-center gap-2 text-sm text-stone-400">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              <span>Loading accounts...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-400">No user accounts found.</div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-stone-800 bg-stone-950/60 text-xs uppercase tracking-wider text-stone-400">
                      <th className="py-3 px-4 font-semibold">User</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Created</th>
                      <th className="py-3 px-4 font-semibold">Last Login</th>
                      <th className="py-3 px-4 font-semibold text-center">Stands</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800/80">
                    {users.map((u) => {
                      const isBusy = busyUserId === u.id;
                      return (
                        <tr key={u.id} className="hover:bg-stone-800/35 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-stone-500">#{u.id}</span>
                              <span className="font-semibold text-white">@{u.username}</span>
                              {u.isAdmin && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/50">
                                  ADMIN
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {u.isBlocked ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                <Ban className="w-3 h-3" />
                                Blocked
                              </span>
                            ) : u.mustResetPassword ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                <KeyRound className="w-3 h-3" />
                                Password Reset Pending
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                <CheckCircle2 className="w-3 h-3" />
                                Active
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-stone-300 whitespace-nowrap">
                            {formatDateTime(u.createdAt)}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-stone-300 whitespace-nowrap">
                            {formatDateTime(u.lastLoginAt)}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono text-xs font-bold text-stone-200">
                            {u.standCount}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {u.isAdmin ? (
                              <span className="text-xs text-stone-500 italic">Protected account</span>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    setPendingConfirm({ user: u, action: 'reset-password' })
                                  }
                                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/50 hover:bg-amber-900/60 border border-amber-600/50 text-amber-200 text-xs font-semibold transition-colors disabled:opacity-50"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  <span>Reset Password</span>
                                </button>
                                {u.isBlocked ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void executeUserAction(u, 'unblock')}
                                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-600/50 text-emerald-200 text-xs font-semibold transition-colors disabled:opacity-50"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <UserCheck className="w-3.5 h-3.5" />
                                    )}
                                    <span>Unblock User</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setPendingConfirm({ user: u, action: 'block' })}
                                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 border border-rose-600/50 text-rose-200 text-xs font-semibold transition-colors disabled:opacity-50"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Block User</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-stone-800/80">
                {users.map((u) => {
                  const isBusy = busyUserId === u.id;
                  return (
                    <div key={u.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs text-stone-500">#{u.id}</span>
                          <span className="font-bold text-white text-sm">@{u.username}</span>
                          {u.isAdmin && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/50">
                              ADMIN
                            </span>
                          )}
                        </div>
                        {u.isBlocked ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 shrink-0">
                            Blocked
                          </span>
                        ) : u.mustResetPassword ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                            Reset Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                            Active
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-stone-400 bg-stone-950/60 border border-stone-800/80 rounded-lg p-2.5">
                        <div>
                          <span className="block text-[10px] uppercase text-stone-500">Created</span>
                          <span className="text-stone-200">{formatDateTime(u.createdAt)}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase text-stone-500">
                            Last Login
                          </span>
                          <span className="text-stone-200">{formatDateTime(u.lastLoginAt)}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-stone-500">Saved Stands: </span>
                          <span className="font-mono font-bold text-stone-100">{u.standCount}</span>
                        </div>
                      </div>

                      {!u.isAdmin && (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setPendingConfirm({ user: u, action: 'reset-password' })
                            }
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-950/50 hover:bg-amber-900/60 border border-amber-600/50 text-amber-200 text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            <KeyRound className="w-3.5 h-3.5 shrink-0" />
                            <span>Reset Password</span>
                          </button>

                          {u.isBlocked ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void executeUserAction(u, 'unblock')}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-600/50 text-emerald-200 text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>Unblock</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setPendingConfirm({ user: u, action: 'block' })}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 border border-rose-600/50 text-rose-200 text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              <Ban className="w-3.5 h-3.5 shrink-0" />
                              <span>Block User</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* 3. Admin Self-Password Reset Card */}
        <section className="rounded-2xl border border-stone-800 bg-stone-900/80 p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 inline-flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-amber-400" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Admin Password Reset
              </h2>
              <p className="text-xs sm:text-sm text-stone-400">
                Rotate the password for <span className="font-mono text-stone-200">@{adminUsername}</span>.
                Requires your current administrator password.
              </p>
            </div>
          </div>

          {passwordFeedback && (
            <div
              className={`px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm flex items-start gap-2 ${
                passwordFeedback.type === 'success'
                  ? 'bg-emerald-950/50 border-emerald-600/60 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-600/60 text-rose-200'
              }`}
            >
              {passwordFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              )}
              <span>{passwordFeedback.text}</span>
            </div>
          )}

          <form
            onSubmit={(e) => void handleChangeAdminPassword(e)}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end"
          >
            <div>
              <label
                htmlFor="admin-current-password"
                className="block text-xs font-medium text-stone-300 mb-1"
              >
                Current Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-new-password"
                className="block text-xs font-medium text-stone-300 mb-1"
              >
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-new-password"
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
                htmlFor="admin-confirm-password"
                className="block text-xs font-medium text-stone-300 mb-1"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
                />
              </div>
            </div>

            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {savingPassword ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Updating Password...
                  </>
                ) : (
                  'Update Admin Password'
                )}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Confirmation Dialog Modal */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-700 bg-stone-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <span
                className={`w-10 h-10 rounded-xl border inline-flex items-center justify-center shrink-0 ${
                  pendingConfirm.action === 'block'
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                }`}
              >
                {pendingConfirm.action === 'block' ? (
                  <ShieldAlert className="w-5 h-5" />
                ) : (
                  <KeyRound className="w-5 h-5" />
                )}
              </span>
              <div className="space-y-1">
                <h3 id="admin-confirm-title" className="text-base font-bold text-white">
                  {pendingConfirm.action === 'block'
                    ? `Block @${pendingConfirm.user.username}?`
                    : `Reset Password for @${pendingConfirm.user.username}?`}
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  {pendingConfirm.action === 'block'
                    ? `Block @${pendingConfirm.user.username}? They will be prevented from signing in and any active session will be invalidated until you unblock them.`
                    : `Require @${pendingConfirm.user.username} to set a new password on their next login? Their current password will be cleared immediately.`}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                disabled={busyUserId === pendingConfirm.user.id}
                onClick={() => setPendingConfirm(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyUserId === pendingConfirm.user.id}
                onClick={() =>
                  void executeUserAction(pendingConfirm.user, pendingConfirm.action)
                }
                className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-bold transition-colors disabled:opacity-60 ${
                  pendingConfirm.action === 'block'
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-amber-600 hover:bg-amber-500'
                }`}
              >
                {busyUserId === pendingConfirm.user.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : pendingConfirm.action === 'block' ? (
                  'Confirm Block'
                ) : (
                  'Confirm Password Reset'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
