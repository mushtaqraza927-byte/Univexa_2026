import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { uploadRateLimiter } from '../middleware/rateLimiter.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import { ApiError, type AuthenticatedRequest } from '../types/api.ts';
import { createUserNotification, formatShortDate, formatShortTime, getSupabaseAdmin } from '../utils/supabaseAdmin.ts';

const router = Router();
router.use(authenticate);

const createGroupSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1).max(80).default('General'),
  description: z.string().trim().max(1000).optional().default(''),
});

const createPostSchema = z.object({
  category: z.enum(['General Discussion', 'Colleges', 'Projects', 'Discussions']).default('General Discussion'),
  communityId: z.string().uuid().optional().nullable(),
  communityName: z.string().trim().max(120).optional().nullable(),
  content: z.string().trim().min(1).max(5000),
  tags: z.array(z.string().trim().max(40)).max(15).optional().default([]),
  imagePath: z.string().trim().max(500).optional().nullable(),
  imageUrl: z.string().trim().max(1000).optional().nullable(),
});

const uploadImageUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  fileSize: z.number().int().positive().max(5 * 1024 * 1024),
});

const createCommentSchema = z.object({
  text: z.string().trim().min(1).max(1500),
});

const joinRequestSchema = z.object({
  applicantName: z.string().trim().max(150).optional(),
  applicantEmail: z.string().trim().email().optional(),
  applicantCollege: z.string().trim().max(200).optional(),
});

const reviewJoinRequestSchema = z.object({
  decision: z.enum(['Accepted', 'Rejected']),
});

const reportContentSchema = z.object({
  targetType: z.enum(['Post', 'Study Resource', 'Comment']).default('Post'),
  targetId: z.string().uuid().optional().nullable(),
  title: z.string().trim().max(200).optional().default(''),
  reason: z.string().trim().min(2).max(500),
  targetAuthor: z.string().trim().max(150).optional().default('Member'),
  excerpt: z.string().trim().max(1000).optional().default(''),
});

router.post(
  '/groups',
  validateBody(createGroupSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof createGroupSchema>;

    const { data: group, error } = await supabase
      .from('community_groups')
      .insert({
        name: body.name,
        category: body.category,
        description: body.description || `Collaborative campus space for ${body.name}.`,
        college_id: user.collegeId,
        owner_id: user.id,
        owner_name: user.fullName || user.email,
        owner_email: user.email,
        members_count: 1,
      })
      .select()
      .single();

    if (error || !group) throw new ApiError(500, 'Failed to create community.');

    await supabase.from('community_members').insert({
      community_id: group.id,
      user_id: user.id,
      role: 'owner',
    });

    res.status(201).json({
      group: {
        id: group.id,
        name: group.name,
        membersCount: 1,
        category: group.category,
        description: group.description,
        joined: true,
        memberKeys: [user.id],
        joinRequests: [],
        ownerKey: user.id,
        ownerEmail: group.owner_email,
        ownerName: group.owner_name,
      },
    });
  })
);

router.delete(
  '/groups/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: group } = await supabase
      .from('community_groups')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!group) throw new ApiError(404, 'Community not found.');
    if (group.owner_id !== user.id && user.role !== 'admin') {
      throw new ApiError(403, 'Only the community creator or an admin can delete this community.');
    }

    await supabase.from('community_groups').delete().eq('id', id);
    res.json({ ok: true });
  })
);

router.post(
  '/groups/:id/toggle-membership',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: group } = await supabase
      .from('community_groups')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (!group) throw new ApiError(404, 'Community not found.');

    const { data: membership } = await supabase
      .from('community_members')
      .select('id')
      .eq('community_id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (membership) {
      if (group.owner_id === user.id) {
        throw new ApiError(400, 'Creators remain members of their community (delete the community to close it).');
      }
      await supabase.from('community_members').delete().eq('id', membership.id);
      res.json({ action: 'left', joined: false });
      return;
    }

    const { data: existingPending } = await supabase
      .from('community_join_requests')
      .select('id')
      .eq('community_id', id)
      .eq('applicant_id', user.id)
      .eq('status', 'Pending')
      .maybeSingle();

    if (existingPending) {
      res.json({ action: 'already_pending', joined: false });
      return;
    }

    const { data: requestRow, error } = await supabase
      .from('community_join_requests')
      .insert({
        community_id: id,
        applicant_id: user.id,
        applicant_name: user.fullName || user.email,
        applicant_email: user.email,
        applicant_college: user.collegeName || 'Univexa Network',
        status: 'Pending',
      })
      .select()
      .single();

    if (error || !requestRow) throw new ApiError(500, 'Failed to submit join request.');

    if (group.owner_id && group.owner_id !== user.id) {
      await createUserNotification({
        userId: group.owner_id,
        title: `Community Join Request · ${group.name}`,
        detail: `${user.fullName || user.email} requested to join ${group.name}.`,
        linkTab: 'community',
      });
    }

    res.status(201).json({
      action: 'requested',
      joined: false,
      request: {
        id: requestRow.id,
        applicantKey: requestRow.applicant_id,
        applicantName: requestRow.applicant_name,
        applicantEmail: requestRow.applicant_email,
        applicantCollege: requestRow.applicant_college,
        status: requestRow.status,
        createdAt: formatShortDate(requestRow.created_at),
      },
    });
  })
);

router.post(
  '/groups/:id/join-requests',
  validateBody(joinRequestSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;
    const body = req.body as z.infer<typeof joinRequestSchema>;

    const { data: group } = await supabase
      .from('community_groups')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (!group) throw new ApiError(404, 'Community not found.');

    const { data: membership } = await supabase
      .from('community_members')
      .select('id')
      .eq('community_id', id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (membership) throw new ApiError(400, 'You are already a member of this community.');

    const { data: existingPending } = await supabase
      .from('community_join_requests')
      .select('id')
      .eq('community_id', id)
      .eq('applicant_id', user.id)
      .eq('status', 'Pending')
      .maybeSingle();
    if (existingPending) throw new ApiError(400, 'You already have a pending request.');

    const { data: requestRow, error } = await supabase
      .from('community_join_requests')
      .insert({
        community_id: id,
        applicant_id: user.id,
        applicant_name: body.applicantName || user.fullName || user.email,
        applicant_email: body.applicantEmail || user.email,
        applicant_college: body.applicantCollege || user.collegeName || 'Univexa Network',
        status: 'Pending',
      })
      .select()
      .single();

    if (error || !requestRow) throw new ApiError(500, 'Failed to submit join request.');

    if (group.owner_id !== user.id) {
      await createUserNotification({
        userId: group.owner_id,
        title: `Community Join Request · ${group.name}`,
        detail: `${requestRow.applicant_name} requested to join ${group.name}.`,
        linkTab: 'community',
      });
    }

    res.status(201).json({
      request: {
        id: requestRow.id,
        applicantKey: requestRow.applicant_id,
        applicantName: requestRow.applicant_name,
        applicantEmail: requestRow.applicant_email,
        applicantCollege: requestRow.applicant_college,
        status: requestRow.status,
        createdAt: formatShortDate(requestRow.created_at),
      },
    });
  })
);

router.patch(
  '/groups/:id/requests/:reqId',
  validateBody(reviewJoinRequestSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id, reqId } = req.params;
    const { decision } = req.body as z.infer<typeof reviewJoinRequestSchema>;

    const { data: group } = await supabase
      .from('community_groups')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (!group) throw new ApiError(404, 'Community not found.');
    if (group.owner_id !== user.id && user.role !== 'admin') {
      throw new ApiError(403, 'Only the community creator can review join requests.');
    }

    const { data: updatedReq, error } = await supabase
      .from('community_join_requests')
      .update({
        status: decision,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', reqId)
      .eq('community_id', id)
      .select()
      .single();

    if (error || !updatedReq) throw new ApiError(404, 'Join request not found.');

    if (decision === 'Accepted') {
      await supabase
        .from('community_members')
        .upsert(
          { community_id: id, user_id: updatedReq.applicant_id, role: 'member' },
          { onConflict: 'community_id,user_id' }
        );
    }

    await createUserNotification({
      userId: updatedReq.applicant_id,
      title: `Community Request ${decision}`,
      detail: `Your request to join "${group.name}" was ${decision.toLowerCase()}.`,
      linkTab: 'community',
    });

    res.json({ ok: true, status: decision });
  })
);

router.post(
  '/posts/upload-url',
  uploadRateLimiter,
  validateBody(uploadImageUrlSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { fileName } = req.body as z.infer<typeof uploadImageUrlSchema>;
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 100);
    const path = `${req.user!.id}/${Date.now()}_${safeName}`;

    const { data, error } = await supabase.storage
      .from('community-uploads')
      .createSignedUploadUrl(path);

    if (error || !data) throw new ApiError(500, 'Failed to generate image upload URL.');

    const { data: publicUrlData } = supabase.storage.from('community-uploads').getPublicUrl(data.path);

    res.json({
      bucket: 'community-uploads',
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
      publicUrl: publicUrlData.publicUrl,
    });
  })
);

router.post(
  '/posts',
  validateBody(createPostSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof createPostSchema>;

    const { data: post, error } = await supabase
      .from('community_posts')
      .insert({
        community_id: body.communityId ?? null,
        community_name: body.communityName ?? null,
        author_id: user.id,
        author_name: user.fullName || user.email,
        author_email: user.email,
        college_id: user.collegeId,
        college_name: user.collegeName || 'Univexa Network',
        category: body.category,
        content: body.content,
        tags: body.tags,
        image_path: body.imagePath ?? null,
        image_url: body.imageUrl ?? null,
      })
      .select()
      .single();

    if (error || !post) throw new ApiError(500, 'Failed to publish post.');

    res.status(201).json({
      post: {
        id: post.id,
        author: post.author_name,
        authorEmail: post.author_email,
        college: post.college_name,
        category: post.category,
        communityId: post.community_id || undefined,
        communityName: post.community_name || undefined,
        content: post.content,
        tags: post.tags ?? [],
        imageUrl: post.image_url || undefined,
        createdAt: formatShortDate(post.created_at),
        likes: 0,
        shares: 0,
        likedByMe: false,
        comments: [],
      },
    });
  })
);

router.delete(
  '/posts/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;

    const { data: post } = await supabase
      .from('community_posts')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (!post) throw new ApiError(404, 'Post not found.');

    if (post.author_id !== user.id && user.role !== 'admin') {
      throw new ApiError(403, 'You can only delete your own posts.');
    }

    if (post.image_path) {
      await supabase.storage.from('community-uploads').remove([post.image_path]);
    }

    await supabase.from('community_posts').delete().eq('id', id);
    res.json({ ok: true });
  })
);

router.post(
  '/posts/:id/like',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const userId = req.user!.id;
    const { id } = req.params;

    const { data: existing } = await supabase
      .from('community_post_likes')
      .select('id')
      .eq('post_id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      await supabase.from('community_post_likes').delete().eq('id', existing.id);
    } else {
      const { error } = await supabase
        .from('community_post_likes')
        .insert({ post_id: id, user_id: userId });
      if (error) throw new ApiError(404, 'Post not found.');
    }

    const { data: post } = await supabase
      .from('community_posts')
      .select('likes_count')
      .eq('id', id)
      .maybeSingle();

    res.json({ liked: !existing, likes: post?.likes_count ?? 0 });
  })
);

router.post(
  '/posts/:id/comments',
  validateBody(createCommentSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const { id } = req.params;
    const { text } = req.body as z.infer<typeof createCommentSchema>;

    const { data: comment, error } = await supabase
      .from('community_comments')
      .insert({
        post_id: id,
        author_id: user.id,
        author_name: user.fullName || user.email,
        author_email: user.email,
        college_name: user.collegeName || 'Univexa Network',
        content: text,
      })
      .select()
      .single();

    if (error || !comment) throw new ApiError(500, 'Failed to add comment.');

    res.status(201).json({
      comment: {
        id: comment.id,
        author: comment.author_name,
        authorEmail: comment.author_email,
        college: comment.college_name,
        text: comment.content,
        createdAt: formatShortTime(comment.created_at),
      },
    });
  })
);

router.post(
  '/posts/:id/share',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseAdmin();
    const { id } = req.params;
    const { data: post } = await supabase
      .from('community_posts')
      .select('shares_count')
      .eq('id', id)
      .maybeSingle();
    if (!post) throw new ApiError(404, 'Post not found.');

    const nextShares = (post.shares_count ?? 0) + 1;
    await supabase.from('community_posts').update({ shares_count: nextShares }).eq('id', id);
    res.json({ shares: nextShares });
  })
);

router.post(
  '/reports',
  validateBody(reportContentSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    const body = req.body as z.infer<typeof reportContentSchema>;

    let resolvedTitle = body.title.trim();
    let resolvedAuthor = body.targetAuthor.trim() || 'Member';
    let resolvedExcerpt = body.excerpt.trim();

    if (body.targetId) {
      if (body.targetType === 'Post') {
        const { data: post } = await supabase
          .from('community_posts')
          .select('id, author_name, category, community_name, content')
          .eq('id', body.targetId)
          .maybeSingle();
        if (!post) throw new ApiError(404, 'Community post not found.');
        const snippet = post.content.trim().slice(0, 80);
        resolvedTitle =
          `${post.community_name || post.category || 'Community Post'}: ${snippet}${
            post.content.trim().length > 80 ? '...' : ''
          }`.slice(0, 200);
        resolvedAuthor = post.author_name || resolvedAuthor;
        resolvedExcerpt = post.content.trim().slice(0, 500);
      } else if (body.targetType === 'Study Resource') {
        const { data: mat } = await supabase
          .from('study_materials')
          .select('id, title, subject, author_name, description')
          .eq('id', body.targetId)
          .maybeSingle();
        if (!mat) throw new ApiError(404, 'Study material not found.');
        resolvedTitle = (mat.title || `${mat.subject} Resource`).slice(0, 200);
        resolvedAuthor = mat.author_name || resolvedAuthor;
        resolvedExcerpt = (mat.description || mat.title || '').trim().slice(0, 500);
      } else if (body.targetType === 'Comment') {
        const { data: comment } = await supabase
          .from('community_comments')
          .select('id, author_name, content')
          .eq('id', body.targetId)
          .maybeSingle();
        if (!comment) throw new ApiError(404, 'Comment not found.');
        resolvedTitle = `Comment by ${comment.author_name || 'Member'}`.slice(0, 200);
        resolvedAuthor = comment.author_name || resolvedAuthor;
        resolvedExcerpt = comment.content.trim().slice(0, 500);
      }

      const { data: existing } = await supabase
        .from('community_reports')
        .select('id')
        .eq('reporter_id', user.id)
        .eq('target_type', body.targetType)
        .eq('target_id', body.targetId)
        .eq('status', 'Open')
        .maybeSingle();
      if (existing) {
        throw new ApiError(409, 'You have already reported this content. Our admins are reviewing it.');
      }
    }

    if (!resolvedTitle || resolvedTitle.length < 2) {
      resolvedTitle = `Reported ${body.targetType}`;
    }

    const { data: commReport, error } = await supabase
      .from('community_reports')
      .insert({
        target_type: body.targetType,
        target_id: body.targetId ?? null,
        title: resolvedTitle,
        reporter_id: user.id,
        reporter_name: user.fullName || user.email,
        reason: body.reason,
        target_author: resolvedAuthor,
        excerpt: resolvedExcerpt,
        status: 'Open',
      })
      .select()
      .single();

    if (error || !commReport) throw new ApiError(500, 'Failed to submit content report.');

    const { error: modError } = await supabase.from('moderation_reports').insert({
      community_report_id: commReport.id,
      title: resolvedTitle,
      category: body.targetType,
      target_id: body.targetId ?? null,
      reported_by_id: user.id,
      reported_by_name: user.fullName || user.email,
      reason: body.reason,
      target_author: resolvedAuthor,
      excerpt: resolvedExcerpt,
      status: 'Open',
    });

    if (modError) {
      await supabase.from('community_reports').delete().eq('id', commReport.id);
      throw new ApiError(500, 'Failed to forward report to admin moderation queue.');
    }

    res.status(201).json({ ok: true, id: commReport.id });
  })
);

export default router;
