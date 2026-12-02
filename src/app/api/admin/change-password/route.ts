// src/app/api/admin/change-password/route.ts
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth';
import { DatabaseConfigError, updateUserPasswordHash } from '@/lib/db';
import { checkRateLimit } from '@/lib/security';

export async function POST(request: Request) {
  try {
    const rateLimit = await checkRateLimit({
      request,
      namespace: 'admin-change-password',
      limit: 10,
      windowSeconds: 900,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many password change attempts. Please wait before retrying.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const auth = await requireAdminUser();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body: unknown = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { currentPassword, newPassword } = body as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };

    const rawCurrent = typeof currentPassword === 'string' ? currentPassword : '';
    const rawNew = typeof newPassword === 'string' ? newPassword : '';

    if (!rawCurrent) {
      return NextResponse.json(
        { error: 'Please enter your current password.' },
        { status: 400 }
      );
    }

    if (rawNew.length < 6 || rawNew.length > 128) {
      return NextResponse.json(
        { error: 'New password must be between 6 and 128 characters long.' },
        { status: 400 }
      );
    }

    if (rawCurrent.length > 128) {
      return NextResponse.json(
        { error: 'Current password is incorrect.' },
        { status: 401 }
      );
    }

    if (!auth.user.password_hash) {
      return NextResponse.json(
        { error: 'Admin password is not initialized.' },
        { status: 400 }
      );
    }

    const matches = await bcrypt.compare(rawCurrent, auth.user.password_hash);
    if (!matches) {
      return NextResponse.json(
        { error: 'Current password is incorrect.' },
        { status: 401 }
      );
    }

    const newHash = await bcrypt.hash(rawNew, 10);
    await updateUserPasswordHash(auth.user.id, newHash);

    return NextResponse.json({
      ok: true,
      message: 'Admin password updated successfully.',
    });
  } catch (err: unknown) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('POST /api/admin/change-password error:', err);
    return NextResponse.json(
      { error: 'Unable to update admin password right now.' },
      { status: 500 }
    );
  }
}
