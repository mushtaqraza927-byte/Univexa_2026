import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { authorizeRole } from '../middleware/authorizeRole.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { uploadRateLimiter } from '../middleware/rateLimiter.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { createUserNotification, formatShortDate, getSupabaseAdmin, logAuditEvent } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate);

const ALLOWED_MATERIAL_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const ALLOWED_MATERIAL_EXTS = /\.(pdf|doc|docx|ppt|pptx)$/i;

const uploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(150),
  fileSize: z.number().int().positive().max(200 * 1024 * 1024),
});

const createMaterialSchema = z.object({
  title: z.string().trim().min(2).max(200),
  subject: z.string().trim().min(1).max(120),
  semester: z.string().trim().min(1).max(60).default('Semester 1'),
  college: z.string().trim().max(200).optional(),
  author: z.string().trim().min(1).max(150),
  authorRole: z.enum(['Student', 'Staff', 'College']),
  resourceType: z.enum(['PDF Notes', 'Question Bank', 'Lab Manual', 'Syllabus Copy']),
  summary: z.string().trim().max(2000).optional().default(''),
  filePath: z.string().trim().max(500).optional(),
  fileName: z.string().trim().max(200).optional(),
  fileSize: z.number().int().nonnegative().optional(),
  fileMimeType: z.string().trim().max(150).optional(),
});

const sanitizeFileName = (name: string): string =>
  name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120);

router.post(
  '/upload-url',
  uploadRateLimiter,
  validateBody(uploadUrlSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { fileName, mimeType, fileSize } = req.body as z.infer<typeof uploadUrlSchema>;

    if (!ALLOWED_MATERIAL_MIMES.has(mimeType) && !ALLOWED_MATERIAL_EXTS.test(fileName)) {
      throw new ApiError(400, 'Unsupported file format. Allowed: PDF, DOC, DOCX, PPT, PPTX.');
    }

    const { data: settings } = await supabase
      .from('platform_settings')
      .select('max_upload_size_mb')
      .eq('id', 1)
      .maybeSingle();

    const maxMb = settings?.max_upload_size_mb ?? 25;
    if (fileSize > maxMb * 1024 * 1024) {
      throw new ApiError(400, `File exceeds the platform limit of ${maxMb} MB.`);
    }

    const path = `${req.user!.id}/${Date.now()}_${sanitizeFileName(fileName)}`;
    const { data, error } = await supabase.storage
      .from('study-materials')
      .createSignedUploadUrl(path);

    if (error || !data) {
      throw new ApiError(500, error?.message || 'Unable to generate secure upload URL.');
    }

    res.json({
      bucket: 'study-materials',
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
    });
  })
);

router.post(
  '/',
  validateBody(createMaterialSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof createMaterialSchema>;

    const { data: settings } = await supabase
      .from('platform_settings')
      .select('require_staff_approval_for_resources')
      .eq('id', 1)
      .maybeSingle();

    const requireApproval = settings?.require_staff_approval_for_resources ?? true;
    const autoApprove =
      user.role === 'staff' ||
      user.role === 'college' ||
      user.role === 'admin' ||
      !requireApproval;

    const approvalStatus = autoApprove ? 'Approved' : 'Pending';
    const effectiveRole =
      user.role === 'admin' || user.role === 'college'
        ? 'College'
        : user.role === 'staff'
        ? 'Staff'
        : 'Student';

    const { data: created, error } = await supabase
      .from('study_materials')
      .insert({
        title: body.title,
        subject: body.subject,
        semester: body.semester,
        college_id: user.collegeId,
        college_name: body.college || user.collegeName || 'Univexa Network',
        uploaded_by: user.id,
        author_name: body.author || user.fullName || user.email,
        author_role: effectiveRole,
        resource_type: body.resourceType,
        file_path: body.filePath ?? null,
        file_name: body.fileName ?? null,
        file_size: body.fileSize ?? null,
        mime_type: body.fileMimeType ?? null,
        description: body.summary || `${body.subject} · ${body.resourceType}`,
        approval_status: approvalStatus,
        approved_by: autoApprove ? user.id : null,
        approved_at: autoApprove ? new Date().toISOString() : null,
      })
      .select()
      .single();

    if (error || !created) {
      throw new ApiError(500, error?.message || 'Failed to save study material.');
    }

    await logAuditEvent({
      actorId: user.id,
      actorRole: user.role,
      event: `Uploaded study material "${body.title}" (${approvalStatus})`,
      entityType: 'study_material',
      entityId: created.id,
    });

    res.status(201).json({
      material: {
        id: created.id,
        title: created.title,
        subject: created.subject,
        semester: created.semester,
        college: created.college_name,
        author: created.author_name,
        authorRole: created.author_role,
        ownerKey: created.uploaded_by,
        resourceType: created.resource_type,
        uploadedAt: formatShortDate(created.created_at),
        downloads: created.downloads,
        approved: created.approval_status === 'Approved',
        summary: created.description,
        bookmarked: false,
        fileName: created.file_name || undefined,
        fileSize: created.file_size ? Number(created.file_size) : undefined,
        fileMimeType: created.mime_type || undefined,
      },
    });
  })
);

router.post(
  '/:id/approve',
  authorizeRole('staff', 'college', 'admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: mat } = await supabase
      .from('study_materials')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!mat) throw new ApiError(404, 'Study material not found.');
    if (user.role !== 'admin' && mat.college_id && user.collegeId && mat.college_id !== user.collegeId) {
      throw new ApiError(403, 'You can only approve study materials from your own college.');
    }

    const { error } = await supabase
      .from('study_materials')
      .update({
        approval_status: 'Approved',
        approved_by: user.id,
        approved_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) throw new ApiError(500, 'Failed to approve study material.');

    if (mat.uploaded_by && mat.uploaded_by !== user.id) {
      await createUserNotification({
        userId: mat.uploaded_by,
        title: 'Study Material Approved',
        detail: `Your upload "${mat.title}" is now approved and live for students.`,
        linkTab: 'materials',
      });
    }

    res.json({ ok: true, approved: true });
  })
);

router.post(
  '/:id/bookmark',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const userId = req.user!.id;
    const { id } = req.params;

    const { data: existing } = await supabase
      .from('material_bookmarks')
      .select('id')
      .eq('material_id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      await supabase.from('material_bookmarks').delete().eq('id', existing.id);
      res.json({ bookmarked: false });
      return;
    }

    const { error } = await supabase
      .from('material_bookmarks')
      .insert({ material_id: id, user_id: userId });

    if (error) throw new ApiError(500, 'Failed to toggle bookmark.');
    res.json({ bookmarked: true });
  })
);

router.post(
  '/:id/download-url',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: mat } = await supabase
      .from('study_materials')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!mat) throw new ApiError(404, 'Study material not found.');

    const canAccess =
      mat.approval_status === 'Approved' ||
      mat.uploaded_by === user.id ||
      user.role === 'admin' ||
      ((user.role === 'staff' || user.role === 'college') && mat.college_id === user.collegeId);

    if (!canAccess) {
      throw new ApiError(403, 'This material is pending review and cannot be downloaded yet.');
    }

    await supabase.from('material_downloads').insert({
      material_id: id,
      user_id: user.id,
    });

    let signedUrl: string | null = null;
    if (mat.file_path) {
      const { data, error } = await supabase.storage
        .from('study-materials')
        .createSignedUrl(mat.file_path, 60, {
          download: mat.file_name || undefined,
        });
      if (!error && data?.signedUrl) {
        signedUrl = data.signedUrl;
      }
    }

    res.json({
      signedUrl,
      fileName: mat.file_name,
      downloads: (mat.downloads ?? 0) + 1,
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: mat } = await supabase
      .from('study_materials')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!mat) throw new ApiError(404, 'Study material not found.');

    const canDelete =
      mat.uploaded_by === user.id ||
      user.role === 'admin' ||
      (user.role === 'college' && mat.college_id === user.collegeId);

    if (!canDelete) {
      throw new ApiError(403, 'Only the uploader, college admin, or platform admin can delete this material.');
    }

    if (mat.file_path) {
      await supabase.storage.from('study-materials').remove([mat.file_path]);
    }

    const { error } = await supabase.from('study_materials').delete().eq('id', id);
    if (error) throw new ApiError(500, 'Failed to delete study material.');

    res.json({ ok: true });
  })
);

export default router;
