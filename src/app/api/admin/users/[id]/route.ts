// src/app/api/admin/users/[id]/route.ts
import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth';
import {
  DatabaseConfigError,
  getAllUsersForAdmin,
  setUserBlocked,
  triggerUserPasswordReset,
} from '@/lib/db';
import { checkRateLimit } from '@/lib/security';

type AdminUserAction = 'reset-password' | 'block' | 'unblock';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const rateLimit = await checkRateLimit({
      request,
      namespace: 'admin-user-mutate',
      limit: 30,
      windowSeconds: 900,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many administrative actions. Please wait briefly.' },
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

    const { id } = await context.params;
    const targetUserId = Number(id);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      return NextResponse.json({ error: 'Invalid user ID.' }, { status: 400 });
    }

    const body: unknown = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { action } = body as { action?: unknown };
    if (action !== 'reset-password' && action !== 'block' && action !== 'unblock') {
      return NextResponse.json(
        { error: 'Invalid action. Expected reset-password, block, or unblock.' },
        { status: 400 }
      );
    }

    const validAction: AdminUserAction = action;
    const result =
      validAction === 'reset-password'
        ? await triggerUserPasswordReset(targetUserId)
        : await setUserBlocked(targetUserId, validAction === 'block');

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const users = await getAllUsersForAdmin();
    return NextResponse.json({ ok: true, users });
  } catch (err: unknown) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('PATCH /api/admin/users/[id] error:', err);
    return NextResponse.json(
      { error: 'Unable to update user right now.' },
      { status: 500 }
    );
  }
}
