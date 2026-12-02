// src/lib/auth.ts
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { DbUser, findUserById } from './db';

export const SESSION_COOKIE_NAME = 'wt_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface SessionUser {
  userId: number;
  username: string;
  isAdmin: boolean;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || 'whitetail-dev-secret-change-in-prod';
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    userId: user.userId,
    username: user.username,
    isAdmin: Boolean(user.isAdmin),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId === 'number' &&
      Number.isInteger(payload.userId) &&
      typeof payload.username === 'string' &&
      payload.username.length > 0
    ) {
      return {
        userId: payload.userId,
        username: payload.username,
        isAdmin: Boolean(payload.isAdmin),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await signSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export type AdminAuthResult =
  | { ok: true; user: DbUser }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Verifies the session cookie AND confirms against PostgreSQL that the caller
 * still exists, is an administrator (`is_admin === true`), and is not blocked.
 */
export async function requireAdminUser(): Promise<AdminAuthResult> {
  const session = await getCurrentUser();
  if (!session) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }

  const dbUser = await findUserById(session.userId);
  if (!dbUser || dbUser.is_blocked || dbUser.must_reset_password) {
    await clearSessionCookie();
    return { ok: false, status: 403, error: 'Administrator access denied.' };
  }

  if (!dbUser.is_admin) {
    return { ok: false, status: 403, error: 'Administrator privileges required.' };
  }

  return { ok: true, user: dbUser };
}
