import { Router } from 'express';
import { z } from 'zod';
import { optionalAuthenticate } from '../middleware/authenticate';
import { asyncHandler } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validateRequest';
import { AuthenticatedRequest } from '../types/api';
import { getSupabaseAdmin, isSupabaseServerConfigured, logAuditEvent, normalizeSafeExternalUrl } from '../utils/supabaseAdmin';

const router = Router();

const contactSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').max(180),
  college: z.string().trim().max(180).optional().default(''),
  message: z.string().trim().min(2, 'Message is required').max(3000),
});

const suspiciousOpportunitySchema = z.object({
  title: z.string().trim().min(2, 'Opportunity title is required').max(200),
  source: z.string().trim().max(150).optional().default('Community Submission'),
  externalUrl: z.string().trim().max(500).optional().default(''),
  riskLevel: z.enum(['High', 'Medium']).optional().default('High'),
  reportedBy: z.string().trim().max(150).optional().default('Anonymous Visitor'),
  flagReason: z.string().trim().min(3, 'Please describe why this offer is suspicious').max(2000),
});

router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    res.json({
      ok: true,
      service: 'univexa-api',
      supabaseConfigured: isSupabaseServerConfigured(),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  })
);

router.get(
  '/colleges',
  asyncHandler(async (_req, res) => {
    if (!isSupabaseServerConfigured()) {
      res.json({ colleges: [] });
      return;
    }
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('colleges')
      .select('id, college_name, location, aishe_code, accreditation')
      .eq('verification_status', 'Approved')
      .order('college_name', { ascending: true });

    if (error) {
      res.status(500).json({ error: 'Unable to fetch approved colleges directory.' });
      return;
    }

    res.json({
      colleges: (data ?? []).map((c) => ({
        id: c.id,
        name: c.college_name,
        location: c.location,
        aisheCode: c.aishe_code,
        accreditation: c.accreditation,
      })),
    });
  })
);

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    if (!isSupabaseServerConfigured()) {
      res.json({
        maintenanceBanner: '',
        maxUploadSizeMb: 25,
      });
      return;
    }
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('platform_settings')
      .select('maintenance_banner, max_upload_size_mb')
      .eq('id', 1)
      .maybeSingle();

    res.json({
      maintenanceBanner: data?.maintenance_banner ?? '',
      maxUploadSizeMb: data?.max_upload_size_mb ?? 25,
    });
  })
);

router.post(
  '/contact',
  validateBody(contactSchema),
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { name, email, college, message } = req.body as z.infer<typeof contactSchema>;

    const { error } = await supabase.from('contact_inquiries').insert({
      full_name: name,
      email: email.toLowerCase(),
      college_name: college,
      message,
    });

    if (error) {
      res.status(500).json({ error: 'Failed to save your inquiry. Please try again.' });
      return;
    }

    res.status(201).json({ ok: true, message: 'Inquiry received.' });
  })
);

router.post(
  '/suspicious-opportunities',
  optionalAuthenticate,
  validateBody(suspiciousOpportunitySchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const payload = req.body as z.infer<typeof suspiciousOpportunitySchema>;
    const safeUrl = payload.externalUrl ? normalizeSafeExternalUrl(payload.externalUrl) : '';

    const { data, error } = await supabase
      .from('suspicious_opportunities')
      .insert({
        title: payload.title,
        source: payload.source || 'Community Submission',
        flag_reason: payload.flagReason,
        external_url: safeUrl || payload.externalUrl || 'Not provided',
        risk_level: payload.riskLevel,
        status: 'Under Review',
        reported_by_id: req.user?.id ?? null,
        reported_by_label: payload.reportedBy || req.user?.email || 'Anonymous Visitor',
      })
      .select()
      .single();

    if (error || !data) {
      res.status(500).json({ error: 'Failed to submit suspicious opportunity report.' });
      return;
    }

    await logAuditEvent({
      actorId: req.user?.id ?? null,
      actorRole: req.user?.role ?? 'visitor',
      event: `Flagged suspicious opportunity: "${payload.title}"`,
      entityType: 'suspicious_opportunity',
      entityId: data.id,
    });

    res.status(201).json({ ok: true, id: data.id });
  })
);

export default router;
