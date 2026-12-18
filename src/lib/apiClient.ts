import { isSupabaseConfigured, supabase } from '../supabaseClient.js';

export const normalizeApiBaseUrl = (raw?: string): string => {
  const trimmed = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('VITE_API_BASE_URL must use http:// or https://');
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '').replace(/\/api$/i, '');
    return `${parsed.origin}${cleanPath}`;
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Invalid URL';
    throw new Error(`Invalid VITE_API_BASE_URL configuration: ${detail}`);
  }
};

export const API_BASE_URL = normalizeApiBaseUrl(import.meta.env?.VITE_API_BASE_URL);

export const buildApiUrlWithBase = (
  baseUrl: string,
  path: string,
  hostname?: string
): string => {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!baseUrl) {
    const activeHost =
      hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '');
    if (activeHost.endsWith('.vercel.app')) {
      throw new Error(
        'VITE_API_BASE_URL is not configured. Set VITE_API_BASE_URL to your Render backend URL in Vercel Environment Variables and redeploy.'
      );
    }
    return normalizedPath;
  }
  return `${baseUrl}${normalizedPath}`;
};

export const buildApiUrl = (path: string): string => buildApiUrlWithBase(API_BASE_URL, path);

export const getAccessToken = async (): Promise<string | null> => {
  if (!isSupabaseConfigured) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
};

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export const onSessionExpired = (listener: SessionExpiredListener): (() => void) => {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
};

const notifySessionExpired = () => {
  for (const listener of sessionExpiredListeners) {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  }
};

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; accessToken?: string } = {}
): Promise<T> {
  const { skipAuth, accessToken, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);

  if (!mergedHeaders.has('Content-Type') && !(rest.body instanceof FormData)) {
    mergedHeaders.set('Content-Type', 'application/json');
  }

  let usedToken: string | null = null;
  if (!skipAuth) {
    usedToken = accessToken || (await getAccessToken());
    if (usedToken) {
      mergedHeaders.set('Authorization', `Bearer ${usedToken}`);
    }
  }

  const targetUrl = buildApiUrl(path);

  const executeFetch = async (requestHeaders: Headers): Promise<Response> => {
    try {
      return await fetch(targetUrl, {
        ...rest,
        headers: requestHeaders,
      });
    } catch (networkErr) {
      const detail = networkErr instanceof Error ? networkErr.message : 'Network error';
      throw new Error(`Unable to reach backend server (${detail}).`);
    }
  };

  let response = await executeFetch(mergedHeaders);

  if (response.status === 401 && !skipAuth && !accessToken && isSupabaseConfigured) {
    try {
      const { data: refreshData, error: refreshErr } = await supabase.auth.refreshSession();
      const freshToken = refreshData?.session?.access_token ?? null;
      if (!refreshErr && freshToken && freshToken !== usedToken) {
        const retryHeaders = new Headers(mergedHeaders);
        retryHeaders.set('Authorization', `Bearer ${freshToken}`);
        response = await executeFetch(retryHeaders);
      } else if (usedToken) {
        notifySessionExpired();
      }
    } catch {
      if (usedToken) {
        notifySessionExpired();
      }
    }
  }

  if (response.status === 401 && !skipAuth && usedToken) {
    notifySessionExpired();
  }

  const rawText = await response.text().catch(() => '');
  let payload: Record<string, unknown> = {};
  if (rawText) {
    try {
      payload = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      payload = {};
    }
  }

  if (!response.ok) {
    const trimmed = rawText.trim();
    const isHtmlError = trimmed.startsWith('<');
    if (isHtmlError && !API_BASE_URL) {
      throw new ApiClientError(
        response.status,
        'Backend API endpoint returned HTML instead of JSON. Set VITE_API_BASE_URL to your Render backend URL.',
        'MISSING_API_BASE_URL'
      );
    }
    const baseMsg =
      (typeof payload.error === 'string' && payload.error.trim()) ||
      (trimmed && !isHtmlError ? trimmed.slice(0, 220) : '') ||
      response.statusText ||
      'Request failed';
    const code = typeof payload.code === 'string' && payload.code.trim() ? payload.code.trim() : undefined;
    const formatted = `${baseMsg} (Backend ${response.status}${code ? ` · ${code}` : ''})`;
    throw new ApiClientError(response.status, formatted, code);
  }

  return payload as T;
}

export const dataUrlToFile = async (dataUrl: string, fallbackName: string): Promise<File> => {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const mime = blob.type || 'image/png';
  const ext = mime.split('/')[1]?.split('+')[0] || 'png';
  const name = fallbackName.includes('.') ? fallbackName : `${fallbackName}.${ext}`;
  return new File([blob], name, { type: mime });
};

interface SignedUploadResponse {
  bucket: string;
  path: string;
  token: string;
  signedUrl: string;
  publicUrl?: string;
}

export const uploadSignedFile = async (
  signEndpoint: string,
  bucket: string,
  file: File
): Promise<{ path: string; publicUrl?: string }> => {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase client is not configured.');
  }

  const signed = await apiFetch<SignedUploadResponse>(signEndpoint, {
    method: 'POST',
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      fileSize: file.size,
    }),
  });

  const { error } = await supabase.storage
    .from(bucket)
    .uploadToSignedUrl(signed.path, signed.token, file, {
      contentType: file.type || undefined,
    });

  if (error) {
    throw new Error(error.message || 'Storage upload failed.');
  }

  return {
    path: signed.path,
    publicUrl: signed.publicUrl,
  };
};
