import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * In-memory Postgres (PGlite) that mimics Supabase enough to test RLS:
 * `auth.users`, `auth.uid()`, and the `anon` / `authenticated` roles.
 */
const AUTH_STUB = `
  create schema if not exists auth;
  create table if not exists auth.users (id uuid primary key, email text);
  create or replace function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  end $$;
  grant usage on schema public to anon, authenticated, service_role;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated;
`;

const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');

export interface TestDb {
  db: PGlite;
  /** Run SQL as a signed-in user (RLS enforced). */
  as: <T = Record<string, unknown>>(userId: string, sql: string, params?: unknown[]) => Promise<T[]>;
  /** Run SQL as anon (RLS enforced, no user). */
  anon: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
  /** Run SQL as superuser (bypasses RLS) — for fixtures only. */
  admin: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
  createUser: (id: string, email?: string) => Promise<void>;
  close: () => Promise<void>;
}

export async function createTestDb(): Promise<TestDb> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(AUTH_STUB);
  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, f), 'utf8'));
  }

  const runAs = async <T>(role: string, userId: string | null, sql: string, params: unknown[] = []) => {
    return db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? '']);
      await tx.exec(`set local role ${role}`);
      const res = await tx.query<T>(sql, params);
      return res.rows;
    });
  };

  return {
    db,
    as: (userId, sql, params) => runAs('authenticated', userId, sql, params),
    anon: (sql, params) => runAs('anon', null, sql, params),
    admin: async (sql, params = []) => (await db.query(sql, params)).rows as never,
    createUser: async (id, email) => {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email ?? `${id}@test.local`]);
    },
    close: () => db.close(),
  };
}

/** Deterministic UUIDs for tests: uid(1) → 00000000-0000-0000-0000-000000000001 */
export function uid(n: number): string {
  return `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
}
