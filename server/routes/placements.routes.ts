import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { authorizeRole } from '../middleware/authorizeRole.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { getSupabaseAdmin, normalizeSafeExternalUrl } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate);

const createPlacementSchema = z.object({
  company: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(160),
  type: z.enum(['Internship', 'Full-Time Placement']),
  location: z.string().trim().max(120).default('Remote / Hybrid'),
  stipendOrCtc: z.string().trim().max(100).default('Competitive'),
  deadline: z.string().trim().max(80).default('Open'),
  minCgpa: z.string().trim().max(20).default('0.0'),
  requiredSkills: z.array(z.string().trim().max(80)).default([]),
  externalUrl: z.string().trim().max(500).optional(),
});

router.post(
  '/',
  authorizeRole('college', 'admin'),
  validateBody(createPlacementSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof createPlacementSchema>;
    const safeUrl = body.externalUrl ? normalizeSafeExternalUrl(body.externalUrl) : null;

    const { data: created, error } = await supabase
      .from('placement_opportunities')
      .insert({
        college_id: user.collegeId,
        created_by: user.id,
        company: body.company,
        role: body.role,
        opportunity_type: body.type,
        location: body.location,
        stipend_or_ctc: body.stipendOrCtc,
        deadline: body.deadline,
        min_cgpa: body.minCgpa,
        required_skills: body.requiredSkills,
        verified: true,
        external_url: safeUrl,
      })
      .select()
      .single();

    if (error || !created) throw new ApiError(500, 'Failed to publish placement opportunity.');

    res.status(201).json({
      placement: {
        id: created.id,
        company: created.company,
        role: created.role,
        type: created.opportunity_type,
        location: created.location,
        stipendOrCtc: created.stipend_or_ctc,
        deadline: created.deadline,
        minCgpa: created.min_cgpa,
        requiredSkills: created.required_skills ?? [],
        verified: created.verified,
        applied: false,
      },
    });
  })
);

router.post(
  '/:id/apply',
  authorizeRole('student', 'admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: opp } = await supabase
      .from('placement_opportunities')
      .select('id, company, role')
      .eq('id', id)
      .maybeSingle();

    if (!opp) throw new ApiError(404, 'Placement opportunity not found.');

    const { data: existing } = await supabase
      .from('placement_applications')
      .select('id')
      .eq('opportunity_id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      res.json({ applied: true, alreadyApplied: true });
      return;
    }

    const { error } = await supabase.from('placement_applications').insert({
      opportunity_id: id,
      user_id: user.id,
      status: 'Applied',
    });

    if (error) throw new ApiError(500, 'Failed to submit placement application.');
    res.status(201).json({ applied: true });
  })
);

export default router;
