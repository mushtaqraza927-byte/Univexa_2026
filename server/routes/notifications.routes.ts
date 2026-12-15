import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { authorizeRole } from '../middleware/authorizeRole.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { formatShortDate, getSupabaseAdmin, normalizeCollegeName } from '../utils/supabaseAdmin.ts';

const router = Router();

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.enum(['General', 'Placements', 'Workshops', 'Academics']).default('General'),
  author: z.string().trim().max(160).optional(),
  college: z.string().trim().max(200).optional(),
  summary: z.string().trim().max(3000).optional().default('Official college notice.'),
});

router.patch(
  '/notifications/:id/read',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;

    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', req.user!.id);

    res.json({ ok: true });
  })
);

router.post(
  '/notifications/mark-all-read',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user!.id)
      .eq('is_read', false);

    res.json({ ok: true });
  })
);

router.delete(
  '/notifications',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    await supabase.from('notifications').delete().eq('user_id', req.user!.id);
    res.json({ ok: true });
  })
);

router.get(
  '/announcements',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;

    if (user.role !== 'admin' && !user.collegeId) {
      res.json({ announcements: [] });
      return;
    }

    const query = supabase
      .from('college_announcements')
      .select('*')
      .order('published_at', { ascending: false });

    if (user.role !== 'admin' && user.collegeId) {
      query.eq('college_id', user.collegeId);
    }

    const { data } = await query;
    res.json({
      announcements: (data ?? []).map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        date: formatShortDate(a.published_at),
        author: a.author_name,
        college: a.college_name,
        summary: a.summary,
      })),
    });
  })
);

router.post(
  '/announcements',
  authenticate,
  authorizeRole('college', 'staff', 'admin'),
  validateBody(createAnnouncementSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof createAnnouncementSchema>;

    let collegeId = user.collegeId;
    let collegeName = user.collegeName || body.college || '';

    if (!collegeId && body.college) {
      const norm = normalizeCollegeName(body.college);
      const { data: matched } = await supabase
        .from('colleges')
        .select('id, college_name')
        .eq('normalized_name', norm)
        .maybeSingle();
      if (matched) {
        collegeId = matched.id;
        collegeName = matched.college_name;
      }
    }

    if (!collegeId) {
      throw new ApiError(
        400,
        'Your account must be linked to an institution before publishing college announcements.'
      );
    }

    const { data: created, error } = await supabase
      .from('college_announcements')
      .insert({
        college_id: collegeId,
        college_name: collegeName,
        author_id: user.id,
        author_name: body.author || `${collegeName} Office`,
        title: body.title,
        category: body.category,
        summary: body.summary,
      })
      .select()
      .single();

    if (error || !created) throw new ApiError(500, 'Failed to publish announcement.');

    // Fan out notifications to active members of this college
    const { data: members } = await supabase
      .from('college_memberships')
      .select('user_id')
      .eq('college_id', collegeId)
      .eq('status', 'Active')
      .neq('user_id', user.id);

    if (members && members.length > 0) {
      await supabase.from('notifications').insert(
        members.slice(0, 200).map((m) => ({
          user_id: m.user_id,
          title: `${collegeName} · ${created.category}`,
          detail: created.title,
          link_tab: 'announcements',
        }))
      );
    }

    res.status(201).json({
      announcement: {
        id: created.id,
        title: created.title,
        category: created.category,
        date: formatShortDate(created.published_at),
        author: created.author_name,
        college: created.college_name,
        summary: created.summary,
      },
    });
  })
);

export default router;
