// src/lib/db.ts
import { neon, NeonQueryFunction } from '@neondatabase/serverless';
import type { StandProfile } from './huntEngine';

export interface DbUser {
  id: number;
  username: string;
  password_hash: string;
  is_admin: boolean;
  is_blocked: boolean;
  must_reset_password: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface AdminUserSummary {
  id: number;
  username: string;
  isAdmin: boolean;
  isBlocked: boolean;
  mustResetPassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  standCount: number;
  activeStandId: string | null;
}

export interface UserStandsRecord {
  stands: StandProfile[];
  activeStandId: string | null;
}

export class DatabaseConfigError extends Error {
  constructor(
    message = 'Cloud database is not configured. Set DATABASE_URL or POSTGRES_URL in your environment variables to enable user accounts.'
  ) {
    super(message);
    this.name = 'DatabaseConfigError';
  }
}

let cachedSql: NeonQueryFunction<false, false> | null = null;
let schemaInitPromise: Promise<void> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

function getSqlClient(): NeonQueryFunction<false, false> {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new DatabaseConfigError();
  }
  if (!cachedSql) {
    cachedSql = neon(connectionString);
  }
  return cachedSql;
}

function mapDbUserRow(row: Record<string, unknown>): DbUser {
  return {
    id: Number(row.id),
    username: String(row.username),
    password_hash: String(row.password_hash ?? ''),
    is_admin: Boolean(row.is_admin),
    is_blocked: Boolean(row.is_blocked),
    must_reset_password: Boolean(row.must_reset_password),
    created_at: String(row.created_at),
    last_login_at: row.last_login_at ? String(row.last_login_at) : null,
  };
}

async function ensureSchema(): Promise<NeonQueryFunction<false, false>> {
  const sql = getSqlClient();
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username VARCHAR(32) UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          is_admin BOOLEAN NOT NULL DEFAULT FALSE,
          is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
          must_reset_password BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          last_login_at TIMESTAMPTZ
        )
      `;

      // Idempotent migrations for pre-existing deployments
      await sql`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE
      `;
      await sql`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE
      `;
      await sql`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS must_reset_password BOOLEAN NOT NULL DEFAULT FALSE
      `;
      await sql`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS user_stands (
          user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          stands_json JSONB NOT NULL,
          active_stand_id VARCHAR(64),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS rate_limits (
          key VARCHAR(128) PRIMARY KEY,
          count INTEGER NOT NULL DEFAULT 1,
          reset_at TIMESTAMPTZ NOT NULL
        )
      `;

      // Seed the built-in admin account automatically if it does not exist yet
      await sql`
        INSERT INTO users (username, password_hash, is_admin, is_blocked, must_reset_password)
        VALUES ('admin', '', TRUE, FALSE, TRUE)
        ON CONFLICT (username) DO NOTHING
      `;
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }
  await schemaInitPromise;
  return sql;
}

export async function createUser(
  username: string,
  passwordHash: string
): Promise<{ id: number; username: string; isAdmin: boolean }> {
  const sql = await ensureSchema();
  const normalized = username.trim().toLowerCase();
  const rows = await sql`
    INSERT INTO users (username, password_hash, is_admin, is_blocked, must_reset_password, last_login_at)
    VALUES (${normalized}, ${passwordHash}, FALSE, FALSE, FALSE, NOW())
    RETURNING id, username, is_admin
  `;
  const row = rows[0] as { id: number; username: string; is_admin: boolean };
  return {
    id: Number(row.id),
    username: row.username,
    isAdmin: Boolean(row.is_admin),
  };
}

export async function findUserByUsername(username: string): Promise<DbUser | null> {
  const sql = await ensureSchema();
  const normalized = username.trim().toLowerCase();
  const rows = await sql`
    SELECT id, username, password_hash, is_admin, is_blocked, must_reset_password, created_at, last_login_at
    FROM users
    WHERE username = ${normalized}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return mapDbUserRow(rows[0] as Record<string, unknown>);
}

export async function findUserById(userId: number): Promise<DbUser | null> {
  const sql = await ensureSchema();
  const rows = await sql`
    SELECT id, username, password_hash, is_admin, is_blocked, must_reset_password, created_at, last_login_at
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  return mapDbUserRow(rows[0] as Record<string, unknown>);
}

export async function updateLastLogin(userId: number): Promise<void> {
  const sql = await ensureSchema();
  await sql`
    UPDATE users
    SET last_login_at = NOW()
    WHERE id = ${userId}
  `;
}

export async function completeUserPasswordReset(
  userId: number,
  newPasswordHash: string
): Promise<void> {
  const sql = await ensureSchema();
  await sql`
    UPDATE users
    SET
      password_hash = ${newPasswordHash},
      must_reset_password = FALSE,
      last_login_at = NOW()
    WHERE id = ${userId}
  `;
}

export async function updateUserPasswordHash(
  userId: number,
  newPasswordHash: string
): Promise<void> {
  const sql = await ensureSchema();
  await sql`
    UPDATE users
    SET
      password_hash = ${newPasswordHash},
      must_reset_password = FALSE
    WHERE id = ${userId}
  `;
}

export async function getAllUsersForAdmin(): Promise<AdminUserSummary[]> {
  const sql = await ensureSchema();
  const rows = await sql`
    SELECT
      u.id,
      u.username,
      u.is_admin,
      u.is_blocked,
      u.must_reset_password,
      u.created_at,
      u.last_login_at,
      CASE
        WHEN us.stands_json IS NOT NULL AND jsonb_typeof(us.stands_json) = 'array'
        THEN jsonb_array_length(us.stands_json)
        ELSE 0
      END AS stand_count,
      us.active_stand_id
    FROM users u
    LEFT JOIN user_stands us ON us.user_id = u.id
    ORDER BY u.id ASC
  `;

  return rows.map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      id: Number(row.id),
      username: String(row.username),
      isAdmin: Boolean(row.is_admin),
      isBlocked: Boolean(row.is_blocked),
      mustResetPassword: Boolean(row.must_reset_password),
      createdAt: String(row.created_at),
      lastLoginAt: row.last_login_at ? String(row.last_login_at) : null,
      standCount: Number(row.stand_count ?? 0),
      activeStandId: row.active_stand_id ? String(row.active_stand_id) : null,
    };
  });
}

export async function setUserBlocked(
  targetUserId: number,
  isBlocked: boolean
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const sql = await ensureSchema();
  const target = await findUserById(targetUserId);
  if (!target) {
    return { ok: false, status: 404, error: 'User not found.' };
  }
  if (target.is_admin || target.username.toLowerCase() === 'admin') {
    return { ok: false, status: 400, error: 'Cannot block the administrator account.' };
  }

  await sql`
    UPDATE users
    SET is_blocked = ${isBlocked}
    WHERE id = ${targetUserId} AND is_admin = FALSE
  `;
  return { ok: true };
}

export async function triggerUserPasswordReset(
  targetUserId: number
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const sql = await ensureSchema();
  const target = await findUserById(targetUserId);
  if (!target) {
    return { ok: false, status: 404, error: 'User not found.' };
  }
  if (target.is_admin || target.username.toLowerCase() === 'admin') {
    return {
      ok: false,
      status: 400,
      error: 'Use the Admin Password Reset card to update the administrator password.',
    };
  }

  await sql`
    UPDATE users
    SET must_reset_password = TRUE, password_hash = ''
    WHERE id = ${targetUserId} AND is_admin = FALSE
  `;
  return { ok: true };
}

export async function getUserStands(userId: number): Promise<UserStandsRecord | null> {
  const sql = await ensureSchema();
  const rows = await sql`
    SELECT stands_json, active_stand_id
    FROM user_stands
    WHERE user_id = ${userId}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  const row = rows[0] as {
    stands_json: StandProfile[] | string;
    active_stand_id: string | null;
  };
  const parsedStands: StandProfile[] =
    typeof row.stands_json === 'string'
      ? (JSON.parse(row.stands_json) as StandProfile[])
      : Array.isArray(row.stands_json)
      ? row.stands_json
      : [];

  return {
    stands: parsedStands,
    activeStandId: row.active_stand_id ?? null,
  };
}

export async function saveUserStands(
  userId: number,
  stands: StandProfile[],
  activeStandId: string
): Promise<void> {
  const sql = await ensureSchema();
  const serialized = JSON.stringify(stands);
  await sql`
    INSERT INTO user_stands (user_id, stands_json, active_stand_id, updated_at)
    VALUES (${userId}, ${serialized}::jsonb, ${activeStandId}, NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET
      stands_json = EXCLUDED.stands_json,
      active_stand_id = EXCLUDED.active_stand_id,
      updated_at = NOW()
  `;
}

/**
 * Permanently deletes a user's saved stands and account record.
 */
export async function deleteUserAccount(userId: number): Promise<void> {
  const sql = await ensureSchema();
  await sql`DELETE FROM user_stands WHERE user_id = ${userId}`;
  await sql`DELETE FROM users WHERE id = ${userId}`;
}

/**
 * Atomic PostgreSQL fixed-window rate-limit counter so rate limits persist
 * across Vercel serverless cold starts and parallel function instances.
 */
export async function incrementPersistentRateLimit(
  key: string,
  windowSeconds: number
): Promise<{ count: number; retryAfterSeconds: number }> {
  const sql = await ensureSchema();
  const cleanKey = key.slice(0, 128);
  const rows = await sql`
    INSERT INTO rate_limits (key, count, reset_at)
    VALUES (${cleanKey}, 1, NOW() + (${windowSeconds} * INTERVAL '1 second'))
    ON CONFLICT (key) DO UPDATE
    SET
      count = CASE
        WHEN rate_limits.reset_at <= NOW() THEN 1
        ELSE rate_limits.count + 1
      END,
      reset_at = CASE
        WHEN rate_limits.reset_at <= NOW() THEN NOW() + (${windowSeconds} * INTERVAL '1 second')
        ELSE rate_limits.reset_at
      END
    RETURNING
      count,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (reset_at - NOW()))))::INTEGER AS retry_after
  `;

  // Opportunistically prune expired keys (~2% of requests)
  if (Math.random() < 0.02) {
    void sql`DELETE FROM rate_limits WHERE reset_at <= NOW()`.catch(() => {
      // Ignore best-effort cleanup errors
    });
  }

  const row = rows[0] as { count: number; retry_after: number } | undefined;
  return {
    count: Number(row?.count ?? 1),
    retryAfterSeconds: Math.max(1, Number(row?.retry_after ?? windowSeconds)),
  };
}
