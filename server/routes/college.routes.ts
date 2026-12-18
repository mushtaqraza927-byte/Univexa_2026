import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { authorizeRole, requireApprovedInstitutionAccess } from '../middleware/authorizeRole.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { getSupabaseAdmin, logAuditEvent } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate, authorizeRole('college', 'admin'), requireApprovedInstitutionAccess());

const collegeProfileSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  code: z.string().trim().max(60).optional(),
  location: z.string().trim().max(150).optional(),
  accreditation: z.string().trim().max(150).optional(),
  website: z.string().trim().max(250).optional(),
  placementEmail: z.string().trim().max(180).optional(),
  departments: z.array(z.string().trim()).optional(),
  about: z.string().trim().max(2000).optional(),
});

const addStaffSchema = z.object({
  name: z.string().trim().min(1).max(150),
  email: z.string().trim().min(2).max(180),
  department: z.string().trim().max(120).optional().default('General'),
  designation: z.string().trim().max(120).optional().default('Faculty'),
  assignedClasses: z.array(z.string().trim()).optional().default([]),
});

const importStaffSchema = z.object({
  staffList: z
    .array(
      addStaffSchema.extend({
        status: z.enum(['Active', 'Suspended']).optional().default('Active'),
      })
    )
    .min(1)
    .max(500),
});

const addStudentSchema = z.object({
  name: z.string().trim().min(1).max(150),
  email: z.string().trim().max(180).optional().default(''),
  rollNo: z.string().trim().min(1).max(60),
  branch: z.string().trim().max(100).optional().default('CSE'),
  semester: z.string().trim().max(60).optional().default('Semester 1'),
  section: z.string().trim().max(30).optional().default('A'),
});

const importStudentsSchema = z.object({
  studentList: z
    .array(
      addStudentSchema.extend({
        status: z.enum(['Active', 'Suspended']).optional().default('Active'),
      })
    )
    .min(1)
    .max(1000),
});

const ensureCollegeId = async (req: AuthenticatedRequest): Promise<string> => {
  if (req.user?.collegeId) return req.user.collegeId;
  throw new ApiError(400, 'No college associated with this account yet.');
};

router.put(
  '/profile',
  validateBody(collegeProfileSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const body = req.body as z.infer<typeof collegeProfileSchema>;
    const collegeId = req.user?.collegeId;

    if (!collegeId) {
      if (!body.name) {
        throw new ApiError(400, 'Institution Name is required to create your college profile.');
      }
      const { data: created, error } = await supabase
        .from('colleges')
        .insert({
          college_name: body.name,
          aishe_code: body.code || 'AISHE-PENDING',
          official_email: req.user!.email.toLowerCase(),
          location: body.location || 'India',
          accreditation: body.accreditation || '',
          website: body.website || '',
          placement_email: body.placementEmail || '',
          departments: body.departments || [],
          description: body.about || '',
          verification_status: 'Pending',
          created_by: req.user!.id,
        })
        .select()
        .single();

      if (error || !created) throw new ApiError(500, 'Failed to save college profile.');

      await supabase.from('college_memberships').upsert(
        {
          user_id: req.user!.id,
          college_id: created.id,
          membership_type: 'college_admin',
          status: 'Pending',
        },
        { onConflict: 'user_id,college_id' }
      );

      res.json({ college: created });
      return;
    }

    const patch: Record<string, unknown> = {};
    if (body.name !== undefined) patch.college_name = body.name;
    if (body.code !== undefined) patch.aishe_code = body.code;
    if (body.location !== undefined) patch.location = body.location;
    if (body.accreditation !== undefined) patch.accreditation = body.accreditation;
    if (body.website !== undefined) patch.website = body.website;
    if (body.placementEmail !== undefined) patch.placement_email = body.placementEmail;
    if (body.departments !== undefined) patch.departments = body.departments;
    if (body.about !== undefined) patch.description = body.about;

    const { data: updated, error } = await supabase
      .from('colleges')
      .update(patch)
      .eq('id', collegeId)
      .select()
      .single();

    if (error || !updated) throw new ApiError(500, 'Failed to update college details.');

    res.json({
      collegeProfile: {
        name: updated.college_name,
        code: updated.aishe_code,
        location: updated.location,
        accreditation: updated.accreditation,
        website: updated.website,
        placementEmail: updated.placement_email,
        departments: updated.departments ?? [],
        about: updated.description,
      },
    });
  })
);

router.post(
  '/staff',
  validateBody(addStaffSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const collegeId = await ensureCollegeId(req);
    const body = req.body as z.infer<typeof addStaffSchema>;
    const cleanEmail = body.email.toLowerCase();

    const { data: existing } = await supabase
      .from('authorized_staff')
      .select('id')
      .eq('college_id', collegeId)
      .ilike('email', cleanEmail)
      .maybeSingle();

    const payload = {
      college_id: collegeId,
      name: body.name,
      email: cleanEmail,
      department: body.department,
      designation: body.designation,
      assigned_classes: body.assignedClasses,
      status: 'Active',
      created_by: req.user!.id,
    };

    const result = existing
      ? await supabase.from('authorized_staff').update(payload).eq('id', existing.id).select().single()
      : await supabase.from('authorized_staff').insert(payload).select().single();

    if (result.error || !result.data) {
      throw new ApiError(500, result.error?.message || 'Failed to authorize staff member.');
    }

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: req.user!.role,
      event: `Authorized faculty account: ${body.name} (${cleanEmail})`,
      entityType: 'authorized_staff',
      entityId: result.data.id,
    });

    res.status(201).json({
      staff: {
        id: result.data.id,
        name: result.data.name,
        email: result.data.email,
        department: result.data.department,
        designation: result.data.designation,
        assignedClasses: result.data.assigned_classes ?? [],
        status: result.data.status,
      },
    });
  })
);

router.post(
  '/staff/import',
  validateBody(importStaffSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const collegeId = await ensureCollegeId(req);
    const { staffList } = req.body as z.infer<typeof importStaffSchema>;

    let count = 0;
    for (const s of staffList) {
      const cleanEmail = s.email.toLowerCase();
      const { data: existing } = await supabase
        .from('authorized_staff')
        .select('id')
        .eq('college_id', collegeId)
        .ilike('email', cleanEmail)
        .maybeSingle();

      const row = {
        college_id: collegeId,
        name: s.name,
        email: cleanEmail,
        department: s.department,
        designation: s.designation,
        assigned_classes: s.assignedClasses,
        status: s.status,
        created_by: req.user!.id,
      };
      if (existing) {
        const { error } = await supabase.from('authorized_staff').update(row).eq('id', existing.id);
        if (!error) count++;
      } else {
        const { error } = await supabase.from('authorized_staff').insert(row);
        if (!error) count++;
      }
    }

    res.json({ ok: true, count });
  })
);

router.patch(
  '/staff/:id/status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const collegeId = await ensureCollegeId(req);
    const { id } = req.params;

    const query = supabase.from('authorized_staff').select('*').eq('id', id);
    if (req.user!.role !== 'admin') {
      query.eq('college_id', collegeId);
    }
    const { data: existing } = await query.maybeSingle();
    if (!existing) throw new ApiError(404, 'Staff record not found.');

    const nextStatus = existing.status === 'Active' ? 'Suspended' : 'Active';
    const { error } = await supabase
      .from('authorized_staff')
      .update({ status: nextStatus })
      .eq('id', id);

    if (error) throw new ApiError(500, 'Failed to update staff status.');

    res.json({ ok: true, status: nextStatus });
  })
);

router.post(
  '/students',
  validateBody(addStudentSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const collegeId = await ensureCollegeId(req);
    const body = req.body as z.infer<typeof addStudentSchema>;
    const cleanRoll = body.rollNo.trim().toUpperCase();
    const cleanEmail = body.email.trim().toLowerCase();

    const { data: existing } = await supabase
      .from('authorized_students')
      .select('id')
      .eq('college_id', collegeId)
      .ilike('roll_no', cleanRoll)
      .maybeSingle();

    const payload = {
      college_id: collegeId,
      name: body.name,
      email: cleanEmail,
      roll_no: cleanRoll,
      branch: body.branch,
      semester: body.semester,
      section: body.section,
      status: 'Active',
      created_by: req.user!.id,
    };

    const result = existing
      ? await supabase.from('authorized_students').update(payload).eq('id', existing.id).select().single()
      : await supabase.from('authorized_students').insert(payload).select().single();

    if (result.error || !result.data) {
      throw new ApiError(500, result.error?.message || 'Failed to authorize student.');
    }

    res.status(201).json({
      student: {
        id: result.data.id,
        name: result.data.name,
        email: result.data.email,
        rollNo: result.data.roll_no,
        branch: result.data.branch,
        semester: result.data.semester,
        section: result.data.section,
        status: result.data.status,
      },
    });
  })
);

router.post(
  '/students/import',
  validateBody(importStudentsSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const collegeId = await ensureCollegeId(req);
    const { studentList } = req.body as z.infer<typeof importStudentsSchema>;

    let count = 0;
    for (const s of studentList) {
      const cleanRoll = s.rollNo.trim().toUpperCase();
      const { data: existing } = await supabase
        .from('authorized_students')
        .select('id')
        .eq('college_id', collegeId)
        .ilike('roll_no', cleanRoll)
        .maybeSingle();

      const row = {
        college_id: collegeId,
        name: s.name,
        email: s.email.trim().toLowerCase(),
        roll_no: cleanRoll,
        branch: s.branch,
        semester: s.semester,
        section: s.section,
        status: s.status,
        created_by: req.user!.id,
      };
      if (existing) {
        const { error } = await supabase.from('authorized_students').update(row).eq('id', existing.id);
        if (!error) count++;
      } else {
        const { error } = await supabase.from('authorized_students').insert(row);
        if (!error) count++;
      }
    }

    res.json({ ok: true, count });
  })
);

router.patch(
  '/students/:id/status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const collegeId = await ensureCollegeId(req);
    const { id } = req.params;

    const query = supabase.from('authorized_students').select('*').eq('id', id);
    if (req.user!.role !== 'admin') {
      query.eq('college_id', collegeId);
    }
    const { data: existing } = await query.maybeSingle();
    if (!existing) throw new ApiError(404, 'Student record not found.');

    const nextStatus = existing.status === 'Active' ? 'Suspended' : 'Active';
    const { error } = await supabase
      .from('authorized_students')
      .update({ status: nextStatus })
      .eq('id', id);

    if (error) throw new ApiError(500, 'Failed to update student status.');

    res.json({ ok: true, status: nextStatus });
  })
);

export default router;
