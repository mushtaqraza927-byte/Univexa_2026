import { isSupabaseConfigured, supabase } from '../supabaseClient.js';

export const getAccessToken = async (): Promise<string | null> => {
  if (!isSupabaseConfigured) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
};

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; accessToken?: string } = {}
): Promise<T> {
  const { skipAuth, accessToken, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);

  if (!mergedHeaders.has('Content-Type') && !(rest.body instanceof FormData)) {
    mergedHeaders.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const token = accessToken || (await getAccessToken());
    if (token) {
      mergedHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(path, {
    ...rest,
    headers: mergedHeaders,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg =
      (payload && typeof payload.error === 'string' && payload.error) ||
      `Request failed (${response.status})`;
    throw new Error(msg);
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
