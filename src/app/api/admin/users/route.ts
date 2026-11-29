// src/app/api/admin/users/route.ts
import { NextResponse } from 'next/server';
import { getCurrentUser, requireAdminUser } from '@/lib/auth';
import { DatabaseConfigError, getAllUsersForAdmin } from '@/lib/db';

export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  try {
    const auth = await requireAdminUser();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const users = await getAllUsersForAdmin();
    return NextResponse.json({ users });
  } catch (err: unknown) {
    if (err instanceof DatabaseConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error('GET /api/admin/users error:', err);
    return NextResponse.json(
      { error: 'Unable to load users right now.' },
      { status: 500 }
    );
  }
}
