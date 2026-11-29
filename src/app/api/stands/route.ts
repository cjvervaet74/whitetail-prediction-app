// src/app/api/stands/route.ts
import { NextResponse } from 'next/server';
import { clearSessionCookie, getCurrentUser } from '@/lib/auth';
import {
  DatabaseConfigError,
  findUserById,
  getUserStands,
  saveUserStands,
} from '@/lib/db';
import { DEFAULT_STANDS, sanitizeStandList } from '@/lib/standDefaults';

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  try {
    const dbUser = await findUserById(session.userId);
    if (!dbUser || dbUser.is_blocked) {
      await clearSessionCookie();
      return NextResponse.json(
        { error: 'This account has been suspended by an administrator.' },
        { status: 403 }
      );
    }

    const record = await getUserStands(session.userId);
    if (!record || record.stands.length === 0) {
      const activeStandId = DEFAULT_STANDS[0].id;
      await saveUserStands(session.userId, DEFAULT_STANDS, activeStandId);
      return NextResponse.json({
        stands: DEFAULT_STANDS,
        activeStandId,
      });
    }

    const normalized = sanitizeStandList(record.stands);
    const finalStands = normalized.length > 0 ? normalized : DEFAULT_STANDS;
    const activeStandId =
      record.activeStandId && finalStands.some((s) => s.id === record.activeStandId)
        ? record.activeStandId
        : finalStands[0].id;

    return NextResponse.json({
      stands: finalStands,
      activeStandId,
    });
  } catch (err: unknown) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('GET /api/stands error:', err);
    return NextResponse.json(
      { error: 'Unable to load your saved stands right now.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const dbUser = await findUserById(session.userId);
    if (!dbUser || dbUser.is_blocked) {
      await clearSessionCookie();
      return NextResponse.json(
        { error: 'This account has been suspended by an administrator.' },
        { status: 403 }
      );
    }

    const body: unknown = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { stands, activeStandId } = body as {
      stands?: unknown;
      activeStandId?: unknown;
    };

    const sanitized = sanitizeStandList(stands);
    if (sanitized.length === 0) {
      return NextResponse.json(
        { error: 'At least one valid stand profile is required.' },
        { status: 400 }
      );
    }

    const validActiveId =
      typeof activeStandId === 'string' && sanitized.some((s) => s.id === activeStandId)
        ? activeStandId
        : sanitized[0].id;

    await saveUserStands(session.userId, sanitized, validActiveId);

    return NextResponse.json({
      stands: sanitized,
      activeStandId: validActiveId,
    });
  } catch (err: unknown) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('PUT /api/stands error:', err);
    return NextResponse.json(
      { error: 'Unable to save your stands right now.' },
      { status: 500 }
    );
  }
}
