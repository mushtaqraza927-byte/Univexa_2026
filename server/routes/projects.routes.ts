import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { createUserNotification, formatShortDate, getSupabaseAdmin } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate);

const createProjectSchema = z.object({
  title: z.string().trim().min(2).max(180),
  domain: z.string().trim().min(1).max(100).default('Software Engineering'),
  lookingFor: z.array(z.string().trim().max(80)).default([]),
  techStack: z.array(z.string().trim().max(60)).default([]),
  timeline: z.string().trim().max(80).default('8 Weeks'),
  maxMembers: z.number().int().min(1).max(50).default(4),
  description: z.string().trim().min(2).max(3000),
});

const joinProjectRequestSchema = z.object({
  message: z.string().trim().min(2).max(1000),
  relevantSkills: z.string().trim().min(1).max(400),
  reason: z.string().trim().min(2).max(1500),
});

const reviewProjectRequestSchema = z.object({
  decision: z.enum(['Accepted', 'Rejected']),
});

router.post(
  '/',
  validateBody(createProjectSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof createProjectSchema>;

    const { data: project, error } = await supabase
      .from('projects')
      .insert({
        title: body.title,
        description: body.description,
        domain: body.domain,
        owner_id: user.id,
        lead_name: user.fullName || user.email,
        owner_email: user.email,
        college_id: user.collegeId,
        college_name: user.collegeName || 'Univexa Network',
        looking_for: body.lookingFor,
        tech_stack: body.techStack,
        timeline: body.timeline,
        maximum_members: body.maxMembers,
        status: 'Active',
      })
      .select()
      .single();

    if (error || !project) throw new ApiError(500, 'Failed to create project.');

    await supabase.from('project_members').insert({
      project_id: project.id,
      user_id: user.id,
      member_name: user.fullName || user.email,
      member_email: user.email,
      college_name: user.collegeName || 'Univexa Network',
      role: 'Project Lead',
    });

    res.status(201).json({
      project: {
        id: project.id,
        title: project.title,
        lead: project.lead_name,
        ownerKey: user.id,
        ownerEmail: project.owner_email,
        college: project.college_name,
        domain: project.domain,
        lookingFor: project.looking_for ?? [],
        techStack: project.tech_stack ?? [],
        timeline: project.timeline,
        maxMembers: project.maximum_members,
        teamSize: `1 / ${project.maximum_members} Members`,
        description: project.description,
        status: project.status,
        members: [
          {
            memberKey: user.id,
            name: user.fullName || user.email,
            email: user.email,
            college: project.college_name,
            role: 'Project Lead',
            joinedAt: formatShortDate(project.created_at),
          },
        ],
        joinRequests: [],
        createdAt: formatShortDate(project.created_at),
        joined: true,
      },
    });
  })
);

const updateProjectSchema = z.object({
  title: z.string().trim().min(2).max(180),
  domain: z.string().trim().min(1).max(100),
  lookingFor: z.array(z.string().trim().max(80)).default([]),
  techStack: z.array(z.string().trim().max(60)).default([]),
  timeline: z.string().trim().max(80).default('8 Weeks'),
  maxMembers: z.number().int().min(1).max(50),
  description: z.string().trim().min(2).max(3000),
});

router.patch(
  '/:id',
  validateBody(updateProjectSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;
    const body = req.body as z.infer<typeof updateProjectSchema>;

    const { data: project } = await supabase.from('projects').select('*').eq('id', id).maybeSingle();
    if (!project) throw new ApiError(404, 'Project not found.');
    if (project.owner_id !== user.id && user.role !== 'admin') {
      throw new ApiError(403, 'Only the project owner can update this project.');
    }

    const { count: currentMembers } = await supabase
      .from('project_members')
      .select('id', { count: 'exact', head: true })
      .eq('project_id', id);

    if (body.maxMembers < (currentMembers ?? 1)) {
      throw new ApiError(400, `Team size cannot be less than current members (${currentMembers ?? 1}).`);
    }

    const { data: updated, error } = await supabase
      .from('projects')
      .update({
        title: body.title,
        domain: body.domain,
        looking_for: body.lookingFor,
        tech_stack: body.techStack,
        timeline: body.timeline,
        maximum_members: body.maxMembers,
        description: body.description,
      })
      .eq('id', id)
      .select()
      .single();

    if (error || !updated) throw new ApiError(500, 'Failed to update project.');

    res.json({ ok: true, project: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: project } = await supabase.from('projects').select('*').eq('id', id).maybeSingle();
    if (!project) throw new ApiError(404, 'Project not found.');
    if (project.owner_id !== user.id && user.role !== 'admin') {
      throw new ApiError(403, 'Only the project owner can delete this project.');
    }

    await supabase.from('projects').delete().eq('id', id);
    res.json({ ok: true });
  })
);

router.patch(
  '/:id/complete',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: project } = await supabase.from('projects').select('*').eq('id', id).maybeSingle();
    if (!project) throw new ApiError(404, 'Project not found.');
    if (project.owner_id !== user.id && user.role !== 'admin') {
      throw new ApiError(403, 'Only the project owner can mark this project as completed.');
    }

    await supabase.from('projects').update({ status: 'Completed' }).eq('id', id);
    res.json({ ok: true, status: 'Completed' });
  })
);

router.post(
  '/:id/requests',
  validateBody(joinProjectRequestSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;
    const body = req.body as z.infer<typeof joinProjectRequestSchema>;

    const { data: project } = await supabase.from('projects').select('*').eq('id', id).maybeSingle();
    if (!project) throw new ApiError(404, 'Project not found.');
    if (project.status === 'Completed') throw new ApiError(400, 'This project is already completed.');
    if (project.owner_id === user.id) throw new ApiError(400, 'You own this project.');

    const { data: existingMember } = await supabase
      .from('project_members')
      .select('id')
      .eq('project_id', id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (existingMember) throw new ApiError(400, 'You are already a member of this team.');

    const { count: memberCount } = await supabase
      .from('project_members')
      .select('id', { count: 'exact', head: true })
      .eq('project_id', id);
    if ((memberCount ?? 0) >= project.maximum_members) {
      throw new ApiError(400, 'This project team is already at full capacity.');
    }

    const { data: existingPending } = await supabase
      .from('project_join_requests')
      .select('id')
      .eq('project_id', id)
      .eq('applicant_id', user.id)
      .eq('status', 'Pending')
      .maybeSingle();
    if (existingPending) throw new ApiError(400, 'You already have a pending join request.');

    const { data: joinReq, error } = await supabase
      .from('project_join_requests')
      .insert({
        project_id: id,
        applicant_id: user.id,
        applicant_name: user.fullName || user.email,
        applicant_email: user.email,
        applicant_college: user.collegeName || 'Univexa Network',
        message: body.message,
        relevant_skills: body.relevantSkills,
        reason: body.reason,
        status: 'Pending',
      })
      .select()
      .single();

    if (error || !joinReq) throw new ApiError(500, 'Failed to submit project join request.');

    await createUserNotification({
      userId: project.owner_id,
      title: `New Project Join Request · ${project.title}`,
      detail: `${joinReq.applicant_name} requested to join "${project.title}".`,
      linkTab: 'projects',
    });

    res.status(201).json({
      request: {
        id: joinReq.id,
        applicantKey: joinReq.applicant_id,
        applicantName: joinReq.applicant_name,
        applicantEmail: joinReq.applicant_email,
        applicantCollege: joinReq.applicant_college,
        message: joinReq.message,
        relevantSkills: joinReq.relevant_skills,
        reason: joinReq.reason,
        status: joinReq.status,
        createdAt: formatShortDate(joinReq.created_at),
      },
    });
  })
);

router.patch(
  '/:id/requests/:reqId',
  validateBody(reviewProjectRequestSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id, reqId } = req.params;
    const { decision } = req.body as z.infer<typeof reviewProjectRequestSchema>;

    const { data: project } = await supabase.from('projects').select('*').eq('id', id).maybeSingle();
    if (!project) throw new ApiError(404, 'Project not found.');
    if (project.owner_id !== user.id && user.role !== 'admin') {
      throw new ApiError(403, 'Only the project lead can accept or reject requests.');
    }

    const { data: joinReq } = await supabase
      .from('project_join_requests')
      .select('*')
      .eq('id', reqId)
      .eq('project_id', id)
      .maybeSingle();

    if (!joinReq) throw new ApiError(404, 'Join request not found.');

    if (decision === 'Accepted') {
      const { error: memberErr } = await supabase.from('project_members').insert({
        project_id: id,
        user_id: joinReq.applicant_id,
        member_name: joinReq.applicant_name,
        member_email: joinReq.applicant_email,
        college_name: joinReq.applicant_college,
        role: 'Contributor',
      });
      if (memberErr) {
        throw new ApiError(400, memberErr.message || 'Unable to add member (team full or duplicate).');
      }
    }

    await supabase
      .from('project_join_requests')
      .update({
        status: decision,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', reqId);

    await createUserNotification({
      userId: joinReq.applicant_id,
      title: `Project Request ${decision} · ${project.title}`,
      detail: `Your request to join "${project.title}" was ${decision.toLowerCase()}.`,
      linkTab: 'projects',
    });

    res.json({ ok: true, status: decision });
  })
);

export default router;
