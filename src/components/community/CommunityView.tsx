import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  Hash,
  Heart,
  Image as ImageIcon,
  Inbox,
  LogOut,
  Mail,
  MessageSquare,
  Plus,
  Search,
  Send,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { apiFetch } from '../../lib/apiClient';
import { CommunityGroup, CommunityPost } from '../../types/univexa';
import { ReportContentMenu } from '../common/ReportContentMenu';

interface CommunityViewProps {
  explorerMode?: boolean;
}

export const CommunityView: React.FC<CommunityViewProps> = ({ explorerMode = false }) => {
  const {
    currentUserId,
    communityPosts,
    communities,
    studentProfile,
    staffProfile,
    collegeProfile,
    activeRole,
    activeUserEmail,
    createCommunityPost,
    createCommunityGroup,
    deleteCommunityGroup,
    toggleLikePost,
    shareCommunityPost,
    addCommentToPost,
    toggleJoinCommunity,
    submitCommunityJoinRequest,
    reviewCommunityJoinRequest,
    navigateTo,
    canGoBack,
    goBack,
    notify,
  } = useAppState();

  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'All' | CommunityPost['category']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setPreviewPost(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const [problemText, setProblemText] = useState('');
  const [newCategory, setNewCategory] = useState<CommunityPost['category']>('General Discussion');
  const [newTags, setNewTags] = useState('');
  const [postImage, setPostImage] = useState<string>('');
  const [postImageName, setPostImageName] = useState<string>('');
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [expandedRequests, setExpandedRequests] = useState<Record<string, boolean>>({});
  const [previewPost, setPreviewPost] = useState<CommunityPost | null>(null);
  const [downloadingPostId, setDownloadingPostId] = useState<string | null>(null);

  const [communityModalMode, setCommunityModalMode] = useState<'create' | null>(null);
  const [publicCommunityPosts, setPublicCommunityPosts] = useState<CommunityPost[]>([]);
  const [publicCommunities, setPublicCommunities] = useState<CommunityGroup[]>([]);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [groupForm, setGroupForm] = useState({
    name: '',
    category: 'Technical',
    description: '',
  });

  useEffect(() => {
    if (activeRole || communityPosts.length > 0 || communities.length > 0) return;
    let cancelled = false;
    apiFetch<{ communities?: CommunityGroup[]; communityPosts?: CommunityPost[] }>(
      '/api/public/community',
      { skipAuth: true }
    )
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.communities)) setPublicCommunities(res.communities);
        if (Array.isArray(res.communityPosts)) setPublicCommunityPosts(res.communityPosts);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeRole, communityPosts.length, communities.length]);

  const effectivePosts = activeRole ? communityPosts : communityPosts.length > 0 ? communityPosts : publicCommunityPosts;
  const effectiveCommunities = activeRole ? communities : communities.length > 0 ? communities : publicCommunities;

  const loggedInEmail =
    (activeRole === 'student'
      ? studentProfile.email.trim()
      : activeRole === 'staff'
      ? staffProfile.email.trim()
      : activeRole === 'college'
      ? collegeProfile.placementEmail.trim()
      : '') ||
    activeUserEmail?.trim() ||
    '';

  const authorName =
    activeRole === 'staff'
      ? staffProfile.name.trim() || 'Faculty Member'
      : activeRole === 'college'
      ? collegeProfile.name.trim() || 'College Admin'
      : activeRole === 'admin'
      ? 'Platform Admin'
      : studentProfile.name.trim() || 'Student Member';

  const authorCollege =
    activeRole === 'college'
      ? collegeProfile.name.trim() || 'Verified Institution'
      : activeRole === 'staff'
      ? staffProfile.college.trim() || collegeProfile.name.trim() || 'Campus Faculty'
      : activeRole === 'admin'
      ? 'Univexa'
      : studentProfile.college.trim() || 'Campus Network';

  const currentUserKey =
    currentUserId ||
    `${activeRole || 'user'}:${loggedInEmail.toLowerCase() || authorName.toLowerCase()}`;

  const isCreatorOf = (group: CommunityGroup) =>
    (Boolean(group.ownerKey) && group.ownerKey === currentUserKey) ||
    (Boolean(loggedInEmail) &&
      Boolean(group.ownerEmail) &&
      group.ownerEmail?.toLowerCase() === loggedInEmail.toLowerCase());

  const isMemberOf = (group: CommunityGroup) =>
    isCreatorOf(group) ||
    (Array.isArray(group.memberKeys) ? group.memberKeys.includes(currentUserKey) : group.joined);

  const getMyPendingRequest = (group: CommunityGroup) =>
    (group.joinRequests ?? []).find(
      (r) =>
        r.status === 'Pending' &&
        (r.applicantKey === currentUserKey ||
          (Boolean(loggedInEmail) &&
            Boolean(r.applicantEmail) &&
            r.applicantEmail.toLowerCase() === loggedInEmail.toLowerCase()))
    );

  const handleAskToJoin = (group: CommunityGroup) => {
    if (!activeRole) {
      notify('Please sign in first to ask to join a community.');
      navigateTo('login-select');
      return;
    }
    submitCommunityJoinRequest(group.id, {
      applicantKey: currentUserKey,
      applicantName: authorName,
      applicantEmail: loggedInEmail,
      applicantCollege: authorCollege,
    });
  };

  const selectedCommunity = useMemo(
    () => effectiveCommunities.find((c) => c.id === selectedCommunityId) ?? null,
    [effectiveCommunities, selectedCommunityId]
  );

  const matchesPostQuery = (p: CommunityPost, rawQuery: string) => {
    const q = rawQuery.trim().toLowerCase();
    if (!q) return true;
    const qTag = q.replace(/^#+/, '');
    return (
      (p.content ?? '').toLowerCase().includes(q) ||
      (p.author ?? '').toLowerCase().includes(q) ||
      (p.authorEmail ?? '').toLowerCase().includes(q) ||
      (p.college ?? '').toLowerCase().includes(q) ||
      (p.category ?? '').toLowerCase().includes(q) ||
      (p.communityName ?? '').toLowerCase().includes(q) ||
      (p.tags ?? []).some((t) => (t ?? '').toLowerCase().replace(/^#+/, '').includes(qTag || q)) ||
      (p.comments ?? []).some(
        (c) =>
          (c.text ?? '').toLowerCase().includes(q) ||
          (c.author ?? '').toLowerCase().includes(q) ||
          (c.authorEmail ?? '').toLowerCase().includes(q)
      )
    );
  };

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectivePosts.filter((p) => {
      if (selectedCommunity) {
        if (p.communityId !== selectedCommunity.id) return false;
      } else if (!q) {
        if (p.communityId) return false;
        if (filter !== 'All' && p.category !== filter) return false;
      } else {
        if (filter !== 'All' && p.category !== filter) return false;
      }

      return matchesPostQuery(p, q);
    });
  }, [effectivePosts, selectedCommunity, filter, searchQuery]);

  const filteredCommunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return effectiveCommunities;
    return effectiveCommunities.filter(
      (g) =>
        (g.name ?? '').toLowerCase().includes(q) ||
        (g.category ?? '').toLowerCase().includes(q) ||
        (g.description ?? '').toLowerCase().includes(q) ||
        (g.ownerEmail ?? '').toLowerCase().includes(q) ||
        (g.ownerName ?? '').toLowerCase().includes(q)
    );
  }, [effectiveCommunities, searchQuery]);

  const requireAuthAction = (actionLabel: string): boolean => {
    if (activeRole) return true;
    notify(`Please sign in to ${actionLabel}.`);
    navigateTo('login-select');
    return false;
  };

  const handlePublishPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuthAction('publish a post')) return;
    if (!problemText.trim()) return;

    if (selectedCommunity && !isMemberOf(selectedCommunity)) {
      notify(`Wait for creator acceptance in "${selectedCommunity.name}" before posting.`);
      return;
    }

    const parsedTags = newTags
      .split(/[,\s]+/)
      .map((t) => t.trim().replace(/^#+/, ''))
      .filter(Boolean);

    createCommunityPost({
      author: authorName,
      authorEmail: loggedInEmail || 'Not provided',
      college: authorCollege,
      category: selectedCommunity ? 'Discussions' : newCategory,
      communityId: selectedCommunity?.id,
      communityName: selectedCommunity?.name,
      content: problemText.trim(),
      tags: parsedTags.length > 0 ? parsedTags : ['General'],
      imageUrl: postImage || undefined,
    });
    setProblemText('');
    setNewTags('');
    setPostImage('');
    setPostImageName('');
    setComposerOpen(false);
  };

  const handleCreateOrAddCommunity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuthAction('create a community')) return;
    if (!groupForm.name.trim()) return;

    createCommunityGroup({
      name: groupForm.name.trim(),
      category: groupForm.category.trim() || 'General',
      description:
        groupForm.description.trim() ||
        'Intercollege discussion and peer problem-solving community.',
      ownerKey: currentUserKey,
      ownerEmail: loggedInEmail || 'Not provided',
      ownerName: authorName,
      joined: true,
    });

    setGroupForm({
      name: '',
      category: 'Technical',
      description: '',
    });
    setCommunityModalMode(null);
  };

  const handleAddComment = (postId: string) => {
    if (!requireAuthAction('reply to posts')) return;
    if (selectedCommunity && !isMemberOf(selectedCommunity)) {
      notify(`Wait for creator acceptance in "${selectedCommunity.name}" to reply.`);
      return;
    }
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    addCommentToPost(postId, authorName, authorCollege, text, loggedInEmail || undefined);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));
  };

  const handleLike = (postId: string) => {
    if (!requireAuthAction('like posts')) return;
    if (selectedCommunity && !isMemberOf(selectedCommunity)) {
      notify(`Join "${selectedCommunity.name}" to like posts.`);
      return;
    }
    toggleLikePost(postId);
  };

  const handleShare = (postId: string) => {
    if (!requireAuthAction('share posts')) return;
    if (selectedCommunity && !isMemberOf(selectedCommunity)) {
      notify(`Join "${selectedCommunity.name}" to share posts.`);
      return;
    }
    shareCommunityPost(postId);
  };

  const getImageExtension = (imageUrl: string, mimeType?: string): string => {
    const rawMime =
      mimeType ||
      (imageUrl.startsWith('data:image/')
        ? imageUrl.slice('data:'.length).split(';')[0]
        : '');
    if (rawMime.startsWith('image/')) {
      const sub = rawMime.slice('image/'.length).split('+')[0].toLowerCase();
      if (sub === 'jpeg') return 'jpg';
      if (/^[a-z0-9]+$/.test(sub)) return sub;
    }
    try {
      const pathname = new URL(imageUrl, window.location.origin).pathname;
      const match = pathname.match(/\.([a-zA-Z0-9]{2,5})$/);
      if (match) {
        const ext = match[1].toLowerCase();
        return ext === 'jpeg' ? 'jpg' : ext;
      }
    } catch {
      // Ignore invalid URL parsing
    }
    return 'png';
  };

  const triggerDownload = (href: string, filename: string, openFallback = false) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    if (openFallback) {
      link.target = '_blank';
    }
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDownloadImage = async (post: CommunityPost) => {
    const imageUrl = post.imageUrl;
    if (!imageUrl || downloadingPostId === post.id) return;

    const authorSlug =
      (post.author || 'community')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24) || 'community';
    const shortId = (post.id || 'photo').slice(0, 8).replace(/[^a-zA-Z0-9]/g, '') || 'photo';

    setDownloadingPostId(post.id);
    try {
      if (imageUrl.startsWith('data:')) {
        const ext = getImageExtension(imageUrl);
        triggerDownload(imageUrl, `univexa-${authorSlug}-${shortId}.${ext}`);
        notify('Photo downloaded.');
        return;
      }

      const response = await fetch(imageUrl, { mode: 'cors' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const ext = getImageExtension(imageUrl, blob.type);
      const objectUrl = URL.createObjectURL(blob);
      triggerDownload(objectUrl, `univexa-${authorSlug}-${shortId}.${ext}`);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      notify('Photo downloaded.');
    } catch {
      const ext = getImageExtension(imageUrl);
      triggerDownload(imageUrl, `univexa-${authorSlug}-${shortId}.${ext}`, true);
      notify('Opening photo for download...');
    } finally {
      setDownloadingPostId(null);
    }
  };

  return (
    <div className={explorerMode ? 'mx-auto max-w-6xl px-4 sm:px-6 py-8' : ''}>
      {explorerMode && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <button
              type="button"
              onClick={() => (canGoBack ? goBack() : navigateTo('home'))}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {canGoBack ? 'Back' : 'Back to Home'}
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              Intercollege Community
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Share problems in General Discussion or collaborate inside dedicated campus communities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('login-select')}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            Sign In for Full Portal
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Discussion / Community Feed */}
        <div className="lg:col-span-8 space-y-5">
          {/* Top Switcher & Header */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCommunityId(null)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    !selectedCommunity
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  General Discussion
                </button>
                {selectedCommunity && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
                    <Users className="h-3.5 w-3.5" />
                    {selectedCommunity.name}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end">
                <div ref={searchBoxRef} className="relative flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Search problems, #tags, email, or communities..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear community search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {searchFocused && searchQuery.trim().length > 0 && (
                    <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200 bg-white p-2 shadow-lg z-30 max-h-72 overflow-y-auto">
                      {filteredCommunities.length === 0 && visiblePosts.length === 0 ? (
                        <p className="px-3 py-3 text-center text-xs text-slate-500">
                          No matching posts or communities found.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {filteredCommunities.slice(0, 4).map((group) => (
                            <button
                              key={`sr-grp-${group.id}`}
                              type="button"
                              onClick={() => {
                                setSelectedCommunityId(group.id);
                                setSearchFocused(false);
                              }}
                              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-900">
                                  {group.name}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {group.category} · {group.membersCount} members
                                </p>
                              </div>
                              <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                Community
                              </span>
                            </button>
                          ))}
                          {visiblePosts.slice(0, 5).map((post) => (
                            <button
                              key={`sr-post-${post.id}`}
                              type="button"
                              onClick={() => {
                                if (post.communityId) {
                                  setSelectedCommunityId(post.communityId);
                                } else {
                                  setSelectedCommunityId(null);
                                }
                                setExpandedComments((prev) => ({ ...prev, [post.id]: true }));
                                setSearchFocused(false);
                              }}
                              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-900">
                                  {post.content}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {post.author} ({post.authorEmail})
                                </p>
                              </div>
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                {post.communityName || 'Post'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireAuthAction('create a post')) return;
                    setComposerOpen((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Post
                </button>
              </div>
            </div>

            {!selectedCommunity && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
                {(['All', 'General Discussion', 'Projects', 'Colleges'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      filter === tab
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected Community Banner */}
          {selectedCommunity && (
            <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50/70 via-white to-slate-50 p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCommunityId(null)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to General Discussion
                  </button>
                  <h2 className="font-display text-lg font-bold text-slate-950">
                    {selectedCommunity.name}
                  </h2>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {selectedCommunity.category} · {selectedCommunity.membersCount} members
                    {selectedCommunity.ownerEmail
                      ? ` · Created by ${selectedCommunity.ownerEmail}`
                      : ''}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {selectedCommunity.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isMemberOf(selectedCommunity) ? (
                    <button
                      type="button"
                      onClick={() => toggleJoinCommunity(selectedCommunity.id, currentUserKey)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Leave Community
                    </button>
                  ) : getMyPendingRequest(selectedCommunity) ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 whitespace-nowrap">
                      <Clock className="h-3.5 w-3.5" />
                      Request Pending
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAskToJoin(selectedCommunity)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Ask to Join
                    </button>
                  )}

                  {isCreatorOf(selectedCommunity) && (
                    <button
                      type="button"
                      onClick={() => {
                        const deleted = deleteCommunityGroup(
                          selectedCommunity.id,
                          currentUserKey,
                          loggedInEmail
                        );
                        if (deleted) {
                          setSelectedCommunityId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Community
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Create Post Composer */}
          {composerOpen && (
            <form
              onSubmit={handlePublishPost}
              className="rounded-xl border border-blue-200 bg-white p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-950">
                    {selectedCommunity
                      ? `Share Post in ${selectedCommunity.name}`
                      : 'Create Post in General Discussion'}
                  </h3>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <Mail className="h-3.5 w-3.5 text-blue-600" />
                    Logged in Email:{' '}
                    <span className="font-semibold text-slate-900">
                      {loggedInEmail || 'Not set (update in profile or login)'}
                    </span>
                  </p>
                </div>

                {!selectedCommunity && (
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as CommunityPost['category'])}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="General Discussion">General Discussion</option>
                    <option value="Projects">Projects</option>
                    <option value="Colleges">Colleges</option>
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Problem To Be Shared
                </label>
                <textarea
                  rows={3}
                  value={problemText}
                  onChange={(e) => setProblemText(e.target.value)}
                  placeholder="Describe the problem, academic question, or collaboration challenge you want to share..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  # Tags
                </label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={newTags}
                    onChange={(e) => setNewTags(e.target.value)}
                    placeholder="#react, #dsa, #placements"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Attach Single Image (Optional)
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                    <ImageIcon className="h-4 w-4 text-blue-600" />
                    <span>Choose Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 3 * 1024 * 1024) {
                          notify('Image size should be under 3MB.');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          setPostImage(ev.target?.result as string);
                          setPostImageName(file.name);
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {postImageName ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs text-slate-600 truncate">{postImageName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPostImage('');
                          setPostImageName('');
                        }}
                        className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Remove image"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">No image chosen</span>
                  )}
                </div>
                {postImage && (
                  <div className="mt-2.5 relative w-full h-36 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                    <img src={postImage} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share Post
                </button>
              </div>
            </form>
          )}

          {/* Posts Feed */}
          {visiblePosts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">
                {searchQuery.trim()
                  ? `No posts match "${searchQuery.trim()}"`
                  : selectedCommunity
                  ? `No posts in ${selectedCommunity.name} yet`
                  : 'No posts in General Discussion yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {searchQuery.trim()
                  ? 'Try another keyword, #tag, or email, or clear your search filter.'
                  : selectedCommunity
                  ? 'Be the first member to share a problem and collaborate with peers in this community.'
                  : 'Share the first problem or question to start an intercollege discussion.'}
              </p>
              {searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilter('All');
                  }}
                  className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear Search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Post
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {visiblePosts.map((post) => {
                const isExpanded = Boolean(expandedComments[post.id]);
                const postComments = post.comments ?? [];
                const postTags = post.tags ?? [];
                const postInitials =
                  (post.author ?? '')
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || 'U';
                return (
                  <article
                    key={post.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
                  >
                    {/* Author Header including Creator Email */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 font-display text-xs font-bold text-white">
                          {postInitials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <h3 className="text-sm font-semibold text-slate-950">{post.author}</h3>
                            <span className="inline-flex items-center gap-1 text-xs text-blue-700 font-medium">
                              <Mail className="h-3 w-3 shrink-0" />
                              {post.authorEmail || 'Email not provided'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            {post.college} <span aria-hidden="true">·</span>{' '}
                            {post.communityName || post.category} <span aria-hidden="true">·</span>{' '}
                            {post.createdAt}
                          </p>
                        </div>
                      </div>
                      <ReportContentMenu
                        targetType="Post"
                        targetId={post.id}
                        title={`${post.communityName || post.category}: ${post.content.trim().slice(0, 80)}${
                          post.content.trim().length > 80 ? '...' : ''
                        }`}
                        targetAuthor={post.author}
                        excerpt={post.content.trim().slice(0, 240)}
                        onRequireAuth={() => requireAuthAction('report a post')}
                      />
                    </div>

                    {/* Shared Problem Content */}
                    <p className="mt-3.5 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                      {post.content}
                    </p>

                    {/* Attached Image */}
                    {post.imageUrl && (
                      <div className="relative mt-3.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 max-h-96 group">
                        <button
                          type="button"
                          onClick={() => setPreviewPost(post)}
                          className="block w-full cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-inset"
                          aria-label="View full size photo"
                        >
                          <img
                            src={post.imageUrl}
                            alt="Post attachment"
                            className="w-full h-auto max-h-96 object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDownloadImage(post);
                          }}
                          disabled={downloadingPostId === post.id}
                          title="Download photo"
                          aria-label="Download photo"
                          className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm shadow-sm transition-colors hover:bg-slate-900 disabled:opacity-60"
                        >
                          {downloadingPostId === post.id ? (
                            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>Download</span>
                        </button>
                      </div>
                    )}

                    {/* Tags */}
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-blue-700">
                      {postTags.map((tag, idx) => (
                        <span key={`${tag}-${idx}`}>#{tag.replace(/^#+/, '')}</span>
                      ))}
                    </div>

                    {/* Member Interaction Bar: Like, Reply to Problem, Share */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-5">
                        <button
                          type="button"
                          onClick={() => handleLike(post.id)}
                          className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                            post.likedByMe
                              ? 'text-rose-600'
                              : 'text-slate-600 hover:text-slate-950'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${post.likedByMe ? 'fill-rose-600' : ''}`} />
                          <span className="tabular-nums">Like ({post.likes})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedComments((prev) => ({
                              ...prev,
                              [post.id]: !prev[post.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950"
                        >
                          <MessageSquare className="h-4 w-4" />
                          <span className="tabular-nums">
                            Reply ({postComments.length})
                          </span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleShare(post.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span className="tabular-nums">
                          Share{post.shares ? ` (${post.shares})` : ''}
                        </span>
                      </button>
                    </div>

                    {/* Replies to Problem */}
                    {isExpanded && (
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                        {postComments.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No replies yet. Be the first to help solve this problem.
                          </p>
                        ) : (
                          postComments.map((c) => (
                            <div key={c.id} className="rounded-lg bg-slate-50 px-3.5 py-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-slate-900">
                                  {c.author}
                                  {c.authorEmail ? (
                                    <span className="font-normal text-blue-700">
                                      {' '}
                                      ({c.authorEmail})
                                    </span>
                                  ) : null}{' '}
                                  · <span className="font-normal text-slate-500">{c.college}</span>
                                </span>
                                <span className="text-slate-400">{c.createdAt}</span>
                              </div>
                              <p className="mt-1 text-xs text-slate-700 leading-relaxed">{c.text}</p>
                            </div>
                          ))
                        )}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={commentDrafts[post.id] || ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddComment(post.id);
                              }
                            }}
                            placeholder="Write a reply to this problem..."
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddComment(post.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Reply
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Communities Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-slate-400" />
                <h2 className="font-display text-base font-bold text-slate-950">Communities</h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!requireAuthAction('create a community')) return;
                    setCommunityModalMode((m) => (m === 'create' ? null : 'create'));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCommunityId(null);
                    setSearchFocused(true);
                    searchInputRef.current?.focus();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Search className="h-3.5 w-3.5" />
                  Find
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Click any community to view all its posts, request to join, or create your own circle.
            </p>

            {communityModalMode && (
              <form
                onSubmit={handleCreateOrAddCommunity}
                className="mt-4 rounded-lg border border-blue-200 bg-slate-50 p-3.5 space-y-2.5"
              >
                <p className="text-xs font-bold text-slate-900">Create Your Community</p>
                <input
                  type="text"
                  required
                  value={groupForm.name}
                  onChange={(e) => setGroupForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Community name"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={groupForm.category}
                  onChange={(e) => setGroupForm((p) => ({ ...p, category: e.target.value }))}
                  placeholder="Category (e.g. Technical, Placements)"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={groupForm.description}
                  onChange={(e) => setGroupForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Short description..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCommunityModalMode(null)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Create
                  </button>
                </div>
              </form>
            )}

            <div className="mt-4 divide-y divide-slate-100">
              {effectiveCommunities.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-xs font-medium text-slate-700">No communities added yet.</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Create your own community or browse circles created by peers.
                  </p>
                </div>
              ) : filteredCommunities.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-xs font-medium text-slate-700">
                    No communities match &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                </div>
              ) : (
                filteredCommunities.map((group) => {
                  const isSelected = selectedCommunityId === group.id;
                  const isCreator = isCreatorOf(group);
                  const isMember = isMemberOf(group);
                  const myPending = getMyPendingRequest(group);
                  const requests = group.joinRequests ?? [];
                  const pendingRequests = requests.filter((r) => r.status === 'Pending');
                  const showRequestsDrawer =
                    isCreator && (expandedRequests[group.id] ?? pendingRequests.length > 0);
                  const postCount = effectivePosts.filter((p) => p.communityId === group.id).length;

                  return (
                    <div
                      key={group.id}
                      className={`py-3.5 first:pt-2 last:pb-2 px-2.5 rounded-lg transition-colors ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedCommunityId(group.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-semibold text-slate-900 truncate hover:text-blue-700">
                              {group.name}
                            </h3>
                            {isCreator && (
                              <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                Creator
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {group.category} · {group.membersCount} members · {postCount} posts
                          </p>
                          {group.ownerEmail && (
                            <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                              By {group.ownerEmail}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-slate-600 leading-relaxed line-clamp-2">
                            {group.description}
                          </p>
                        </button>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          {isMember ? (
                            <button
                              type="button"
                              onClick={() => toggleJoinCommunity(group.id, currentUserKey)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors whitespace-nowrap"
                            >
                              Leave
                            </button>
                          ) : myPending ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                              <Clock className="h-3 w-3" />
                              Pending
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAskToJoin(group)}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                            >
                              Ask to Join
                            </button>
                          )}

                          {isCreator && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRequests((prev) => ({
                                    ...prev,
                                    [group.id]: !(prev[group.id] ?? pendingRequests.length > 0),
                                  }))
                                }
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                                  pendingRequests.length > 0
                                    ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                                    : 'text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                <Inbox className="h-3 w-3" />
                                Requests ({pendingRequests.length})
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const deleted = deleteCommunityGroup(
                                    group.id,
                                    currentUserKey,
                                    loggedInEmail
                                  );
                                  if (deleted && isSelected) {
                                    setSelectedCommunityId(null);
                                  }
                                }}
                                aria-label={`Delete ${group.name}`}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Creator-Only Student Join Requests Management */}
                      {showRequestsDrawer && (
                        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/90 p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-[11px] font-bold text-slate-900">
                              Student Join Requests ({pendingRequests.length} Pending)
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedRequests((prev) => ({ ...prev, [group.id]: false }))
                              }
                              className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                            >
                              Hide
                            </button>
                          </div>

                          {requests.length === 0 ? (
                            <p className="py-2 text-center text-[11px] text-slate-500">
                              No join requests yet.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {requests.map((req) => (
                                <div
                                  key={req.id}
                                  className="rounded-md border border-slate-200 bg-white p-2.5 space-y-1.5"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-slate-950 truncate">
                                        {req.applicantName}
                                      </p>
                                      <p className="text-[11px] text-slate-500 truncate">
                                        {req.applicantCollege}
                                      </p>
                                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 truncate">
                                        <Mail className="h-3 w-3 shrink-0" />
                                        {req.applicantEmail || 'Email not provided'}
                                      </p>
                                    </div>
                                    <span
                                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                        req.status === 'Accepted'
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : req.status === 'Rejected'
                                          ? 'bg-rose-50 text-rose-700'
                                          : 'bg-amber-50 text-amber-800'
                                      }`}
                                    >
                                      {req.status}
                                    </span>
                                  </div>

                                  {req.status === 'Pending' && (
                                    <div className="flex items-center justify-end gap-1.5 pt-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          reviewCommunityJoinRequest(
                                            group.id,
                                            req.id,
                                            'Rejected',
                                            currentUserKey,
                                            loggedInEmail
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                                      >
                                        <XCircle className="h-3 w-3" />
                                        Reject
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          reviewCommunityJoinRequest(
                                            group.id,
                                            req.id,
                                            'Accepted',
                                            currentUserKey,
                                            loggedInEmail
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                      >
                                        <Check className="h-3 w-3" />
                                        Accept
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      </div>

      {previewPost?.imageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Community photo preview"
          onClick={() => setPreviewPost(null)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-slate-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{previewPost.author}</p>
                <p className="truncate text-xs text-slate-300">
                  {previewPost.college} · {previewPost.createdAt}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownloadImage(previewPost)}
                  disabled={downloadingPostId === previewPost.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  {downloadingPostId === previewPost.id ? (
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download Photo
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewPost(null)}
                  aria-label="Close photo preview"
                  className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto p-4">
              <img
                src={previewPost.imageUrl}
                alt={`Shared by ${previewPost.author}`}
                className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
