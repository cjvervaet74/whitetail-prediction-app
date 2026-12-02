// src/app/api/auth/account/route.ts
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { clearSessionCookie, getCurrentUser } from '@/lib/auth';
import {
  DatabaseConfigError,
  deleteUserAccount,
  findUserById,
} from '@/lib/db';
import { checkRateLimit } from '@/lib/security';

export async function DELETE(request: Request) {
  try {
    const rateLimit = await checkRateLimit({
      request,
      namespace: 'auth-delete-account',
      limit: 5,
      windowSeconds: 900, // 5 deletion attempts per 15 min per IP
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a few minutes and try again.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const dbUser = await findUserById(session.userId);
    if (!dbUser || dbUser.is_blocked || dbUser.must_reset_password) {
      await clearSessionCookie();
      return NextResponse.json(
        { error: 'Session is no longer active. Please sign in again.' },
        { status: 401 }
      );
    }

    if (dbUser.is_admin || dbUser.username.toLowerCase() === 'admin') {
      return NextResponse.json(
        { error: 'Administrator accounts cannot be self-deleted.' },
        { status: 403 }
      );
    }

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Please confirm your current password to delete your account.' },
        { status: 400 }
      );
    }

    const { currentPassword } = body as { currentPassword?: unknown };
    const rawPassword = typeof currentPassword === 'string' ? currentPassword : '';

    if (!rawPassword || rawPassword.length > 128) {
      return NextResponse.json(
        { error: 'Please enter your current password to confirm account deletion.' },
        { status: 400 }
      );
    }

    if (!dbUser.password_hash) {
      return NextResponse.json(
        { error: 'Current password could not be verified.' },
        { status: 401 }
      );
    }

    const matches = await bcrypt.compare(rawPassword, dbUser.password_hash);
    if (!matches) {
      return NextResponse.json(
        { error: 'Current password is incorrect.' },
        { status: 401 }
      );
    }

    await deleteUserAccount(dbUser.id);
    await clearSessionCookie();

    return NextResponse.json({
      ok: true,
      message: 'Your account and all cloud-synced hunting stands have been permanently deleted.',
    });
  } catch (err: unknown) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('DELETE /api/auth/account error:', err);
    return NextResponse.json(
      { error: 'Unable to delete account right now. Please try again.' },
      { status: 500 }
    );
  }
}
