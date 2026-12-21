import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { authorizeRole } from '../middleware/authorizeRole.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { uploadRateLimiter } from '../middleware/rateLimiter.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { getSupabaseAdmin, normalizeSafeExternalUrl } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate);

const createEventSchema = z.object({
  title: z.string().trim().min(2).max(180),
  organizer: z.string().trim().min(1).max(160),
  type: z.enum(['Hackathon', 'Webinar', 'Workshop', 'College Fest', 'Tech Talk']),
  scope: z.enum(['Inter-College', 'Intra-College']).default('Inter-College'),
  date: z.string().trim().max(80).default('TBD'),
  mode: z.string().trim().max(120).default('Campus / Hybrid'),
  capacity: z.number().int().min(1).max(50000).default(100),
  registrations: z.number().int().min(0).max(50000).optional().default(0),
  prizeOrOutcome: z.string().trim().max(200).optional().default('Participation Certificate'),
  formLink: z.string().trim().max(500).optional().nullable(),
  imageUrl: z.string().trim().max(1000).optional().nullable(),
  imagePath: z.string().trim().max(500).optional().nullable(),
  description: z.string().trim().max(3000).optional().default(''),
});

const updateEventSchema = createEventSchema.partial();

const uploadImageSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  fileSize: z.number().int().positive().max(5 * 1024 * 1024),
});

router.post(
  '/upload-url',
  authorizeRole('college', 'staff', 'admin'),
  uploadRateLimiter,
  validateBody(uploadImageSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { fileName } = req.body as z.infer<typeof uploadImageSchema>;
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 100);
    const path = `${req.user!.id}/${Date.now()}_${safeName}`;

    const { data, error } = await supabase.storage
      .from('event-images')
      .createSignedUploadUrl(path);

    if (error || !data) throw new ApiError(500, 'Failed to generate banner upload URL.');

    const { data: pub } = supabase.storage.from('event-images').getPublicUrl(data.path);

    res.json({
      bucket: 'event-images',
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
      publicUrl: pub.publicUrl,
    });
  })
);

router.post(
  '/',
  authorizeRole('college', 'staff', 'admin'),
  validateBody(createEventSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof createEventSchema>;
    const safeFormLink = body.formLink ? normalizeSafeExternalUrl(body.formLink) : null;

    if (body.scope === 'Intra-College' && user.role !== 'admin' && !user.collegeId) {
      throw new ApiError(
        400,
        'Your account must be linked to a college before publishing an Intra-College event.'
      );
    }

    const { data: ev, error } = await supabase
      .from('events')
      .insert({
        title: body.title,
        organizer: body.organizer,
        college_id: user.collegeId,
        created_by: user.id,
        event_type: body.type,
        scope: body.scope,
        event_date: body.date,
        mode: body.mode,
        capacity: body.capacity,
        registrations_count: Math.min(body.capacity, body.registrations ?? 0),
        prize_or_outcome: body.prizeOrOutcome,
        form_link: safeFormLink,
        image_path: body.imagePath ?? null,
        image_url: body.imageUrl ?? null,
        description: body.description,
      })
      .select()
      .single();

    if (error || !ev) {
      if (error?.message?.includes('scope') || error?.code === '42703') {
        throw new ApiError(
          500,
          'Database is missing the scope column. Run supabase/migrations/005_inter_intra_college_scope.sql in Supabase SQL Editor.'
        );
      }
      throw new ApiError(500, 'Failed to publish event.');
    }

    res.status(201).json({
      event: {
        id: ev.id,
        title: ev.title,
        organizer: ev.organizer,
        type: ev.event_type,
        scope: ev.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College',
        collegeId: ev.college_id ?? null,
        collegeName: user.collegeName || '',
        date: ev.event_date,
        mode: ev.mode,
        registrations: ev.registrations_count,
        capacity: ev.capacity,
        prizeOrOutcome: ev.prize_or_outcome,
        registered: false,
        registeredByKeys: [],
        formLink: ev.form_link || undefined,
        imageUrl: ev.image_url || undefined,
        description: ev.description,
      },
    });
  })
);

router.patch(
  '/:id',
  authorizeRole('college', 'staff', 'admin'),
  validateBody(updateEventSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;
    const body = req.body as z.infer<typeof updateEventSchema>;

    const { data: existing } = await supabase.from('events').select('*').eq('id', id).maybeSingle();
    if (!existing) throw new ApiError(404, 'Event not found.');

    if (
      user.role !== 'admin' &&
      existing.created_by !== user.id &&
      existing.college_id !== user.collegeId
    ) {
      throw new ApiError(403, 'You do not have permission to edit this event.');
    }

    const patch: Record<string, unknown> = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.type !== undefined) patch.event_type = body.type;
    if (body.scope !== undefined) {
      if (body.scope === 'Intra-College' && user.role !== 'admin' && !existing.college_id && !user.collegeId) {
        throw new ApiError(
          400,
          'Your account must be linked to a college before marking an event as Intra-College.'
        );
      }
      patch.scope = body.scope;
    }
    if (body.date !== undefined) patch.event_date = body.date;
    if (body.mode !== undefined) patch.mode = body.mode;
    if (body.capacity !== undefined) patch.capacity = body.capacity;
    if (body.registrations !== undefined) patch.registrations_count = body.registrations;
    if (body.prizeOrOutcome !== undefined) patch.prize_or_outcome = body.prizeOrOutcome;
    if (body.formLink !== undefined) {
      patch.form_link = body.formLink ? normalizeSafeExternalUrl(body.formLink) : null;
    }
    if (body.imageUrl !== undefined) patch.image_url = body.imageUrl || null;
    if (body.imagePath !== undefined) patch.image_path = body.imagePath || null;
    if (body.description !== undefined) patch.description = body.description;

    const { data: updated, error } = await supabase
      .from('events')
      .update(patch)
      .eq('id', id)
      .select()
      .single();

    if (error || !updated) {
      if (error?.message?.includes('scope') || error?.code === '42703') {
        throw new ApiError(
          500,
          'Database is missing the scope column. Run supabase/migrations/005_inter_intra_college_scope.sql in Supabase SQL Editor.'
        );
      }
      throw new ApiError(500, 'Failed to update event.');
    }

    res.json({ ok: true, event: updated });
  })
);

router.post(
  '/:id/register',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const userId = user.id;
    const { id } = req.params;

    const { data: targetEvent } = await supabase
      .from('events')
      .select('id, scope, college_id, created_by')
      .eq('id', id)
      .maybeSingle();

    if (!targetEvent) throw new ApiError(404, 'Event not found.');

    if (
      targetEvent.scope === 'Intra-College' &&
      user.role !== 'admin' &&
      targetEvent.created_by !== userId &&
      (!targetEvent.college_id || targetEvent.college_id !== user.collegeId)
    ) {
      throw new ApiError(403, 'This event is restricted to students of the hosting college.');
    }

    const { data: existing } = await supabase
      .from('event_registrations')
      .select('id')
      .eq('event_id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      await supabase.from('event_registrations').delete().eq('id', existing.id);
      const { data: ev } = await supabase
        .from('events')
        .select('registrations_count')
        .eq('id', id)
        .maybeSingle();
      res.json({ registered: false, registrations: ev?.registrations_count ?? 0 });
      return;
    }

    const { error } = await supabase.from('event_registrations').insert({
      event_id: id,
      user_id: userId,
    });

    if (error) {
      throw new ApiError(400, error.message || 'Unable to register (event may be full).');
    }

    const { data: ev } = await supabase
      .from('events')
      .select('registrations_count')
      .eq('id', id)
      .maybeSingle();

    res.json({ registered: true, registrations: ev?.registrations_count ?? 1 });
  })
);

export default router;
