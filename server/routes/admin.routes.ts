import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { authorizeRole } from '../middleware/authorizeRole.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { formatShortDate, formatShortTime, getSupabaseAdmin, logAuditEvent } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate, authorizeRole('admin'));

const addCollegeSchema = z.object({
  name: z.string().trim().min(2).max(200),
  officialEmail: z.string().trim().min(2).max(180),
  aisheCode: z.string().trim().max(60).optional().default('AISHE-PENDING'),
  location: z.string().trim().max(150).optional().default('India'),
});

const importCollegesSchema = z.object({
  colleges: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        officialEmail: z.string().trim().min(1).max(180),
        aisheCode: z.string().trim().max(60).optional().default('AISHE-PENDING'),
        location: z.string().trim().max(150).optional().default('India'),
        status: z.enum(['Pending', 'Approved', 'Rejected', 'Suspended']).optional().default('Approved'),
      })
    )
    .min(1)
    .max(500),
});

const reviewCollegeSchema = z.object({
  decision: z.enum(['Approved', 'Rejected']),
  reviewNotes: z.string().trim().max(500).optional(),
});

const updateUserSchema = z.object({
  role: z.enum(['student', 'college', 'staff', 'admin']).optional(),
  status: z.enum(['Active', 'Suspended']).optional(),
});

const moderateItemSchema = z.object({
  action: z.enum(['Dismissed', 'Removed']),
});

const reviewSuspiciousSchema = z.object({
  decision: z.enum(['Verified Safe', 'Taken Down']),
});

const updateSettingsSchema = z.object({
  autoVerifyAishe: z.boolean().optional(),
  requireStaffApprovalForResources: z.boolean().optional(),
  allowCrossCollegeDirectMessages: z.boolean().optional(),
  maxUploadSizeMb: z.number().int().min(1).max(200).optional(),
  moderationSensitivity: z.enum(['Standard', 'Strict']).optional(),
  maintenanceBanner: z.string().max(400).optional(),
});

const updateInquiryStatusSchema = z.object({
  status: z.enum(['New', 'Reviewed', 'Resolved']),
});

const VERIFICATION_DOC_BUCKET = 'college-verification-documents';
const SAFE_INQUIRY_DOC_PATH = /^inquiries\/\d+_[0-9a-f-]{36}_[a-zA-Z0-9._-]+$/i;

router.post(
  '/colleges',
  validateBody(addCollegeSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { name, officialEmail, aisheCode, location } = req.body as z.infer<typeof addCollegeSchema>;
    const cleanEmail = officialEmail.toLowerCase();
    const cleanAishe = (aisheCode || 'AISHE-PENDING').toUpperCase();

    const { data: existing } = await supabase
      .from('colleges')
      .select('*')
      .ilike('official_email', cleanEmail)
      .maybeSingle();

    if (existing) {
      const { data: updated, error } = await supabase
        .from('colleges')
        .update({
          college_name: name,
          aishe_code: cleanAishe,
          location,
          verification_status: 'Approved',
        })
        .eq('id', existing.id)
        .select()
        .single();
      if (error || !updated) throw new ApiError(500, 'Failed to update college.');

      await logAuditEvent({
        actorId: req.user!.id,
        actorRole: 'admin',
        event: `Updated authorized college: ${name} (${cleanEmail})`,
        entityType: 'college',
        entityId: updated.id,
      });

      res.json({
        college: {
          id: updated.id,
          name: updated.college_name,
          location: updated.location,
          appliedOn: formatShortDate(updated.created_at),
          aisheCode: updated.aishe_code,
          officialEmail: updated.official_email,
          status: updated.verification_status,
        },
      });
      return;
    }

    const { data: created, error } = await supabase
      .from('colleges')
      .insert({
        college_name: name,
        official_email: cleanEmail,
        aishe_code: cleanAishe,
        location,
        verification_status: 'Approved',
        created_by: req.user!.id,
      })
      .select()
      .single();

    if (error || !created) throw new ApiError(500, error?.message || 'Failed to authorize college.');

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `Authorized college account: ${name} (${cleanEmail})`,
      entityType: 'college',
      entityId: created.id,
    });

    res.status(201).json({
      college: {
        id: created.id,
        name: created.college_name,
        location: created.location,
        appliedOn: formatShortDate(created.created_at),
        aisheCode: created.aishe_code,
        officialEmail: created.official_email,
        status: created.verification_status,
      },
    });
  })
);

router.post(
  '/colleges/import',
  validateBody(importCollegesSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { colleges } = req.body as z.infer<typeof importCollegesSchema>;

    const rows = colleges.map((c) => ({
      college_name: c.name,
      official_email: c.officialEmail.toLowerCase(),
      aishe_code: (c.aisheCode || 'AISHE-PENDING').toUpperCase(),
      location: c.location || 'India',
      verification_status: c.status,
      created_by: req.user!.id,
    }));

    const { data, error } = await supabase
      .from('colleges')
      .upsert(rows, { onConflict: 'official_email' })
      .select();

    if (error) {
      // Fallback row-by-row if expression unique index requires manual conflict handling
      const imported: Array<Record<string, unknown>> = [];
      for (const row of rows) {
        const { data: existing } = await supabase
          .from('colleges')
          .select('id')
          .ilike('official_email', row.official_email)
          .maybeSingle();
        if (existing) {
          const { data: upd } = await supabase
            .from('colleges')
            .update(row)
            .eq('id', existing.id)
            .select()
            .single();
          if (upd) imported.push(upd);
        } else {
          const { data: ins } = await supabase.from('colleges').insert(row).select().single();
          if (ins) imported.push(ins);
        }
      }
      await logAuditEvent({
        actorId: req.user!.id,
        actorRole: 'admin',
        event: `Imported ${imported.length} college records from CSV`,
      });
      res.json({ count: imported.length });
      return;
    }

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `Imported ${(data ?? []).length} college records from CSV`,
    });

    res.json({ count: (data ?? []).length });
  })
);

router.patch(
  '/colleges/:id/review',
  validateBody(reviewCollegeSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;
    const { decision, reviewNotes } = req.body as z.infer<typeof reviewCollegeSchema>;

    const { data: updated, error } = await supabase
      .from('colleges')
      .update({ verification_status: decision })
      .eq('id', id)
      .select()
      .single();

    if (error || !updated) throw new ApiError(404, 'College not found.');

    await supabase
      .from('college_verification_requests')
      .update({
        status: decision,
        reviewer_id: req.user!.id,
        review_notes: reviewNotes ?? null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('college_id', id)
      .eq('status', 'Pending');

    await supabase
      .from('college_memberships')
      .update({
        status: decision === 'Approved' ? 'Active' : 'Rejected',
        approved_by: req.user!.id,
        approved_at: new Date().toISOString(),
      })
      .eq('college_id', id)
      .eq('membership_type', 'college_admin');

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `${decision} college verification for ${updated.college_name}`,
      entityType: 'college',
      entityId: id,
    });

    res.json({ ok: true, status: updated.verification_status });
  })
);

router.patch(
  '/colleges/:id/status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;

    const { data: existing, error: getErr } = await supabase
      .from('colleges')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (getErr || !existing) throw new ApiError(404, 'College not found.');

    const nextStatus = existing.verification_status === 'Approved' ? 'Suspended' : 'Approved';
    const { data: updated, error } = await supabase
      .from('colleges')
      .update({ verification_status: nextStatus })
      .eq('id', id)
      .select()
      .single();

    if (error || !updated) throw new ApiError(500, 'Failed to update college status.');

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `Updated college status for ${updated.college_name} to ${nextStatus}`,
      entityType: 'college',
      entityId: id,
    });

    res.json({ ok: true, status: updated.verification_status });
  })
);

router.patch(
  '/users/:id',
  validateBody(updateUserSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;
    const { role, status } = req.body as z.infer<typeof updateUserSchema>;

    const patch: Record<string, string> = {};
    if (role) patch.role = role;
    if (status) patch.account_status = status;

    const { data: updated, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', id)
      .select()
      .single();

    if (error || !updated) throw new ApiError(404, 'User not found.');

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `Updated user ${updated.email} (${Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')})`,
      entityType: 'profile',
      entityId: id,
    });

    res.json({ ok: true, user: updated });
  })
);

router.patch(
  '/reports/:id',
  validateBody(moderateItemSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;
    const { action } = req.body as z.infer<typeof moderateItemSchema>;

    const { data: report, error } = await supabase
      .from('moderation_reports')
      .update({
        status: action,
        reviewed_by: req.user!.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error || !report) throw new ApiError(404, 'Report not found.');

    if (report.community_report_id) {
      await supabase
        .from('community_reports')
        .update({
          status: action,
          reviewed_by: req.user!.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', report.community_report_id);
    }

    if (action === 'Removed' && report.target_id) {
      if (report.category === 'Post') {
        await supabase.from('community_posts').delete().eq('id', report.target_id);
      } else if (report.category === 'Study Resource') {
        await supabase.from('study_materials').delete().eq('id', report.target_id);
      } else if (report.category === 'Comment') {
        await supabase.from('community_comments').delete().eq('id', report.target_id);
      }

      const nowIso = new Date().toISOString();
      await supabase
        .from('moderation_reports')
        .update({ status: 'Removed', reviewed_by: req.user!.id, reviewed_at: nowIso })
        .eq('target_id', report.target_id)
        .eq('category', report.category)
        .eq('status', 'Open');
      await supabase
        .from('community_reports')
        .update({ status: 'Removed', reviewed_by: req.user!.id, reviewed_at: nowIso })
        .eq('target_id', report.target_id)
        .eq('target_type', report.category)
        .eq('status', 'Open');
    }

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `Moderation action (${action}) on "${report.title}"`,
      entityType: 'moderation_report',
      entityId: id,
    });

    res.json({ ok: true, status: action });
  })
);

router.patch(
  '/suspicious-opportunities/:id',
  validateBody(reviewSuspiciousSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;
    const { decision } = req.body as z.infer<typeof reviewSuspiciousSchema>;

    const { data: opp, error } = await supabase
      .from('suspicious_opportunities')
      .update({
        status: decision,
        reviewed_by: req.user!.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error || !opp) throw new ApiError(404, 'Flagged opportunity not found.');

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `Suspicious opportunity "${opp.title}" marked ${decision}`,
      entityType: 'suspicious_opportunity',
      entityId: id,
    });

    res.json({ ok: true, status: decision });
  })
);

router.patch(
  '/settings',
  validateBody(updateSettingsSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const body = req.body as z.infer<typeof updateSettingsSchema>;

    const patch: Record<string, unknown> = {
      updated_by: req.user!.id,
      updated_at: new Date().toISOString(),
    };
    if (body.autoVerifyAishe !== undefined) patch.auto_verify_aishe = body.autoVerifyAishe;
    if (body.requireStaffApprovalForResources !== undefined) {
      patch.require_staff_approval_for_resources = body.requireStaffApprovalForResources;
    }
    if (body.allowCrossCollegeDirectMessages !== undefined) {
      patch.allow_cross_college_direct_messages = body.allowCrossCollegeDirectMessages;
    }
    if (body.maxUploadSizeMb !== undefined) patch.max_upload_size_mb = body.maxUploadSizeMb;
    if (body.moderationSensitivity !== undefined) {
      patch.moderation_sensitivity = body.moderationSensitivity;
    }
    if (body.maintenanceBanner !== undefined) patch.maintenance_banner = body.maintenanceBanner;

    const { data, error } = await supabase
      .from('platform_settings')
      .update(patch)
      .eq('id', 1)
      .select()
      .single();

    if (error || !data) throw new ApiError(500, 'Failed to update platform settings.');

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: 'Updated platform system settings',
      entityType: 'platform_settings',
      entityId: '1',
    });

    res.json({
      settings: {
        autoVerifyAishe: data.auto_verify_aishe,
        requireStaffApprovalForResources: data.require_staff_approval_for_resources,
        allowCrossCollegeDirectMessages: data.allow_cross_college_direct_messages,
        maxUploadSizeMb: data.max_upload_size_mb,
        moderationSensitivity: data.moderation_sensitivity,
        maintenanceBanner: data.maintenance_banner,
      },
    });
  })
);

router.get(
  '/inquiries',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    let { data, error } = await supabase
      .from('contact_inquiries')
      .select('id, full_name, email, college_name, message, status, document_path, document_name, document_size, document_mime_type, created_at')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error && /document_path|column.*does not exist/i.test(error.message || '')) {
      const fallback = await supabase
        .from('contact_inquiries')
        .select('id, full_name, email, college_name, message, status, created_at')
        .order('created_at', { ascending: false })
        .limit(200);
      data = (fallback.data ?? []).map((row) => ({
        ...row,
        document_path: null,
        document_name: null,
        document_size: null,
        document_mime_type: null,
      }));
      error = fallback.error;
    }

    if (error) {
      throw new ApiError(500, 'Failed to load interested college inquiries.');
    }

    res.json({
      inquiries: (data ?? []).map((row) => ({
        id: row.id,
        name: row.full_name,
        email: row.email,
        college: row.college_name || '',
        message: row.message,
        status: row.status as 'New' | 'Reviewed' | 'Resolved',
        documentName: row.document_name || undefined,
        documentSize: typeof row.document_size === 'number' ? row.document_size : undefined,
        documentMimeType: row.document_mime_type || undefined,
        hasDocument: Boolean(row.document_path && SAFE_INQUIRY_DOC_PATH.test(row.document_path)),
        createdAt: `${formatShortDate(row.created_at)} · ${formatShortTime(row.created_at)}`,
      })),
    });
  })
);

router.get(
  '/inquiries/:id/document-url',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;
    const mode = req.query.mode === 'view' ? 'view' : 'download';

    const { data: inquiry, error } = await supabase
      .from('contact_inquiries')
      .select('id, full_name, college_name, document_path, document_name, document_mime_type')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new ApiError(500, 'Unable to fetch inquiry document metadata.');
    }
    if (!inquiry) {
      throw new ApiError(404, 'Inquiry not found.');
    }
    if (
      !inquiry.document_path ||
      !SAFE_INQUIRY_DOC_PATH.test(inquiry.document_path) ||
      inquiry.document_path.includes('..')
    ) {
      throw new ApiError(404, 'No verification document attached to this inquiry.');
    }

    const safeFileName =
      (inquiry.document_name || 'college-verification-document.pdf')
        .replace(/[^a-zA-Z0-9._-]+/g, '_')
        .slice(0, 120) || 'college-verification-document.pdf';

    const { data: signed, error: signErr } = await supabase.storage
      .from(VERIFICATION_DOC_BUCKET)
      .createSignedUrl(
        inquiry.document_path,
        120,
        mode === 'download' ? { download: safeFileName } : undefined
      );

    if (signErr || !signed?.signedUrl) {
      throw new ApiError(500, signErr?.message || 'Unable to generate secure document link.');
    }

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `${mode === 'download' ? 'Downloaded' : 'Viewed'} verification document for "${inquiry.college_name || inquiry.full_name}"`,
      entityType: 'contact_inquiry',
      entityId: id,
    });

    res.json({
      signedUrl: signed.signedUrl,
      fileName: safeFileName,
      mimeType: inquiry.document_mime_type || undefined,
    });
  })
);

router.patch(
  '/inquiries/:id',
  validateBody(updateInquiryStatusSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;
    const { status } = req.body as z.infer<typeof updateInquiryStatusSchema>;

    const { data: updated, error } = await supabase
      .from('contact_inquiries')
      .update({ status })
      .eq('id', id)
      .select('id, college_name, full_name, status')
      .single();

    if (error || !updated) {
      throw new ApiError(404, 'Inquiry not found.');
    }

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `Marked interested college inquiry "${updated.college_name || updated.full_name}" as ${status}`,
      entityType: 'contact_inquiry',
      entityId: id,
    });

    res.json({ ok: true, status: updated.status });
  })
);

router.delete(
  '/inquiries/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;

    const { data: existing, error: fetchErr } = await supabase
      .from('contact_inquiries')
      .select('id, college_name, full_name, document_path')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !existing) {
      throw new ApiError(404, 'Inquiry not found.');
    }

    const { error: delErr } = await supabase
      .from('contact_inquiries')
      .delete()
      .eq('id', id);

    if (delErr) {
      throw new ApiError(500, 'Failed to delete inquiry.');
    }

    if (
      existing.document_path &&
      SAFE_INQUIRY_DOC_PATH.test(existing.document_path) &&
      !existing.document_path.includes('..')
    ) {
      await supabase.storage.from(VERIFICATION_DOC_BUCKET).remove([existing.document_path]);
    }

    await logAuditEvent({
      actorId: req.user!.id,
      actorRole: 'admin',
      event: `Deleted interested college inquiry from "${existing.college_name || existing.full_name}"`,
      entityType: 'contact_inquiry',
      entityId: id,
    });

    res.json({ ok: true });
  })
);

router.get(
  '/activity-logs',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('platform_activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    res.json({
      logs: (data ?? []).map((l) => ({
        id: l.id,
        event: l.event,
        time: `${formatShortDate(l.created_at)} · ${formatShortTime(l.created_at)}`,
      })),
    });
  })
);

export default router;
