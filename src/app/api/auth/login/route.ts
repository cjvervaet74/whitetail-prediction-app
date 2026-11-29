// src/app/api/auth/login/route.ts
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import {
  DatabaseConfigError,
  completeUserPasswordReset,
  findUserByUsername,
  updateLastLogin,
} from '@/lib/db';
import { setSessionCookie } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { username, password, newPassword } = body as {
      username?: unknown;
      password?: unknown;
      newPassword?: unknown;
    };

    const trimmedUsername = typeof username === 'string' ? username.trim() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const rawNewPassword = typeof newPassword === 'string' ? newPassword : '';
    const hasNewPassword = typeof newPassword === 'string' && newPassword.length > 0;

    if (!trimmedUsername) {
      return NextResponse.json(
        { error: 'Please enter your username.' },
        { status: 400 }
      );
    }

    const user = await findUserByUsername(trimmedUsername);
    if (!user) {
      if (!rawPassword && !hasNewPassword) {
        return NextResponse.json(
          { error: 'Please enter both username and password.' },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: 'Invalid username or password.' },
        { status: 401 }
      );
    }

    if (user.is_blocked) {
      return NextResponse.json(
        { error: 'This account has been suspended by an administrator.' },
        { status: 403 }
      );
    }

    // Forced password setup: first-time admin login OR admin-triggered password reset
    if (user.must_reset_password) {
      if (!hasNewPassword) {
        return NextResponse.json({
          status: 'PASSWORD_RESET_REQUIRED',
          username: user.username,
          isFirstAdminSetup: user.is_admin && !user.password_hash,
        });
      }

      if (rawNewPassword.length < 6) {
        return NextResponse.json(
          { error: 'New password must be at least 6 characters long.' },
          { status: 400 }
        );
      }

      const newHash = await bcrypt.hash(rawNewPassword, 10);
      await completeUserPasswordReset(user.id, newHash);
      await setSessionCookie({
        userId: user.id,
        username: user.username,
        isAdmin: user.is_admin,
      });

      return NextResponse.json({
        user: {
          id: user.id,
          username: user.username,
          isAdmin: user.is_admin,
        },
      });
    }

    // Standard login flow
    if (!rawPassword) {
      return NextResponse.json(
        { error: 'Please enter your password.' },
        { status: 400 }
      );
    }

    if (!user.password_hash) {
      return NextResponse.json(
        { error: 'Invalid username or password.' },
        { status: 401 }
      );
    }

    const passwordMatches = await bcrypt.compare(rawPassword, user.password_hash);
    if (!passwordMatches) {
      return NextResponse.json(
        { error: 'Invalid username or password.' },
        { status: 401 }
      );
    }

    await updateLastLogin(user.id);
    await setSessionCookie({
      userId: user.id,
      username: user.username,
      isAdmin: user.is_admin,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        isAdmin: user.is_admin,
      },
    });
  } catch (err: unknown) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('Login error:', err);
    return NextResponse.json(
      { error: 'Unable to sign in right now. Please try again.' },
      { status: 500 }
    );
  }
}
