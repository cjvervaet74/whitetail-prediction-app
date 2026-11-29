// src/app/api/auth/login/route.ts
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { DatabaseConfigError, findUserByUsername } from '@/lib/db';
import { setSessionCookie } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { username, password } = body as {
      username?: unknown;
      password?: unknown;
    };

    const trimmedUsername = typeof username === 'string' ? username.trim() : '';
    const rawPassword = typeof password === 'string' ? password : '';

    if (!trimmedUsername || !rawPassword) {
      return NextResponse.json(
        { error: 'Please enter both username and password.' },
        { status: 400 }
      );
    }

    const user = await findUserByUsername(trimmedUsername);
    if (!user) {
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

    await setSessionCookie({ userId: user.id, username: user.username });

    return NextResponse.json({
      user: { id: user.id, username: user.username },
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
