import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { optionalAuthenticate } from '../middleware/authenticate.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { uploadRateLimiter } from '../middleware/rateLimiter.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import {
  formatShortDate,
  formatShortTime,
  getSupabaseAdmin,
  isSupabaseServerConfigured,
  logAuditEvent,
  normalizeSafeExternalUrl,
} from '../utils/supabaseAdmin.ts';

const router = Router();

const MAX_VERIFICATION_DOC_BYTES = 10 * 1024 * 1024; // 10 MB bucket limit
const VERIFICATION_DOC_BUCKET = 'college-verification-documents';
const ALLOWED_VERIFICATION_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);
const ALLOWED_VERIFICATION_EXTS = /\.(pdf|jpe?g|png)$/i;
const SAFE_INQUIRY_DOC_PATH = /^inquiries\/\d+_[0-9a-f-]{36}_[a-zA-Z0-9._-]+$/i;

const sanitizeFileName = (name: string): string =>
  name.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'document.pdf';

const contactUploadUrlSchema = z.object({
  fileName: z.string().trim().min(1, 'File name is required').max(200),
  mimeType: z.string().trim().min(1, 'File type is required').max(150),
  fileSize: z
    .number()
    .int()
    .positive('File cannot be empty')
    .max(MAX_VERIFICATION_DOC_BYTES, 'Verification document must be 10 MB or smaller.'),
});

const contactSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').max(180),
  college: z.string().trim().max(180).optional().default(''),
  message: z.string().trim().min(2, 'Message is required').max(3000),
  documentPath: z.string().trim().max(300).optional(),
  documentName: z.string().trim().max(200).optional(),
  documentSize: z.number().int().positive().max(MAX_VERIFICATION_DOC_BYTES).optional(),
  documentMimeType: z.string().trim().max(150).optional(),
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

router.get(
  '/community',
  asyncHandler(async (_req, res) => {
    if (!isSupabaseServerConfigured()) {
      res.json({ communities: [], communityPosts: [] });
      return;
    }
    const supabase = getSupabaseAdmin();
    const [groupsRes, postsRes, commentsRes, likesRes] = await Promise.all([
      supabase
        .from('community_groups')
        .select('id, name, category, description, members_count, owner_name')
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('community_posts')
        .select(
          'id, author_name, college_name, category, community_id, community_name, content, tags, image_url, shares_count, created_at'
        )
        .is('community_id', null)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('community_comments')
        .select('id, post_id, author_name, college_name, body, created_at')
        .order('created_at', { ascending: true }),
      supabase.from('community_post_likes').select('post_id'),
    ]);

    const commentsByPost = new Map<
      string,
      Array<{ id: string; author: string; college: string; text: string; createdAt: string }>
    >();
    for (const c of commentsRes.data ?? []) {
      const list = commentsByPost.get(c.post_id) ?? [];
      list.push({
        id: c.id,
        author: c.author_name,
        college: c.college_name || 'Campus Network',
        text: c.body,
        createdAt: formatShortTime(c.created_at),
      });
      commentsByPost.set(c.post_id, list);
    }

    const likeCounts = new Map<string, number>();
    for (const l of likesRes.data ?? []) {
      likeCounts.set(l.post_id, (likeCounts.get(l.post_id) ?? 0) + 1);
    }

    res.json({
      communities: (groupsRes.data ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        membersCount: g.members_count ?? 1,
        category: g.category || 'General',
        description: g.description || '',
        joined: false,
        memberKeys: [],
        joinRequests: [],
        ownerName: g.owner_name || '',
      })),
      communityPosts: (postsRes.data ?? []).map((p) => ({
        id: p.id,
        author: p.author_name,
        authorEmail: '',
        college: p.college_name || 'Campus Network',
        category: p.category,
        communityId: p.community_id ?? undefined,
        communityName: p.community_name ?? undefined,
        content: p.content,
        tags: p.tags ?? [],
        imageUrl: p.image_url ?? undefined,
        likes: likeCounts.get(p.id) ?? 0,
        likedByMe: false,
        shares: p.shares_count ?? 0,
        comments: commentsByPost.get(p.id) ?? [],
        createdAt: formatShortDate(p.created_at),
      })),
    });
  })
);

router.post(
  '/contact/upload-url',
  uploadRateLimiter,
  validateBody(contactUploadUrlSchema),
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { fileName, mimeType } = req.body as z.infer<typeof contactUploadUrlSchema>;
    const normalizedMime = mimeType.toLowerCase();

    if (!ALLOWED_VERIFICATION_MIMES.has(normalizedMime) || !ALLOWED_VERIFICATION_EXTS.test(fileName)) {
      throw new ApiError(400, 'Unsupported document format. Allowed: PDF, JPG, or PNG (max 10 MB).');
    }

    const safeName = sanitizeFileName(fileName);
    const objectPath = `inquiries/${Date.now()}_${crypto.randomUUID()}_${safeName}`;

    const { data, error } = await supabase.storage
      .from(VERIFICATION_DOC_BUCKET)
      .createSignedUploadUrl(objectPath);

    if (error || !data) {
      throw new ApiError(500, error?.message || 'Unable to prepare secure document upload.');
    }

    res.json({
      bucket: VERIFICATION_DOC_BUCKET,
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
    });
  })
);

router.post(
  '/contact',
  uploadRateLimiter,
  validateBody(contactSchema),
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const {
      name,
      email,
      college,
      message,
      documentPath,
      documentName,
      documentSize,
      documentMimeType,
    } = req.body as z.infer<typeof contactSchema>;

    const hasDoc = Boolean(documentPath);
    if (hasDoc) {
      if (!SAFE_INQUIRY_DOC_PATH.test(documentPath!) || documentPath!.includes('..')) {
        throw new ApiError(400, 'Invalid verification document reference.');
      }
      if (documentMimeType && !ALLOWED_VERIFICATION_MIMES.has(documentMimeType.toLowerCase())) {
        throw new ApiError(400, 'Unsupported verification document type. Allowed: PDF, JPG, or PNG.');
      }
      if (documentName && !ALLOWED_VERIFICATION_EXTS.test(documentName)) {
        throw new ApiError(400, 'Unsupported verification document extension. Allowed: PDF, JPG, or PNG.');
      }

      const { data: existingDoc } = await supabase
        .from('contact_inquiries')
        .select('id')
        .eq('document_path', documentPath!)
        .maybeSingle();

      if (existingDoc) {
        throw new ApiError(409, 'This verification document has already been submitted.');
      }
    }

    const basePayload = {
      full_name: name,
      email: email.toLowerCase(),
      college_name: college,
      message,
    };

    const fullPayload = hasDoc
      ? {
          ...basePayload,
          document_path: documentPath!,
          document_name: sanitizeFileName(documentName || 'verification-document.pdf'),
          document_size: documentSize ?? null,
          document_mime_type: documentMimeType ?? null,
        }
      : basePayload;

    let { error } = await supabase.from('contact_inquiries').insert(fullPayload);

    if (error && hasDoc && /document_path|column.*does not exist/i.test(error.message || '')) {
      res.status(500).json({
        error:
          'Document storage columns are not configured yet. Please run migration 006_contact_inquiry_documents.sql in Supabase.',
      });
      return;
    }

    if (error && !hasDoc && /column.*does not exist/i.test(error.message || '')) {
      const retry = await supabase.from('contact_inquiries').insert(basePayload);
      error = retry.error;
    }

    if (error) {
      res.status(500).json({ error: 'Failed to save your inquiry. Please try again.' });
      return;
    }

    await logAuditEvent({
      actorId: null,
      actorRole: 'visitor',
      event: `New interested college inquiry from ${college || name}${hasDoc ? ' (document attached)' : ''}`,
      entityType: 'contact_inquiry',
    });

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
