import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { authorizeRole } from '../middleware/authorizeRole.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { getSupabaseAdmin, normalizeCollegeName } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate);

const updateStudentProfileSchema = z.object({
  name: z.string().trim().max(150).optional(),
  email: z.string().trim().email().optional(),
  rollNo: z.string().trim().max(60).optional(),
  college: z.string().trim().max(200).optional(),
  branch: z.string().trim().max(120).optional(),
  semester: z.string().trim().max(60).optional(),
  section: z.string().trim().max(30).optional(),
  cgpa: z.string().trim().max(20).optional(),
  bio: z.string().trim().max(1000).optional(),
  skills: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
      })
    )
    .optional(),
  goals: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().trim().min(1).max(160),
        targetCompany: z.string().trim().max(120).default('Tech Product Teams'),
        timeline: z.string().trim().max(60).default('2026'),
        progress: z.number().int().min(0).max(100).default(25),
      })
    )
    .optional(),
});

router.put(
  '/profile',
  authorizeRole('student', 'admin'),
  validateBody(updateStudentProfileSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof updateStudentProfileSchema>;

    if (body.name !== undefined) {
      await supabase.from('profiles').update({ full_name: body.name }).eq('id', user.id);
    }

    const { data: currentProfile } = await supabase
      .from('student_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    let resolvedCollegeId = currentProfile?.college_id ?? user.collegeId ?? null;
    const resolvedCollegeName =
      body.college !== undefined ? body.college : currentProfile?.college_name || user.collegeName || '';

    if (body.college !== undefined && body.college.trim()) {
      const norm = normalizeCollegeName(body.college);
      const { data: matchedCol } = await supabase
        .from('colleges')
        .select('id, college_name')
        .eq('normalized_name', norm)
        .maybeSingle();

      if (matchedCol) {
        resolvedCollegeId = matchedCol.id;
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
    }

    const hasStudentScalarUpdates =
      body.rollNo !== undefined ||
      body.college !== undefined ||
      body.branch !== undefined ||
      body.semester !== undefined ||
      body.section !== undefined ||
      body.cgpa !== undefined ||
      body.bio !== undefined;

    if (hasStudentScalarUpdates || !currentProfile) {
      const { error: upsertErr } = await supabase.from('student_profiles').upsert(
        {
          user_id: user.id,
          college_id: resolvedCollegeId,
          college_name: resolvedCollegeName,
          roll_number: body.rollNo !== undefined ? body.rollNo.toUpperCase() : currentProfile?.roll_number || '',
          branch: body.branch !== undefined ? body.branch : currentProfile?.branch || '',
          semester: body.semester !== undefined ? body.semester : currentProfile?.semester || '',
          section: body.section !== undefined ? body.section : currentProfile?.section || '',
          cgpa: body.cgpa !== undefined ? body.cgpa : currentProfile?.cgpa || '',
          bio: body.bio !== undefined ? body.bio : currentProfile?.bio || '',
        },
        { onConflict: 'user_id' }
      );
      if (upsertErr) throw new ApiError(500, 'Failed to save student profile.');
    }

    if (body.skills !== undefined) {
      await supabase.from('student_skills').delete().eq('user_id', user.id);
      if (body.skills.length > 0) {
        const seen = new Set<string>();
        const rows = body.skills
          .filter((s) => {
            const key = s.name.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .map((s) => ({
            user_id: user.id,
            skill_name: s.name,
            level: s.level,
          }));
        if (rows.length > 0) {
          await supabase.from('student_skills').insert(rows);
        }
      }
    }

    if (body.goals !== undefined) {
      await supabase.from('career_goals').delete().eq('user_id', user.id);
      if (body.goals.length > 0) {
        const goalRows = body.goals.map((g) => ({
          user_id: user.id,
          title: g.title,
          target_company: g.targetCompany || 'Tech Product Teams',
          timeline: g.timeline || '2026',
          progress: g.progress ?? 25,
        }));
        await supabase.from('career_goals').insert(goalRows);
      }
    }

    const [spRes, skillsRes, goalsRes] = await Promise.all([
      supabase.from('student_profiles').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('student_skills').select('skill_name, level').eq('user_id', user.id),
      supabase.from('career_goals').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
    ]);

    res.json({
      studentProfile: {
        name: body.name ?? user.fullName,
        email: user.email,
        college: spRes.data?.college_name || '',
        branch: spRes.data?.branch || '',
        semester: spRes.data?.semester || '',
        section: spRes.data?.section || '',
        rollNo: spRes.data?.roll_number || '',
        cgpa: spRes.data?.cgpa || '',
        bio: spRes.data?.bio || '',
        skills: (skillsRes.data ?? []).map((s) => ({ name: s.skill_name, level: s.level })),
        goals: (goalsRes.data ?? []).map((g) => ({
          id: g.id,
          title: g.title,
          targetCompany: g.target_company,
          timeline: g.timeline,
          progress: g.progress,
        })),
      },
    });
  })
);

export default router;
