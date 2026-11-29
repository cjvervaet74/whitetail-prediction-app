// src/lib/db.ts
import { neon, NeonQueryFunction } from '@neondatabase/serverless';
import type { StandProfile } from './huntEngine';

export interface DbUser {
  id: number;
  username: string;
  password_hash: string;
  created_at: string;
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

async function ensureSchema(): Promise<NeonQueryFunction<false, false>> {
  const sql = getSqlClient();
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username VARCHAR(32) UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS user_stands (
          user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          stands_json JSONB NOT NULL,
          active_stand_id VARCHAR(64),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        )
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
): Promise<{ id: number; username: string }> {
  const sql = await ensureSchema();
  const normalized = username.trim().toLowerCase();
  const rows = await sql`
    INSERT INTO users (username, password_hash)
    VALUES (${normalized}, ${passwordHash})
    RETURNING id, username
  `;
  const row = rows[0] as { id: number; username: string };
  return { id: Number(row.id), username: row.username };
}

export async function findUserByUsername(username: string): Promise<DbUser | null> {
  const sql = await ensureSchema();
  const normalized = username.trim().toLowerCase();
  const rows = await sql`
    SELECT id, username, password_hash, created_at
    FROM users
    WHERE username = ${normalized}
    LIMIT 1
  `;
  if (rows.length === 0) return null;
  const row = rows[0] as DbUser;
  return {
    id: Number(row.id),
    username: row.username,
    password_hash: row.password_hash,
    created_at: String(row.created_at),
  };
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
