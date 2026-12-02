// src/app/api/auth/register/route.ts
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import {
  DatabaseConfigError,
  createUser,
  findUserByUsername,
  saveUserStands,
} from '@/lib/db';
import { setSessionCookie } from '@/lib/auth';
import {
  DEFAULT_STANDS,
  MAX_STANDS_PER_USER,
  sanitizeStandList,
} from '@/lib/standDefaults';
import {
  checkRateLimit,
  containsDisposableDomainToken,
  getClientIp,
  isBotRegistrationSubmission,
  isDisposableEmail,
  isValidEmailFormat,
  verifyTurnstileIfConfigured,
} from '@/lib/security';

const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,24}$/;
const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'support',
  'moderator',
  'staff',
]);

// Uniform error prevents attackers from enumerating existing or reserved usernames
const UNIFORM_USERNAME_UNAVAILABLE_ERROR =
  'Unable to register with that username. Please choose a different username.';

export async function POST(request: Request) {
  try {
    const rateLimit = await checkRateLimit({
      request,
      namespace: 'auth-register',
      limit: 5,
      windowSeconds: 900, // 5 sign-ups per 15 min per IP
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many account creation attempts. Please try again shortly.' },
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

    const bodyRecord = body as Record<string, unknown>;

    // Silently reject automated bot submissions (filled hidden honeypot or < 800ms submit)
    // without inserting into the database or issuing a session cookie.
    if (isBotRegistrationSubmission(bodyRecord)) {
      const fakeUsername =
        typeof bodyRecord.username === 'string' && bodyRecord.username.trim()
          ? bodyRecord.username.trim().slice(0, 24)
          : 'hunter';
      return NextResponse.json(
        {
          user: { id: 0, username: fakeUsername, isAdmin: false },
          stands: DEFAULT_STANDS,
          activeStandId: DEFAULT_STANDS[0].id,
        },
        { status: 201 }
      );
    }

    // Verify Cloudflare Turnstile token if TURNSTILE_SECRET_KEY is configured in Vercel
    const turnstileCheck = await verifyTurnstileIfConfigured(
      bodyRecord.turnstileToken,
      getClientIp(request)
    );
    if (!turnstileCheck.ok) {
      return NextResponse.json({ error: turnstileCheck.error }, { status: 403 });
    }

    const { username, password, email, guestStands, activeStandId } = bodyRecord as {
      username?: unknown;
      password?: unknown;
      email?: unknown;
      guestStands?: unknown;
      activeStandId?: unknown;
    };

    const trimmedUsername = typeof username === 'string' ? username.trim() : '';
    const rawPassword = typeof password === 'string' ? password : '';
    const trimmedEmail = typeof email === 'string' ? email.trim() : '';

    if (trimmedEmail) {
      if (!isValidEmailFormat(trimmedEmail)) {
        return NextResponse.json(
          { error: 'Please enter a valid email address.' },
          { status: 400 }
        );
      }
      if (isDisposableEmail(trimmedEmail)) {
        return NextResponse.json(
          { error: 'Disposable or throwaway email addresses are not permitted.' },
          { status: 400 }
        );
      }
    }

    if (!USERNAME_REGEX.test(trimmedUsername)) {
      return NextResponse.json(
        {
          error:
            'Username must be 3–24 characters using only letters, numbers, underscores, or hyphens.',
        },
        { status: 400 }
      );
    }

    if (rawPassword.length < 6 || rawPassword.length > 128) {
      return NextResponse.json(
        { error: 'Password must be between 6 and 128 characters long.' },
        { status: 400 }
      );
    }

    if (Array.isArray(guestStands) && guestStands.length > MAX_STANDS_PER_USER) {
      return NextResponse.json(
        {
          error: `You can import up to ${MAX_STANDS_PER_USER} hunting stands per account.`,
        },
        { status: 400 }
      );
    }

    if (
      RESERVED_USERNAMES.has(trimmedUsername.toLowerCase()) ||
      containsDisposableDomainToken(trimmedUsername)
    ) {
      return NextResponse.json(
        { error: UNIFORM_USERNAME_UNAVAILABLE_ERROR },
        { status: 400 }
      );
    }

    const existing = await findUserByUsername(trimmedUsername);
    if (existing) {
      return NextResponse.json(
        { error: UNIFORM_USERNAME_UNAVAILABLE_ERROR },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const created = await createUser(trimmedUsername, passwordHash);

    const sanitizedGuestStands = sanitizeStandList(guestStands);
    const initialStands =
      sanitizedGuestStands.length > 0 ? sanitizedGuestStands : DEFAULT_STANDS;
    const initialActiveId =
      typeof activeStandId === 'string' &&
      activeStandId.length <= 64 &&
      initialStands.some((s) => s.id === activeStandId)
        ? activeStandId
        : initialStands[0].id;

    await saveUserStands(created.id, initialStands, initialActiveId);
    await setSessionCookie({
      userId: created.id,
      username: created.username,
      isAdmin: created.isAdmin,
    });

    return NextResponse.json(
      {
        user: { id: created.id, username: created.username, isAdmin: created.isAdmin },
        stands: initialStands,
        activeStandId: initialActiveId,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    const pgCode =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (pgCode === '23505') {
      return NextResponse.json(
        { error: UNIFORM_USERNAME_UNAVAILABLE_ERROR },
        { status: 400 }
      );
    }
    console.error('Register error:', err);
    return NextResponse.json(
      { error: 'Unable to create account right now. Please try again.' },
      { status: 500 }
    );
  }
}
