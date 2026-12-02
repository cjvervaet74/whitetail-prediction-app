// src/app/api/stands/route.ts
import { NextResponse } from 'next/server';
import { clearSessionCookie, getCurrentUser } from '@/lib/auth';
import {
  DatabaseConfigError,
  findUserById,
  getUserStands,
  saveUserStands,
} from '@/lib/db';
import {
  DEFAULT_STANDS,
  MAX_STANDS_PAYLOAD_BYTES,
  sanitizeStandList,
  validateStandWritePayload,
} from '@/lib/standDefaults';
import { checkRateLimit } from '@/lib/security';

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  try {
    // Always enforce ownership from verified JWT session, never client-supplied IDs
    const dbUser = await findUserById(session.userId);
    if (!dbUser || dbUser.is_blocked || dbUser.must_reset_password) {
      await clearSessionCookie();
      return NextResponse.json(
        { error: 'Session is no longer active. Please sign in again.' },
        { status: 403 }
      );
    }

    const record = await getUserStands(dbUser.id);
    if (!record || record.stands.length === 0) {
      const activeStandId = DEFAULT_STANDS[0].id;
      await saveUserStands(dbUser.id, DEFAULT_STANDS, activeStandId);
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
    const rateLimit = await checkRateLimit({
      request,
      namespace: 'stands-write',
      limit: 60,
      windowSeconds: 300, // 60 writes per 5 min per IP
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many stand updates in a short time. Please wait a moment.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    // Always enforce ownership from verified JWT session, never client-supplied IDs
    const dbUser = await findUserById(session.userId);
    if (!dbUser || dbUser.is_blocked || dbUser.must_reset_password) {
      await clearSessionCookie();
      return NextResponse.json(
        { error: 'Session is no longer active. Please sign in again.' },
        { status: 403 }
      );
    }

    const contentLengthHeader = request.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_STANDS_PAYLOAD_BYTES) {
        return NextResponse.json(
          { error: 'Request payload is too large.' },
          { status: 413 }
        );
      }
    }

    const rawText = await request.text();
    if (new TextEncoder().encode(rawText).byteLength > MAX_STANDS_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Request payload is too large.' },
        { status: 413 }
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const { stands, activeStandId } = body as {
      stands?: unknown;
      activeStandId?: unknown;
    };

    const validation = validateStandWritePayload(stands);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const validActiveId =
      typeof activeStandId === 'string' &&
      activeStandId.length <= 64 &&
      validation.stands.some((s) => s.id === activeStandId)
        ? activeStandId
        : validation.stands[0].id;

    await saveUserStands(dbUser.id, validation.stands, validActiveId);

    return NextResponse.json({
      stands: validation.stands,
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
