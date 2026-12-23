import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { authRateLimiter } from '../middleware/rateLimiter.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { buildWorkspaceBootstrap } from '../services/bootstrapService.ts';
import { ApiError, type AuthenticatedRequest, type AuthenticatedUser } from '../types/api.ts';
import {
  getSupabaseAdmin,
  getSupabaseConfig,
  logAuditEvent,
  normalizeCollegeName,
} from '../utils/supabaseAdmin.ts';

const router = Router();

export const assertWorkspaceBootstrapAllowed = (user: AuthenticatedUser): void => {
  if (user.accountStatus === 'Suspended') {
    throw new ApiError(403, 'Your account has been suspended by an administrator.', 'ACCOUNT_SUSPENDED');
  }
  if (user.role === 'admin') return;

  if (user.role === 'college') {
    if (!user.collegeId) {
      throw new ApiError(403, 'Institution registration is incomplete or awaiting approval.', 'COLLEGE_REQUIRED');
    }
    if (user.collegeVerificationStatus === 'Suspended') {
      throw new ApiError(403, 'This institution account is currently suspended by Admin.', 'COLLEGE_SUSPENDED');
    }
    if (user.collegeVerificationStatus === 'Rejected') {
      throw new ApiError(403, 'This institution verification request was rejected.', 'COLLEGE_REJECTED');
    }
    if (user.collegeVerificationStatus !== 'Approved' || user.membershipStatus !== 'Active') {
      throw new ApiError(403, 'Your institution registration is pending Admin approval.', 'COLLEGE_PENDING');
    }
    return;
  }

  if (user.role === 'staff') {
    if (user.membershipStatus === 'Suspended') {
      throw new ApiError(403, 'Your faculty access has been suspended by your institution.', 'STAFF_SUSPENDED');
    }
    if (user.membershipStatus !== 'Active') {
      throw new ApiError(
        403,
        'Your faculty registration is pending authorization from your College Portal administrator.',
        'STAFF_PENDING'
      );
    }
    if (user.collegeVerificationStatus === 'Suspended' || user.collegeVerificationStatus === 'Rejected') {
      throw new ApiError(403, 'Your associated institution is currently inactive.', 'COLLEGE_INACTIVE');
    }
    return;
  }

  if (user.role === 'student') {
    if (user.membershipStatus === 'Suspended' || user.membershipStatus === 'Rejected') {
      throw new ApiError(
        403,
        'Your student membership for this institution has been suspended.',
        'MEMBERSHIP_SUSPENDED'
      );
    }
    if (user.collegeVerificationStatus === 'Suspended') {
      throw new ApiError(403, 'Your institution account is currently suspended.', 'COLLEGE_SUSPENDED');
    }
  }
};

const safeSecretEquals = (a: string, b: string): boolean => {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

const onboardingSchema = z.object({
  mode: z.enum(['login', 'register', 'oauth']).default('login'),
  requestedRole: z.enum(['student', 'college', 'staff', 'admin', 'auto']).default('student'),
  fullName: z.string().trim().max(150).optional().default(''),
  collegeName: z.string().trim().max(200).optional().default(''),
  usn: z.string().trim().max(60).optional().default(''),
  aisheCode: z.string().trim().max(60).optional().default(''),
  location: z.string().trim().max(150).optional().default('India'),
  department: z.string().trim().max(120).optional().default(''),
});

const adminBootstrapSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8),
});

const verifyPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(256),
});

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  })
);

/**
 * Verifies the signed-in user's current password server-side using an ephemeral,
 * non-persisted Supabase Auth client so the caller's active session is untouched.
 * Never accepts a target email from the request body and never logs/stores passwords.
 */
router.post(
  '/verify-password',
  authRateLimiter,
  authenticate,
  validateBody(verifyPasswordSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = req.user;
    if (!user?.email) {
      throw new ApiError(401, 'Authentication required.', 'UNAUTHORIZED');
    }

    const { url, anonKey } = getSupabaseConfig();
    if (!url || !anonKey) {
      throw new ApiError(
        503,
        'Supabase authentication is not configured on the server.',
        'SUPABASE_NOT_CONFIGURED'
      );
    }

    const { currentPassword } = req.body as z.infer<typeof verifyPasswordSchema>;
    const ephemeralClient = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data, error } = await ephemeralClient.auth.signInWithPassword({
      email: user.email.trim().toLowerCase(),
      password: currentPassword,
    });

    if (error || !data?.session || data.user?.id !== user.id) {
      throw new ApiError(401, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
    }

    await ephemeralClient.auth.signOut().catch(() => {});
    res.json({ verified: true });
  })
);

const assertStudentAuthorizedByCollege = async (params: {
  email: string;
  studentCollegeId?: string | null;
  studentCollegeName?: string;
  collegeList?: Array<{
    id: string;
    college_name: string;
    normalized_name: string;
    verification_status: string;
  }>;
}) => {
  const supabase = getSupabaseAdmin();
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new ApiError(403, 'You are not authorized by your institute.', 'STUDENT_NOT_AUTHORIZED');
  }

  const [{ data: emailRows }, fetchedColleges] = await Promise.all([
    supabase.from('authorized_students').select('*').ilike('email', cleanEmail),
    params.collegeList
      ? Promise.resolve(params.collegeList)
      : supabase
          .from('colleges')
          .select('id, college_name, normalized_name, verification_status')
          .then((res) => res.data ?? []),
  ]);

  const exactEmailMatches = (emailRows ?? []).filter(
    (row) => typeof row.email === 'string' && row.email.trim().toLowerCase() === cleanEmail
  );

  const activeEmailMatches = exactEmailMatches.filter((row) => row.status === 'Active');
  const suspendedEmailMatches = exactEmailMatches.filter((row) => row.status === 'Suspended');

  if (activeEmailMatches.length === 0) {
    if (suspendedEmailMatches.length > 0) {
      throw new ApiError(
        403,
        'Your student account is suspended by your institution.',
        'STUDENT_SUSPENDED'
      );
    }
    throw new ApiError(403, 'You are not authorized by your institute.', 'STUDENT_NOT_AUTHORIZED');
  }

  const normStudentCollege = normalizeCollegeName(params.studentCollegeName || '');
  const matchedPair = activeEmailMatches
    .map((allowRow) => ({
      allowRow,
      college: fetchedColleges.find((c) => c.id === allowRow.college_id),
    }))
    .find(({ allowRow, college }) => {
      if (!college) return false;
      if (normStudentCollege) {
        return college.normalized_name === normStudentCollege;
      }
      if (params.studentCollegeId) {
        return allowRow.college_id === params.studentCollegeId;
      }
      return true;
    });

  if (!matchedPair || !matchedPair.college) {
    throw new ApiError(403, 'You are not authorized by your institute.', 'STUDENT_NOT_AUTHORIZED');
  }

  if (matchedPair.college.verification_status === 'Suspended') {
    throw new ApiError(
      403,
      'This institution account is currently suspended by Admin.',
      'COLLEGE_SUSPENDED'
    );
  }
  if (matchedPair.college.verification_status === 'Rejected') {
    throw new ApiError(
      403,
      'Your institution account has been rejected.',
      'COLLEGE_REJECTED'
    );
  }

  return matchedPair;
};

router.get(
  '/bootstrap',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!req.user) throw new ApiError(401, 'Authentication required.');
    assertWorkspaceBootstrapAllowed(req.user);
    if (req.user.role === 'student') {
      await assertStudentAuthorizedByCollege({
        email: req.user.email,
        studentCollegeId: req.user.collegeId,
        studentCollegeName: req.user.collegeName,
      });
    }
    const state = await buildWorkspaceBootstrap(req.user);
    res.json(state);
  })
);

/**
 * Server-side Admin Bootstrap:
 * Ensures the platform Super Admin account configured via ADMIN_BOOTSTRAP_EMAIL & ADMIN_BOOTSTRAP_PASSWORD
 * exists in Supabase Auth, stays synced with the configured secret credentials, and has `profiles.role = 'admin'`.
 */
router.post(
  '/admin-bootstrap',
  authRateLimiter,
  validateBody(adminBootstrapSchema),
  asyncHandler(async (req, res) => {
    const envEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    const envPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
    if (!envEmail || !envPassword) {
      throw new ApiError(
        503,
        'Admin bootstrap is not configured on the server (set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD).'
      );
    }

    const { email, password } = req.body as z.infer<typeof adminBootstrapSchema>;
    if (!safeSecretEquals(email.toLowerCase(), envEmail) || !safeSecretEquals(password, envPassword)) {
      throw new ApiError(403, 'You are not authorized for Administrator access.');
    }

    const supabase = getSupabaseAdmin();

    // Locate existing auth user via profiles first, then paginate auth directory if needed
    let adminUser: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null = null;
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .ilike('email', envEmail)
      .maybeSingle();

    if (existingProfile?.id) {
      const { data: userById } = await supabase.auth.admin.getUserById(existingProfile.id);
      if (userById?.user) {
        adminUser = userById.user;
      }
    }

    if (!adminUser) {
      for (let page = 1; page <= 10; page++) {
        const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
          page,
          perPage: 200,
        });
        if (listErr) throw new ApiError(500, 'Failed to query auth directory.');
        const match = listData.users.find((u) => (u.email || '').toLowerCase() === envEmail);
        if (match) {
          adminUser = match;
          break;
        }
        if (listData.users.length < 200) break;
      }
    }

    if (!adminUser) {
      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email: envEmail,
        password: envPassword,
        email_confirm: true,
        user_metadata: { full_name: 'Platform Super Admin' },
      });
      if (createErr || !created.user) {
        throw new ApiError(500, createErr?.message || 'Failed to provision Admin auth user.');
      }
      adminUser = created.user;
    } else {
      const { data: updated, error: updateErr } = await supabase.auth.admin.updateUserById(adminUser.id, {
        password: envPassword,
        email_confirm: true,
        user_metadata: {
          ...(adminUser.user_metadata ?? {}),
          full_name: 'Platform Super Admin',
        },
      });
      if (updateErr) {
        throw new ApiError(500, updateErr.message || 'Failed to sync Admin auth credentials.');
      }
      if (updated?.user) {
        adminUser = updated.user;
      }
    }

    const { error: upsertErr } = await supabase.from('profiles').upsert(
      {
        id: adminUser.id,
        full_name: 'Platform Super Admin',
        email: envEmail,
        role: 'admin',
        account_status: 'Active',
      },
      { onConflict: 'id' }
    );
    if (upsertErr) {
      throw new ApiError(500, upsertErr.message || 'Failed to update Admin profile role.');
    }

    await logAuditEvent({
      actorId: adminUser.id,
      actorRole: 'admin',
      event: `Admin account verified and ready (${envEmail})`,
    });

    res.json({ ok: true, email: envEmail });
  })
);

/**
 * Post-authentication onboarding & institutional authorization verification.
 * Runs after Supabase Auth signUp / signInWithPassword / Google OAuth.
 */
router.post(
  '/complete-onboarding',
  authRateLimiter,
  authenticate,
  validateBody(onboardingSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const body = req.body as z.infer<typeof onboardingSchema>;
    if (body.mode === 'register') {
      throw new ApiError(
        403,
        'Public self-registration is disabled. Please sign in with an existing account.',
        'REGISTRATION_DISABLED'
      );
    }
    const supabase = getSupabaseAdmin();
    const cleanEmail = user.email.trim().toLowerCase();

    const { data: authUserData } = await supabase.auth.admin.getUserById(user.id);
    const authMeta = (authUserData?.user?.user_metadata ?? {}) as Record<string, unknown>;
    const metaRequestedRole =
      typeof authMeta.requested_role === 'string' ? authMeta.requested_role : '';
    const effectiveCollegeInput =
      body.collegeName ||
      (typeof authMeta.college_name === 'string' ? authMeta.college_name.trim() : '');
    const effectiveUsnInput =
      body.usn || (typeof authMeta.usn === 'string' ? authMeta.usn.trim() : '');

    const displayName =
      body.fullName ||
      user.fullName ||
      (typeof authMeta.full_name === 'string' ? authMeta.full_name.trim() : '') ||
      (typeof authMeta.name === 'string' ? authMeta.name.trim() : '') ||
      cleanEmail.split('@')[0];

    // Ensure profile row exists and keep display name updated
    const { error: baseProfileErr } = await supabase.from('profiles').upsert(
      {
        id: user.id,
        email: cleanEmail,
        full_name: displayName,
        role: user.role || 'student',
        account_status: user.accountStatus || 'Active',
      },
      { onConflict: 'id' }
    );
    if (baseProfileErr) {
      throw new ApiError(500, `Failed to initialize user profile: ${baseProfileErr.message}`, 'PROFILE_UPSERT_ERROR');
    }

    // Fetch existing colleges
    const { data: colleges } = await supabase.from('colleges').select('*');
    const collegeList = colleges ?? [];

    let effectiveRole: 'student' | 'college' | 'staff' | 'admin';
    if (body.requestedRole === 'auto') {
      if (user.role === 'admin') {
        effectiveRole = 'admin';
      } else {
        const collegeByEmail = collegeList.find(
          (c) => c.official_email.toLowerCase() === cleanEmail
        );
        if (collegeByEmail) {
          effectiveRole = 'college';
        } else {
          const { data: activeStaffRows } = await supabase
            .from('authorized_staff')
            .select('id, status')
            .ilike('email', cleanEmail);
          const { data: activeMembership } = await supabase
            .from('college_memberships')
            .select('membership_type, status')
            .eq('user_id', user.id)
            .eq('status', 'Active')
            .limit(1)
            .maybeSingle();

          if (
            (activeStaffRows ?? []).some((s) => s.status === 'Active') ||
            activeMembership?.membership_type === 'staff'
          ) {
            effectiveRole = 'staff';
          } else if (activeMembership?.membership_type === 'college_admin') {
            effectiveRole = 'college';
          } else {
            effectiveRole = 'student';
          }
        }
      }
    } else {
      effectiveRole = body.requestedRole;
    }

    if (effectiveRole === 'admin') {
      if (user.role !== 'admin') {
        throw new ApiError(403, 'You are not authorized for Admin Panel access.');
      }
      res.json({ ok: true, role: 'admin', status: 'Active' });
      return;
    }

    // Prevent cross-role profile overwrites when an account with a distinct role logs in via the wrong portal
    if (user.role === 'admin') {
      throw new ApiError(
        403,
        'This account is registered as Platform Admin. Please sign in through the Admin Panel.',
        'ROLE_MISMATCH'
      );
    }

    if (body.mode === 'login' && user.role !== effectiveRole) {
      const roleLabel =
        user.role === 'college'
          ? 'College'
          : user.role === 'staff'
          ? 'Staff'
          : 'Student';
      throw new ApiError(
        403,
        `This account is registered as ${roleLabel}. Please use the ${roleLabel} Login portal.`,
        'ROLE_MISMATCH'
      );
    }

    const normInputCollege = normalizeCollegeName(effectiveCollegeInput);

    const findCollegeByInput = () => {
      if (normInputCollege) {
        return collegeList.find((c) => c.normalized_name === normInputCollege);
      }
      return undefined;
    };

    // ---------------- COLLEGE ROLE ----------------
    if (effectiveRole === 'college') {
      let matchedCollege = collegeList.find(
        (c) =>
          c.official_email.toLowerCase() === cleanEmail ||
          (body.aisheCode && c.aishe_code.toUpperCase() === body.aisheCode.toUpperCase())
      );

      if (!matchedCollege && normInputCollege) {
        matchedCollege = findCollegeByInput();
      }

      if (matchedCollege) {
        if (matchedCollege.verification_status === 'Suspended') {
          throw new ApiError(403, 'This institution account is currently suspended by Admin.');
        }
        if (matchedCollege.verification_status === 'Rejected') {
          throw new ApiError(403, 'This institution verification request was rejected.');
        }
        if (matchedCollege.verification_status === 'Pending') {
          throw new ApiError(403, 'Your institution registration is pending Admin approval.');
        }

        const isApproved = matchedCollege.verification_status === 'Approved';
        await supabase.from('profiles').update({ role: 'college' }).eq('id', user.id);
        await supabase.from('college_memberships').upsert(
          {
            user_id: user.id,
            college_id: matchedCollege.id,
            membership_type: 'college_admin',
            status: isApproved ? 'Active' : 'Pending',
            approved_at: isApproved ? new Date().toISOString() : null,
          },
          { onConflict: 'user_id,college_id' }
        );

        res.json({
          ok: true,
          role: 'college',
          collegeId: matchedCollege.id,
          verificationStatus: matchedCollege.verification_status,
        });
        return;
      }

      const canRegisterCollege =
        metaRequestedRole === 'college' && Boolean(effectiveCollegeInput);

      if (!canRegisterCollege) {
        throw new ApiError(403, 'You are not authorized by Admin. Register your institution first.');
      }

      if (!effectiveCollegeInput) {
        throw new ApiError(400, 'Please enter your College / Institution Name.');
      }

      const { data: newCollege, error: colErr } = await supabase
        .from('colleges')
        .insert({
          college_name: effectiveCollegeInput,
          aishe_code: body.aisheCode ? body.aisheCode.toUpperCase() : 'AISHE-PENDING',
          official_email: cleanEmail,
          location: body.location || 'India',
          verification_status: 'Pending',
          created_by: user.id,
        })
        .select()
        .single();

      if (colErr || !newCollege) {
        throw new ApiError(500, colErr?.message || 'Failed to submit college registration.');
      }

      await supabase.from('college_verification_requests').insert({
        college_id: newCollege.id,
        submitted_by: user.id,
        aishe_code: newCollege.aishe_code,
        official_email: cleanEmail,
        status: 'Pending',
      });

      await supabase.from('profiles').update({ role: 'college' }).eq('id', user.id);
      await supabase.from('college_memberships').upsert(
        {
          user_id: user.id,
          college_id: newCollege.id,
          membership_type: 'college_admin',
          status: 'Pending',
        },
        { onConflict: 'user_id,college_id' }
      );

      await logAuditEvent({
        actorId: user.id,
        actorRole: 'college',
        event: `Submitted new institution verification request: ${effectiveCollegeInput}`,
        entityType: 'college',
        entityId: newCollege.id,
      });

      res.status(201).json({
        ok: true,
        role: 'college',
        collegeId: newCollege.id,
        verificationStatus: 'Pending',
        message: 'Institution submitted for Admin approval.',
      });
      return;
    }

    // ---------------- STAFF ROLE ----------------
    if (effectiveRole === 'staff') {
      const { data: staffRows } = await supabase
        .from('authorized_staff')
        .select('*')
        .ilike('email', cleanEmail);

      const activeAllowlist = (staffRows ?? []).find((s) => s.status === 'Active');
      const suspendedAllowlist = (staffRows ?? []).find((s) => s.status === 'Suspended');

      if (suspendedAllowlist) {
        throw new ApiError(403, 'Your faculty access has been suspended by your institution.');
      }

      if (!activeAllowlist) {
        // Also check existing active membership
        const { data: existingMembership } = await supabase
          .from('college_memberships')
          .select('college_id, status')
          .eq('user_id', user.id)
          .eq('membership_type', 'staff')
          .eq('status', 'Active')
          .maybeSingle();

        if (!existingMembership) {
          throw new ApiError(403, 'You are not authorized by your institution.');
        }
      }

      const matchedCol = activeAllowlist
        ? collegeList.find((c) => c.id === activeAllowlist.college_id)
        : findCollegeByInput();

      if (matchedCol?.verification_status === 'Suspended') {
        throw new ApiError(403, 'This institution account is currently suspended by Admin.');
      }
      if (matchedCol?.verification_status === 'Rejected') {
        throw new ApiError(403, 'This institution verification request was rejected.');
      }

      const membershipStatus = activeAllowlist ? 'Active' : 'Pending';
      await supabase.from('profiles').update({ role: 'staff' }).eq('id', user.id);

      if (matchedCol) {
        await supabase.from('college_memberships').upsert(
          {
            user_id: user.id,
            college_id: matchedCol.id,
            membership_type: 'staff',
            status: membershipStatus,
            approved_at: membershipStatus === 'Active' ? new Date().toISOString() : null,
          },
          { onConflict: 'user_id,college_id' }
        );
      }

      await supabase.from('staff_profiles').upsert(
        {
          user_id: user.id,
          college_id: matchedCol?.id ?? null,
          college_name: matchedCol?.college_name || effectiveCollegeInput || '',
          department: activeAllowlist?.department || body.department || '',
          designation: activeAllowlist?.designation || 'Faculty',
        },
        { onConflict: 'user_id' }
      );

      res.status(membershipStatus === 'Pending' ? 201 : 200).json({
        ok: true,
        role: 'staff',
        collegeId: matchedCol?.id ?? null,
        membershipStatus,
        ...(membershipStatus === 'Pending'
          ? {
              message:
                'Faculty registration submitted. Your College Portal administrator must authorize your email before Staff Portal login is enabled.',
            }
          : {}),
      });
      return;
    }

    // ---------------- STUDENT ROLE ----------------
    const cleanUsn = effectiveUsnInput.toUpperCase();
    const { data: existingStudentProf } = await supabase
      .from('student_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    const { allowRow: activeStuAllow, college: matchedCol } =
      await assertStudentAuthorizedByCollege({
        email: cleanEmail,
        studentCollegeId: existingStudentProf?.college_id ?? user.collegeId,
        studentCollegeName:
          effectiveCollegeInput || existingStudentProf?.college_name || user.collegeName || '',
        collegeList,
      });

    if (matchedCol) {
      const { data: existingStuMembership } = await supabase
        .from('college_memberships')
        .select('status')
        .eq('user_id', user.id)
        .eq('college_id', matchedCol.id)
        .maybeSingle();

      if (
        existingStuMembership?.status === 'Suspended' ||
        existingStuMembership?.status === 'Rejected'
      ) {
        throw new ApiError(
          403,
          'Your student membership for this institution has been suspended.',
          'MEMBERSHIP_SUSPENDED'
        );
      }
    }

    const { error: stuProfileUpsertErr } = await supabase.from('profiles').upsert(
      {
        id: user.id,
        email: cleanEmail,
        full_name: displayName,
        role: 'student',
        account_status: 'Active',
      },
      { onConflict: 'id' }
    );
    if (stuProfileUpsertErr) {
      throw new ApiError(500, `Failed to save student profile: ${stuProfileUpsertErr.message}`, 'PROFILE_UPSERT_ERROR');
    }

    if (matchedCol) {
      await supabase.from('college_memberships').upsert(
        {
          user_id: user.id,
          college_id: matchedCol.id,
          membership_type: 'student',
          status: 'Active',
          approved_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,college_id' }
      );
    }

    const { error: studentDetailsErr } = await supabase.from('student_profiles').upsert(
      {
        user_id: user.id,
        college_id: matchedCol?.id ?? existingStudentProf?.college_id ?? null,
        college_name:
          matchedCol?.college_name ||
          effectiveCollegeInput ||
          existingStudentProf?.college_name ||
          '',
        roll_number: cleanUsn || activeStuAllow?.roll_no || existingStudentProf?.roll_number || '',
        branch: activeStuAllow?.branch || existingStudentProf?.branch || '',
        semester: activeStuAllow?.semester || existingStudentProf?.semester || '',
        section: activeStuAllow?.section || existingStudentProf?.section || '',
        cgpa: existingStudentProf?.cgpa || '',
        bio: existingStudentProf?.bio || '',
      },
      { onConflict: 'user_id' }
    );
    if (studentDetailsErr) {
      throw new ApiError(500, `Failed to save student academic details: ${studentDetailsErr.message}`, 'STUDENT_PROFILE_UPSERT_ERROR');
    }

    res.json({
      ok: true,
      role: 'student',
      collegeId: matchedCol?.id ?? existingStudentProf?.college_id ?? null,
      membershipStatus: 'Active',
    });
  })
);

export default router;
