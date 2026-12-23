import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import {
  createApp,
  isExplicitlyApprovedPreviewOrigin,
  normalizeOrigin,
  parseAllowedOrigins,
} from '../server/app.ts';
import { authorizeRole, requireApprovedInstitutionAccess } from '../server/middleware/authorizeRole.ts';
import { assertWorkspaceBootstrapAllowed } from '../server/routes/auth.routes.ts';
import type { AuthenticatedRequest, AuthenticatedUser } from '../server/types/api.ts';
import { buildApiUrlWithBase, normalizeApiBaseUrl } from '../src/lib/apiClient.ts';
import {
  getPasswordChecks,
  getPasswordRecoveryRedirectUrl,
  parseRecoveryErrorMessage,
  validatePasswordStrength,
} from '../src/lib/passwordPolicy.ts';

let server: http.Server;
let baseUrl = '';

const VERCEL_ORIGIN_PRIMARY = 'https://univexa-2026-two.vercel.app';
const VERCEL_ORIGIN_HAJIRA = 'https://univexa-2026-hajiras-projects-2bc34f9f.vercel.app';
const VERCEL_PREVIEW_APPROVED = 'https://univexa-2026-git-feature-auth.vercel.app';
const DISALLOWED_VERCEL_APP = 'https://unrelated-other-app.vercel.app';
const DISALLOWED_ORIGIN = 'https://unauthorized-origin.example.com';

const makeUser = (overrides: Partial<AuthenticatedUser>): AuthenticatedUser => ({
  id: '00000000-0000-4000-8000-000000000001',
  email: 'synthetic-user@example.edu',
  fullName: 'Test User',
  role: 'student',
  accountStatus: 'Active',
  avatarUrl: null,
  collegeId: '00000000-0000-4000-8000-000000000099',
  collegeName: 'Synthetic Institute of Technology',
  membershipStatus: 'Active',
  collegeVerificationStatus: 'Approved',
  ...overrides,
});

const runMiddleware = (
  mw: (req: AuthenticatedRequest, res: any, next: (err?: unknown) => void) => void,
  user?: AuthenticatedUser
): Promise<unknown> =>
  new Promise((resolve) => {
    const req = { user } as AuthenticatedRequest;
    mw(req, {}, (err?: unknown) => resolve(err ?? null));
  });

before(async () => {
  const app = await createApp({
    isProd: true,
    enableVite: false,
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

test('1. CORS allows both Vercel production origins and approved Univexa preview origins', async () => {
  for (const origin of [VERCEL_ORIGIN_PRIMARY, VERCEL_ORIGIN_HAJIRA, VERCEL_PREVIEW_APPROVED]) {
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

test('2. CORS rejects unrelated origins (including unrelated *.vercel.app) while preserving CORS on error responses', async () => {
  for (const blocked of [DISALLOWED_ORIGIN, DISALLOWED_VERCEL_APP]) {
    const blockedRes = await fetch(`${baseUrl}/api/public/health`, {
      headers: { Origin: blocked },
    });
    assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
  }
  assert.equal(isExplicitlyApprovedPreviewOrigin(DISALLOWED_VERCEL_APP), false);
  assert.equal(isExplicitlyApprovedPreviewOrigin(VERCEL_PREVIEW_APPROVED), true);

  const allowedErrRes = await fetch(`${baseUrl}/api/auth/bootstrap`, {
    headers: { Origin: VERCEL_ORIGIN_HAJIRA },
  });
  assert.equal(allowedErrRes.status, 401);
  assert.equal(allowedErrRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_HAJIRA);
});

test('3. OPTIONS preflight returns 204 with required methods and headers', async () => {
  const res = await fetch(`${baseUrl}/api/auth/complete-onboarding`, {
    method: 'OPTIONS',
    headers: {
      Origin: VERCEL_ORIGIN_PRIMARY,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type, Authorization, apikey, x-client-info',
    },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);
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
      headers: { Origin: VERCEL_ORIGIN_PRIMARY },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);
    const body = (await res.json()) as { colleges: unknown[] };
    assert.ok(Array.isArray(body.colleges));
  }
});

test('5. GET /api/settings and /api/public/settings return JSON with CORS headers', async () => {
  for (const path of ['/api/settings', '/api/public/settings']) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { Origin: VERCEL_ORIGIN_HAJIRA },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_HAJIRA);
    const body = (await res.json()) as { maintenanceBanner: string; maxUploadSizeMb: number };
    assert.equal(typeof body.maintenanceBanner, 'string');
    assert.equal(typeof body.maxUploadSizeMb, 'number');
  }
});

test('6. Protected auth endpoints (/me, /bootstrap, /complete-onboarding) reject missing or invalid tokens with CORS', async () => {
  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Origin: VERCEL_ORIGIN_PRIMARY },
  });
  assert.equal(meRes.status, 401);
  assert.equal(meRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);

  const onboardRes = await fetch(`${baseUrl}/api/auth/complete-onboarding`, {
    method: 'POST',
    headers: {
      Origin: VERCEL_ORIGIN_PRIMARY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ mode: 'login', requestedRole: 'student' }),
  });
  assert.equal(onboardRes.status, 401);
  assert.equal(onboardRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);

  const invalidRes = await fetch(`${baseUrl}/api/auth/bootstrap`, {
    headers: {
      Origin: VERCEL_ORIGIN_PRIMARY,
      Authorization: 'Bearer expired.or.invalid.token',
    },
  });
  assert.ok(invalidRes.status === 401 || invalidRes.status === 503);
  assert.equal(invalidRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);
});

test('7. Admin bootstrap rejects unauthorized synthetic credentials & short passwords without privilege escalation', async () => {
  const badSchemaRes = await fetch(`${baseUrl}/api/auth/admin-bootstrap`, {
    method: 'POST',
    headers: {
      Origin: VERCEL_ORIGIN_PRIMARY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: 'not-an-email', password: '123' }),
  });
  assert.equal(badSchemaRes.status, 400);
  assert.equal(badSchemaRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);

  const wrongCredsRes = await fetch(`${baseUrl}/api/auth/admin-bootstrap`, {
    method: 'POST',
    headers: {
      Origin: VERCEL_ORIGIN_PRIMARY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: 'synthetic-nonadmin@example.com',
      password: 'WrongSyntheticPassword@1',
    }),
  });
  assert.ok(wrongCredsRes.status === 403 || wrongCredsRes.status === 503);
  assert.equal(wrongCredsRes.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);
});

test('8. Student and Staff status enforcement blocks Suspended and Pending accounts', async () => {
  assert.doesNotThrow(() =>
    assertWorkspaceBootstrapAllowed(makeUser({ role: 'student', membershipStatus: 'Active' }))
  );
  assert.throws(
    () =>
      assertWorkspaceBootstrapAllowed(
        makeUser({ role: 'student', membershipStatus: 'Suspended' })
      ),
    /suspended/i
  );
  assert.throws(
    () => assertWorkspaceBootstrapAllowed(makeUser({ role: 'student', accountStatus: 'Suspended' })),
    /suspended/i
  );

  assert.doesNotThrow(() =>
    assertWorkspaceBootstrapAllowed(makeUser({ role: 'staff', membershipStatus: 'Active' }))
  );
  assert.throws(
    () => assertWorkspaceBootstrapAllowed(makeUser({ role: 'staff', membershipStatus: 'Pending' })),
    /pending authorization/i
  );
  assert.throws(
    () => assertWorkspaceBootstrapAllowed(makeUser({ role: 'staff', membershipStatus: 'Suspended' })),
    /suspended/i
  );

  const staffPendingErr = (await runMiddleware(
    requireApprovedInstitutionAccess(),
    makeUser({ role: 'staff', membershipStatus: 'Pending' })
  )) as { statusCode?: number; code?: string } | null;
  assert.equal(staffPendingErr?.statusCode, 403);
  assert.equal(staffPendingErr?.code, 'STAFF_PENDING');
});

test('9. College lifecycle enforcement blocks Pending, Rejected, and Suspended institutions while allowing Approved', async () => {
  assert.doesNotThrow(() =>
    assertWorkspaceBootstrapAllowed(
      makeUser({
        role: 'college',
        membershipStatus: 'Active',
        collegeVerificationStatus: 'Approved',
      })
    )
  );

  for (const [status, expectedCode] of [
    ['Pending', 'COLLEGE_PENDING'],
    ['Rejected', 'COLLEGE_REJECTED'],
    ['Suspended', 'COLLEGE_SUSPENDED'],
  ] as const) {
    assert.throws(() =>
      assertWorkspaceBootstrapAllowed(
        makeUser({
          role: 'college',
          membershipStatus: status === 'Suspended' ? 'Suspended' : 'Pending',
          collegeVerificationStatus: status,
        })
      )
    );

    const err = (await runMiddleware(
      requireApprovedInstitutionAccess(),
      makeUser({
        role: 'college',
        membershipStatus: status === 'Suspended' ? 'Suspended' : 'Pending',
        collegeVerificationStatus: status,
      })
    )) as { statusCode?: number; code?: string } | null;
    assert.equal(err?.statusCode, 403);
    assert.equal(err?.code, expectedCode);
  }
});

test('10. Cross-role authorization middleware prevents Student/Staff/College from accessing higher-privilege routes', async () => {
  const studentAdminErr = (await runMiddleware(
    authorizeRole('admin'),
    makeUser({ role: 'student' })
  )) as { statusCode?: number; code?: string } | null;
  assert.equal(studentAdminErr?.statusCode, 403);
  assert.equal(studentAdminErr?.code, 'FORBIDDEN');

  const studentCollegeErr = (await runMiddleware(
    authorizeRole('college', 'admin'),
    makeUser({ role: 'student' })
  )) as { statusCode?: number } | null;
  assert.equal(studentCollegeErr?.statusCode, 403);

  const staffCollegeErr = (await runMiddleware(
    authorizeRole('college', 'admin'),
    makeUser({ role: 'staff' })
  )) as { statusCode?: number } | null;
  assert.equal(staffCollegeErr?.statusCode, 403);

  const collegeAdminErr = (await runMiddleware(
    authorizeRole('admin'),
    makeUser({ role: 'college' })
  )) as { statusCode?: number } | null;
  assert.equal(collegeAdminErr?.statusCode, 403);

  const adminPass = await runMiddleware(
    authorizeRole('admin'),
    makeUser({ role: 'admin', collegeId: null })
  );
  assert.equal(adminPass, null);
});

test('11. Protected role routes deny unauthenticated HTTP requests with JSON + CORS', async () => {
  for (const [method, endpoint] of [
    ['POST', '/api/admin/colleges'],
    ['PUT', '/api/student/profile'],
    ['POST', '/api/college/staff'],
    ['POST', '/api/staff/class-records'],
  ] as const) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers: {
        Origin: VERCEL_ORIGIN_PRIMARY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 401);
    assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);
  }
});

test('12. URL normalization & database security migration 004 completeness checks', async () => {
  assert.equal(normalizeOrigin('https://univexa-2026-two.vercel.app/'), VERCEL_ORIGIN_PRIMARY);
  assert.deepEqual(
    parseAllowedOrigins(['https://univexa-2026-two.vercel.app/, http://localhost:5173/']),
    [VERCEL_ORIGIN_PRIMARY, 'http://localhost:5173']
  );

  assert.equal(
    normalizeApiBaseUrl('https://univexa-2026.onrender.com/api/'),
    'https://univexa-2026.onrender.com'
  );
  assert.equal(
    buildApiUrlWithBase('https://univexa-2026.onrender.com', '/api/auth/bootstrap'),
    'https://univexa-2026.onrender.com/api/auth/bootstrap'
  );
  assert.throws(
    () => buildApiUrlWithBase('', '/api/auth/bootstrap', 'univexa-2026-two.vercel.app'),
    /VITE_API_BASE_URL is not configured/
  );

  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/004_security_and_auth_hardening.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.match(sql, /ALTER FUNCTION public\.set_updated_at\(\) SET search_path = public, pg_temp;/);
  assert.match(
    sql,
    /ALTER FUNCTION public\.normalize_college_key\(TEXT\) SET search_path = public, pg_temp;/
  );
  assert.match(
    sql,
    /REVOKE ALL ON FUNCTION public\.handle_new_auth_user\(\) FROM PUBLIC, anon, authenticated;/
  );
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.is_admin\(\) FROM PUBLIC, anon;/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.is_admin\(\) TO authenticated, service_role;/);
});

test('13. POST /api/auth/verify-password rejects unauthenticated requests with CORS', async () => {
  const res = await fetch(`${baseUrl}/api/auth/verify-password`, {
    method: 'POST',
    headers: {
      Origin: VERCEL_ORIGIN_PRIMARY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ currentPassword: 'AnySyntheticPassword@1' }),
  });
  assert.equal(res.status, 401);
  assert.equal(res.headers.get('access-control-allow-origin'), VERCEL_ORIGIN_PRIMARY);
});

test('14. Password strength rules, recovery error parsing, and redirect URL sanitization', async () => {
  assert.equal(validatePasswordStrength(''), 'Please enter a password.');
  assert.ok(validatePasswordStrength('Short@1') !== null);
  assert.ok(validatePasswordStrength('alllower123@') !== null);
  assert.ok(validatePasswordStrength('ALLUPPER123@') !== null);
  assert.ok(validatePasswordStrength('NoNumberHere@') !== null);
  assert.ok(validatePasswordStrength('NoSpecial1234') !== null);
  assert.equal(validatePasswordStrength('ValidPass@2026'), null);

  const checks = getPasswordChecks('ValidPass@2026');
  assert.equal(checks.every((c) => c.met), true);

  const expiredMsg = parseRecoveryErrorMessage({
    error: 'access_denied',
    errorCode: 'otp_expired',
    errorDescription: 'Email link is invalid or has expired',
  });
  assert.match(expiredMsg, /expired|already been used/i);

  const invalidMsg = parseRecoveryErrorMessage({
    error: 'access_denied',
    errorDescription: 'Invalid+token',
  });
  assert.equal(invalidMsg, 'Invalid token');

  assert.equal(
    getPasswordRecoveryRedirectUrl('', 'https://univexa-2026-two.vercel.app/login'),
    'https://univexa-2026-two.vercel.app'
  );
  assert.equal(
    getPasswordRecoveryRedirectUrl('http://localhost:3000/reset', ''),
    'http://localhost:3000'
  );
  assert.equal(
    getPasswordRecoveryRedirectUrl('javascript:alert(1)', ''),
    undefined
  );
});

test('15. SEO sitemap.xml, robots.txt, and vercel.json preserve static content types and exclude API/auth routes', async () => {
  const sitemapPath = path.resolve(process.cwd(), 'public/sitemap.xml');
  const robotsPath = path.resolve(process.cwd(), 'public/robots.txt');
  const vercelPath = path.resolve(process.cwd(), 'vercel.json');

  const sitemap = fs.readFileSync(sitemapPath, 'utf8');
  assert.match(sitemap, /<loc>https:\/\/univexa-2026-two\.vercel\.app\/<\/loc>/);
  assert.doesNotMatch(sitemap, /\/(api|admin|dashboard|login|register|career|profile)\b/i);

  const robots = fs.readFileSync(robotsPath, 'utf8');
  assert.match(robots, /Disallow:\s*\/api\//);
  assert.match(robots, /Sitemap:\s*https:\/\/univexa-2026-two\.vercel\.app\/sitemap\.xml/);

  const vercel = JSON.parse(fs.readFileSync(vercelPath, 'utf8')) as {
    headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    rewrites?: Array<{ source: string; destination: string }>;
  };

  const rewriteSource = vercel.rewrites?.[0]?.source ?? '';
  assert.match(rewriteSource, /sitemap/);
  assert.match(rewriteSource, /robots/);

  const sitemapHeader = vercel.headers?.find((h) => h.source === '/sitemap.xml');
  const robotsHeader = vercel.headers?.find((h) => h.source === '/robots.txt');
  assert.match(
    sitemapHeader?.headers.find((h) => h.key.toLowerCase() === 'content-type')?.value ?? '',
    /application\/xml/
  );
  assert.match(
    robotsHeader?.headers.find((h) => h.key.toLowerCase() === 'content-type')?.value ?? '',
    /text\/plain/
  );
});


