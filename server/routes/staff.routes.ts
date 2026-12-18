import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { authorizeRole, requireApprovedInstitutionAccess } from '../middleware/authorizeRole.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { getSupabaseAdmin } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate, authorizeRole('staff', 'college', 'admin'), requireApprovedInstitutionAccess());

const updateStaffProfileSchema = z.object({
  name: z.string().trim().max(150).optional(),
  email: z.string().trim().email().optional(),
  department: z.string().trim().max(120).optional(),
  designation: z.string().trim().max(120).optional(),
});

const mentorNoteSchema = z.object({
  note: z.string().trim().max(2000),
});

router.put(
  '/profile',
  validateBody(updateStaffProfileSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof updateStaffProfileSchema>;

    if (body.name !== undefined) {
      await supabase.from('profiles').update({ full_name: body.name }).eq('id', user.id);
    }

    const { data: existing } = await supabase
      .from('staff_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    const { data: updated, error } = await supabase
      .from('staff_profiles')
      .upsert(
        {
          user_id: user.id,
          college_id: existing?.college_id ?? user.collegeId ?? null,
          college_name: existing?.college_name || user.collegeName || '',
          department: body.department ?? existing?.department ?? '',
          designation: body.designation ?? existing?.designation ?? 'Faculty',
        },
        { onConflict: 'user_id' }
      )
      .select()
      .single();

    if (error || !updated) throw new ApiError(500, 'Failed to update staff profile.');

    res.json({
      staffProfile: {
        name: body.name ?? user.fullName,
        email: user.email,
        department: updated.department,
        college: updated.college_name,
      },
    });
  })
);

router.put(
  '/class-records/:recordId/note',
  validateBody(mentorNoteSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { recordId } = req.params;
    const { note } = req.body as z.infer<typeof mentorNoteSchema>;

    const { data: record } = await supabase
      .from('class_student_records')
      .select('*')
      .eq('id', recordId)
      .maybeSingle();

    if (!record) throw new ApiError(404, 'Class student record not found.');
    if (user.role !== 'admin' && record.college_id !== user.collegeId) {
      throw new ApiError(403, 'Cannot edit mentor notes outside your institution.');
    }

    const { data: existingNote } = await supabase
      .from('mentor_notes')
      .select('id')
      .eq('class_student_record_id', recordId)
      .eq('staff_user_id', user.id)
      .maybeSingle();

    if (existingNote) {
      await supabase.from('mentor_notes').update({ note }).eq('id', existingNote.id);
    } else {
      await supabase.from('mentor_notes').insert({
        college_id: record.college_id,
        staff_user_id: user.id,
        class_student_record_id: recordId,
        student_user_id: record.student_user_id,
        note,
      });
    }

    res.json({ ok: true, note });
  })
);

const addClassRecordSchema = z.object({
  rollNo: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(150),
  classSection: z.string().trim().min(1).max(80),
  attendancePct: z.number().min(0).max(100).default(85),
  cgpa: z.number().min(0).max(10).default(7.5),
  assignmentsDone: z.number().int().min(0).default(0),
  assignmentsTotal: z.number().int().min(1).default(10),
  careerReadinessPct: z.number().min(0).max(100).default(65),
  hackathonsJoined: z.number().int().min(0).default(0),
  skills: z.array(z.string().trim()).default([]),
  mentorNote: z.string().trim().max(2000).optional().default(''),
});

router.post(
  '/class-records',
  validateBody(addClassRecordSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    if (!user.collegeId) {
      throw new ApiError(400, 'Your staff account must be linked to an institution before adding class records.');
    }
    const body = req.body as z.infer<typeof addClassRecordSchema>;

    const { data: created, error } = await supabase
      .from('class_student_records')
      .insert({
        college_id: user.collegeId,
        roll_no: body.rollNo.toUpperCase(),
        name: body.name,
        class_section: body.classSection,
        attendance_pct: body.attendancePct,
        cgpa: body.cgpa,
        assignments_done: body.assignmentsDone,
        assignments_total: body.assignmentsTotal,
        career_readiness_pct: body.careerReadinessPct,
        hackathons_joined: body.hackathonsJoined,
        skills: body.skills,
        created_by: user.id,
      })
      .select()
      .single();

    if (error || !created) throw new ApiError(500, error?.message || 'Failed to add class student record.');

    if (body.mentorNote.trim()) {
      await supabase.from('mentor_notes').insert({
        college_id: user.collegeId,
        staff_user_id: user.id,
        class_student_record_id: created.id,
        note: body.mentorNote.trim(),
      });
    }

    res.status(201).json({
      record: {
        id: created.id,
        rollNo: created.roll_no,
        name: created.name,
        classSection: created.class_section,
        attendancePct: Number(created.attendance_pct),
        cgpa: Number(created.cgpa),
        assignmentsDone: created.assignments_done,
        assignmentsTotal: created.assignments_total,
        careerReadinessPct: Number(created.career_readiness_pct),
        hackathonsJoined: created.hackathons_joined,
        skills: created.skills ?? [],
        mentorNote: body.mentorNote.trim(),
      },
    });
  })
);

export default router;
