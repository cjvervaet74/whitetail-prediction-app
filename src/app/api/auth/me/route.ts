// src/app/api/auth/me/route.ts
import { NextResponse } from 'next/server';
import { clearSessionCookie, getCurrentUser } from '@/lib/auth';
import { findUserById, isDatabaseConfigured } from '@/lib/db';

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ user: null });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ user: null });
  }

  try {
    const dbUser = await findUserById(session.userId);
    if (!dbUser || dbUser.is_blocked || dbUser.must_reset_password) {
      await clearSessionCookie();
      return NextResponse.json({ user: null });
    }

    return NextResponse.json({
      user: {
        id: dbUser.id,
        username: dbUser.username,
        isAdmin: dbUser.is_admin,
      },
    });
  } catch (err: unknown) {
    console.error('GET /api/auth/me error:', err);
    return NextResponse.json({ user: null });
  }
}
