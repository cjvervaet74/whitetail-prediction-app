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
import { checkRateLimit } from '@/lib/security';

// Valid dummy bcrypt hash used for constant-time comparison when user does not exist
const DUMMY_BCRYPT_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8h7B5l3q/2M8Z2W1e3k4t6r9x2v5yK';

const UNIFORM_LOGIN_ERROR = 'Invalid username or password.';

export async function POST(request: Request) {
  try {
    const rateLimit = await checkRateLimit({
      request,
      namespace: 'auth-login',
      limit: 15,
      windowSeconds: 900, // 15 login attempts per 15 min per IP
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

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

    if (!trimmedUsername || trimmedUsername.length > 24) {
      return NextResponse.json(
        { error: 'Please enter both username and password.' },
        { status: 400 }
      );
    }

    if (rawPassword.length > 128 || rawNewPassword.length > 128) {
      return NextResponse.json(
        { error: UNIFORM_LOGIN_ERROR },
        { status: 401 }
      );
    }

    const user = await findUserByUsername(trimmedUsername);

    // Forced password setup: first-time admin login OR admin-triggered password reset
    if (user && !user.is_blocked && user.must_reset_password) {
      if (!hasNewPassword) {
        return NextResponse.json({
          status: 'PASSWORD_RESET_REQUIRED',
          username: user.username,
          isFirstAdminSetup: user.is_admin && !user.password_hash,
        });
      }

      if (rawNewPassword.length < 6 || rawNewPassword.length > 128) {
        return NextResponse.json(
          { error: 'New password must be between 6 and 128 characters long.' },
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

    // Uniform missing-password response (identical whether user exists or not)
    if (!rawPassword) {
      return NextResponse.json(
        { error: 'Please enter both username and password.' },
        { status: 400 }
      );
    }

    // Constant-time password check against real or dummy hash to prevent user enumeration
    const hashToCompare = user?.password_hash ? user.password_hash : DUMMY_BCRYPT_HASH;
    const passwordMatches = await bcrypt.compare(rawPassword, hashToCompare);

    if (!user || !user.password_hash || !passwordMatches) {
      return NextResponse.json({ error: UNIFORM_LOGIN_ERROR }, { status: 401 });
    }

    // Only disclose suspension after credentials match (prevents probing blocked usernames)
    if (user.is_blocked) {
      return NextResponse.json(
        { error: 'This account has been suspended by an administrator.' },
        { status: 403 }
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
