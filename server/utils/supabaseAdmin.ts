import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from '../types/api.ts';

let cachedAdminClient: SupabaseClient | null = null;

export const getSupabaseConfig = () => {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, serviceRoleKey, anonKey };
};

export const isSupabaseServerConfigured = (): boolean => {
  const { url, serviceRoleKey } = getSupabaseConfig();
  return Boolean(url && serviceRoleKey);
};

export const getSupabaseAdmin = (): SupabaseClient => {
  if (cachedAdminClient) return cachedAdminClient;

  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!url || !serviceRoleKey) {
    throw new ApiError(
      503,
      'Supabase server credentials are not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables.',
      'SUPABASE_NOT_CONFIGURED'
    );
  }

  cachedAdminClient = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedAdminClient;
};

export const normalizeCollegeName = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

export const normalizeSafeExternalUrl = (raw?: string | null): string => {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
};

export const formatShortDate = (iso?: string | null): string => {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatShortTime = (iso?: string | null): string => {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const logAuditEvent = async (params: {
  actorId?: string | null;
  actorRole?: string | null;
  event: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}) => {
  try {
    const admin = getSupabaseAdmin();
    await admin.from('platform_activity_logs').insert({
      actor_id: params.actorId ?? null,
      actor_role: params.actorRole ?? null,
      event: params.event,
      entity_type: params.entityType ?? null,
      entity_id: params.entityId ?? null,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Audit logging should not break primary operation if DB is temporarily unreachable
  }
};

export const createUserNotification = async (params: {
  userId: string;
  title: string;
  detail: string;
  linkTab?: string;
}) => {
  try {
    const admin = getSupabaseAdmin();
    await admin.from('notifications').insert({
      user_id: params.userId,
      title: params.title,
      detail: params.detail,
      link_tab: params.linkTab ?? null,
    });
  } catch {
    // Best-effort notification insert
  }
};
