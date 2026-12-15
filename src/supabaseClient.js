import { createClient } from '@supabase/supabase-js';

const env = import.meta.env ?? {};

const SUPABASE_URL =
  typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';

const SUPABASE_ANON_KEY =
  typeof env.VITE_SUPABASE_ANON_KEY === 'string'
    ? env.VITE_SUPABASE_ANON_KEY.trim()
    : typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
    ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
    : '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

if (!isSupabaseConfigured && typeof console !== 'undefined') {
  console.warn(
    '[Univexa] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in environment variables. Configure them in .env or deployment secrets.'
  );
}

// Use environment variables exclusively; fall back to an inert local placeholder only to avoid module-load crash when unconfigured.
export const supabase = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY || 'public-anon-key-not-configured',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
