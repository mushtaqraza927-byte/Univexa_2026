import type { NextFunction, Response } from 'express';
import { ApiError, type AuthenticatedRequest, type AuthenticatedUser, type UserRole } from '../types/api.ts';
import { getSupabaseAdmin } from '../utils/supabaseAdmin.ts';

const extractBearerToken = (req: AuthenticatedRequest): string | null => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
};

const hydrateAuthenticatedUser = async (userId: string, fallbackEmail: string): Promise<AuthenticatedUser> => {
  const supabase = getSupabaseAdmin();

  const { data: profile, error: profileErr } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, account_status, avatar_url')
    .eq('id', userId)
    .maybeSingle();

  if (profileErr) {
    throw new ApiError(500, `Failed to load user profile: ${profileErr.message}`, 'PROFILE_LOAD_ERROR');
  }

  const role = (profile?.role as UserRole) || 'student';
  const accountStatus = (profile?.account_status as AuthenticatedUser['accountStatus']) || 'Active';

  if (accountStatus === 'Suspended') {
    throw new ApiError(403, 'Your account has been suspended by an administrator.', 'ACCOUNT_SUSPENDED');
  }

  let collegeId: string | null = null;
  let collegeName = '';
  let membershipStatus: string | null = null;
  let collegeVerificationStatus: string | null = null;

  const { data: membership } = await supabase
    .from('college_memberships')
    .select('college_id, status, colleges(college_name, verification_status)')
    .eq('user_id', userId)
    .order('approved_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (membership) {
    collegeId = membership.college_id;
    membershipStatus = membership.status;
    const relCollege = membership.colleges as unknown as {
      college_name?: string;
      verification_status?: string;
    } | null;
    if (relCollege?.college_name) {
      collegeName = relCollege.college_name;
    }
    if (relCollege?.verification_status) {
      collegeVerificationStatus = relCollege.verification_status;
    }
  }

  if (role === 'student' && (!collegeId || !collegeName)) {
    const { data: stuProf } = await supabase
      .from('student_profiles')
      .select('college_id, college_name')
      .eq('user_id', userId)
      .maybeSingle();
    if (stuProf) {
      collegeId = collegeId || stuProf.college_id;
      collegeName = collegeName || stuProf.college_name || '';
    }
  } else if (role === 'staff' && (!collegeId || !collegeName)) {
    const { data: staffProf } = await supabase
      .from('staff_profiles')
      .select('college_id, college_name')
      .eq('user_id', userId)
      .maybeSingle();
    if (staffProf) {
      collegeId = collegeId || staffProf.college_id;
      collegeName = collegeName || staffProf.college_name || '';
    }
  }

  if (collegeId && !collegeVerificationStatus) {
    const { data: colRow } = await supabase
      .from('colleges')
      .select('verification_status')
      .eq('id', collegeId)
      .maybeSingle();
    collegeVerificationStatus = colRow?.verification_status ?? null;
  }

  return {
    id: userId,
    email: profile?.email || fallbackEmail,
    fullName: profile?.full_name || '',
    role,
    accountStatus,
    avatarUrl: profile?.avatar_url ?? null,
    collegeId,
    collegeName,
    membershipStatus,
    collegeVerificationStatus,
  };
};

export const authenticate = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new ApiError(401, 'Authentication required. Please sign in to continue.', 'UNAUTHORIZED');
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      throw new ApiError(401, error?.message || 'Session expired or invalid. Please sign in again.', 'INVALID_TOKEN');
    }

    req.user = await hydrateAuthenticatedUser(data.user.id, data.user.email || '');
    next();
  } catch (err) {
    next(err);
  }
};

export const optionalAuthenticate = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const supabase = getSupabaseAdmin();
    const { data } = await supabase.auth.getUser(token);
    if (data?.user) {
      req.user = await hydrateAuthenticatedUser(data.user.id, data.user.email || '');
    }
    next();
  } catch {
    next();
  }
};
