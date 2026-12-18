import assert from 'node:assert/strict';
import http from 'node:http';
import test, { after, before } from 'node:test';
import { createApp, normalizeOrigin, parseAllowedOrigins } from '../server/app.ts';
import { buildApiUrlWithBase, normalizeApiBaseUrl } from '../src/lib/apiClient.ts';

let server: http.Server;
let baseUrl = '';

const VERCEL_ORIGIN = 'https://univexa-2026-two.vercel.app';
const PREVIEW_ORIGIN = 'https://univexa-2026-git-preview.vercel.app';
const DISALLOWED_ORIGIN = 'https://unauthorized-origin.example.com';

before(async () => {
  const app = await createApp({
    isProd: true,
    enableVite: false,
    extraAllowedOrigins: [PREVIEW_ORIGIN],
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});

test('1. CORS allows configured production and preview origins', async () => {
  for (const origin of [VERCEL_ORIGIN, PREVIEW_ORIGIN]) {
    const res = await fetch(`${baseUrl}/api/public/health`, {
      headers: { Origin: origin },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), origin);
    const body = (await res.json()) as { ok: boolean; service: string };
    assert.equal(body.ok, true);
    assert.equal(body.service, 'univexa-api');
  }
});

test('2. CORS rejects disallowed origins in production while preserving CORS on error responses for allowed origins', async () => {
  const blockedRes = await fetch(`${baseUrl}/api/public/health`, {
    headers: { Origin: DISALLOWED_ORIGIN },
  });
  assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);

  const allowedErrRes = await fetch(`${baseUrl}/api/auth/bootstrap`, {
    headers: { Origin: VERCEL_ORIGIN },
  });
  assert.equal(allowedErrRes.status, 401);
  assert.equal(allowedErrRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
});

test('3. OPTIONS preflight returns 204 with required methods and headers', async () => {
  const res = await fetch(`${baseUrl}/api/auth/complete-onboarding`, {
    method: 'OPTIONS',
    headers: {
      Origin: VERCEL_ORIGIN,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type, Authorization, apikey, x-client-info',
    },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
  const allowMethods = res.headers.get('access-control-allow-methods') ?? '';
  for (const m of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    assert.ok(allowMethods.includes(m), `Expected ${m} in Access-Control-Allow-Methods`);
  }
  const allowHeaders = (res.headers.get('access-control-allow-headers') ?? '').toLowerCase();
  for (const h of ['content-type', 'authorization', 'apikey', 'x-client-info']) {
    assert.ok(allowHeaders.includes(h), `Expected ${h} in Access-Control-Allow-Headers`);
  }
});

test('4. GET /api/colleges and /api/public/colleges return JSON with CORS headers', async () => {
  for (const path of ['/api/colleges', '/api/public/colleges']) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { Origin: VERCEL_ORIGIN },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
    const body = (await res.json()) as { colleges: unknown[] };
    assert.ok(Array.isArray(body.colleges));
  }
});

test('5. GET /api/settings and /api/public/settings return JSON with CORS headers', async () => {
  for (const path of ['/api/settings', '/api/public/settings']) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { Origin: VERCEL_ORIGIN },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
    const body = (await res.json()) as { maintenanceBanner: string; maxUploadSizeMb: number };
    assert.equal(typeof body.maintenanceBanner, 'string');
    assert.equal(typeof body.maxUploadSizeMb, 'number');
  }
});

test('6. Student authentication endpoints require a valid Bearer token', async () => {
  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Origin: VERCEL_ORIGIN },
  });
  assert.equal(meRes.status, 401);
  assert.equal(meRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
  const meBody = (await meRes.json()) as { error: string; code: string };
  assert.equal(meBody.code, 'UNAUTHORIZED');
});

test('7. Complete onboarding endpoint rejects unauthenticated calls with JSON + CORS', async () => {
  const res = await fetch(`${baseUrl}/api/auth/complete-onboarding`, {
    method: 'POST',
    headers: {
      Origin: VERCEL_ORIGIN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ mode: 'login', requestedRole: 'student' }),
  });
  assert.equal(res.status, 401);
  assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
  const body = (await res.json()) as { code: string };
  assert.equal(body.code, 'UNAUTHORIZED');
});

test('8. Invalid authentication token returns JSON error with CORS headers', async () => {
  const res = await fetch(`${baseUrl}/api/auth/bootstrap`, {
    headers: {
      Origin: VERCEL_ORIGIN,
      Authorization: 'Bearer invalid.jwt.token',
    },
  });
  assert.ok(res.status === 401 || res.status === 503);
  assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
  const body = (await res.json()) as { error: string; code?: string };
  assert.equal(typeof body.error, 'string');
});

test('9. Unauthorized student/admin protected routes deny unauthenticated access', async () => {
  const adminRes = await fetch(`${baseUrl}/api/admin/colleges`, {
    method: 'POST',
    headers: {
      Origin: VERCEL_ORIGIN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: 'Test College', officialEmail: 'test@college.edu' }),
  });
  assert.equal(adminRes.status, 401);
  assert.equal(adminRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);

  const studentRes = await fetch(`${baseUrl}/api/student/profile`, {
    method: 'PUT',
    headers: {
      Origin: VERCEL_ORIGIN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: 'Student' }),
  });
  assert.equal(studentRes.status, 401);
  assert.equal(studentRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN);
});

test('10. Missing backend configuration & URL normalization handle trailing slashes and /api prefixes safely', async () => {
  assert.equal(normalizeOrigin('https://univexa-2026-two.vercel.app/'), VERCEL_ORIGIN);
  assert.deepEqual(
    parseAllowedOrigins(['https://univexa-2026-two.vercel.app/, http://localhost:5173/']),
    [VERCEL_ORIGIN, 'http://localhost:5173']
  );

  assert.equal(
    normalizeApiBaseUrl('https://api.example.com/api/'),
    'https://api.example.com'
  );
  assert.equal(
    buildApiUrlWithBase('https://api.example.com', '/api/auth/bootstrap'),
    'https://api.example.com/api/auth/bootstrap'
  );
  assert.throws(
    () => buildApiUrlWithBase('', '/api/auth/bootstrap', 'univexa-2026-two.vercel.app'),
    /VITE_API_BASE_URL is not configured/
  );
});
