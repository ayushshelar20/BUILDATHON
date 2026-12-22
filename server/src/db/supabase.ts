import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

export function getSupabaseStatus(): {
  configured: boolean;
  url: string | null;
  activeEngine: 'sqlite-local' | 'supabase-ready';
  note: string;
} {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  const configured = Boolean(url && key);

  return {
    configured,
    url: configured ? url : null,
    activeEngine: configured ? 'supabase-ready' : 'sqlite-local',
    note: configured
      ? 'Supabase credentials detected. Schema & seed SQL are available in supabase/schema.sql and supabase/seed.sql. Transactional execution uses local SQLite with optional Supabase sync.'
      : 'Running zero-config ACID transactional SQLite database (data/classrescue.db). Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env to enable Supabase PostgreSQL mirror sync.',
  };
}

export function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, key, { auth: { persistSession: false } });
  }
  return cachedClient;
}

/**
 * Best-effort async mirror sync to Supabase when credentials are provided.
 * Primary source of truth remains transactional unless Supabase is fully provisioned.
 */
export async function syncTableRowToSupabase(
  table: string,
  row: Record<string, unknown>
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from(table).upsert(row);
    return !error;
  } catch {
    return false;
  }
}
