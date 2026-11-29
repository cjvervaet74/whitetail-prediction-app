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
import { DEFAULT_STANDS, sanitizeStandList } from '@/lib/standDefaults';

const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,24}$/;

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { username, password, guestStands, activeStandId } = body as {
      username?: unknown;
      password?: unknown;
      guestStands?: unknown;
      activeStandId?: unknown;
    };

    const trimmedUsername = typeof username === 'string' ? username.trim() : '';
    const rawPassword = typeof password === 'string' ? password : '';

    if (trimmedUsername.toLowerCase() === 'admin') {
      return NextResponse.json(
        { error: 'The username "admin" is reserved and cannot be registered.' },
        { status: 403 }
      );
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

    if (rawPassword.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    const existing = await findUserByUsername(trimmedUsername);
    if (existing) {
      return NextResponse.json(
        { error: 'That username is already taken. Please choose another.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const created = await createUser(trimmedUsername, passwordHash);

    const sanitizedGuestStands = sanitizeStandList(guestStands);
    const initialStands =
      sanitizedGuestStands.length > 0 ? sanitizedGuestStands : DEFAULT_STANDS;
    const initialActiveId =
      typeof activeStandId === 'string' &&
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
        { error: 'That username is already taken. Please choose another.' },
        { status: 409 }
      );
    }
    console.error('Register error:', err);
    return NextResponse.json(
      { error: 'Unable to create account right now. Please try again.' },
      { status: 500 }
    );
  }
}
