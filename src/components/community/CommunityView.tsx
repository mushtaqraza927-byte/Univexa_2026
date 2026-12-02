import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  MessageSquare,
  Plus,
  Search,
  Send,
  Share2,
  Users,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { CommunityPost } from '../../types/univexa';

interface CommunityViewProps {
  explorerMode?: boolean;
}

export const CommunityView: React.FC<CommunityViewProps> = ({ explorerMode = false }) => {
  const {
    communityPosts,
    communities,
    studentProfile,
    staffProfile,
    collegeProfile,
    activeRole,
    createCommunityPost,
    createCommunityGroup,
    toggleLikePost,
    addCommentToPost,
    toggleJoinCommunity,
    navigateTo,
    notify,
  } = useAppState();

  const [filter, setFilter] = useState<'All' | CommunityPost['category']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<CommunityPost['category']>('Discussions');
  const [newTags, setNewTags] = useState('');
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const [groupFormOpen, setGroupFormOpen] = useState(false);
  const [groupForm, setGroupForm] = useState({
    name: '',
    category: 'Technical',
    description: '',
  });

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

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return communityPosts.filter((p) => {
      const matchesCat = filter === 'All' || p.category === filter;
      const matchesSearch =
        !q ||
        p.content.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.college.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [communityPosts, filter, searchQuery]);

  const handlePublishPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    const parsedTags = newTags
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);
    createCommunityPost({
      author: authorName,
      college: authorCollege,
      category: newCategory,
      content: newContent.trim(),
      tags: parsedTags.length > 0 ? parsedTags : ['Intercollege'],
    });
    setNewContent('');
    setNewTags('');
    setComposerOpen(false);
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupForm.name.trim()) return;
    createCommunityGroup({
      name: groupForm.name.trim(),
      category: groupForm.category.trim() || 'General',
      description: groupForm.description.trim() || 'Intercollege discussion and peer collaboration circle.',
    });
    setGroupForm({ name: '', category: 'Technical', description: '' });
    setGroupFormOpen(false);
  };

  const handleAddComment = (postId: string) => {
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    addCommentToPost(postId, authorName, authorCollege, text);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));
  };

  return (
    <div className={explorerMode ? 'mx-auto max-w-6xl px-4 sm:px-6 py-8' : ''}>
      {explorerMode && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              Intercollege Community
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Connect with students across colleges, find project teammates, and share academic notes.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo('login-select')}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In for Full Portal
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Feed */}
        <div className="lg:col-span-8 space-y-5">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['All', 'Colleges', 'Projects', 'Discussions'] as const).map((tab) => (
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

            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 sm:w-52">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search posts or colleges..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Post
              </button>
            </div>
          </div>

          {/* Post Composer */}
          {composerOpen && (
            <form
              onSubmit={handlePublishPost}
              className="rounded-xl border border-blue-200 bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Share with Intercollege Network
                </h3>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as CommunityPost['category'])}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                >
                  <option value="Discussions">Discussions</option>
                  <option value="Projects">Projects</option>
                  <option value="Colleges">Colleges</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Looking for hackathon teammates, sharing study notes, or asking a placement question..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                required
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="Tags separated by commas (e.g. React, Hackathon)"
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Publish Post
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Posts List */}
          {communityPosts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No community posts yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Start the first intercollege discussion, project call, or question thread.
              </p>
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Create First Post
              </button>
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No community posts match your filter</p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing the search query or start a new discussion thread.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('All');
                  setSearchQuery('');
                }}
                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPosts.map((post) => {
                const isExpanded = Boolean(expandedComments[post.id]);
                const postInitials =
                  post.author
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
                    {/* Author Header with unboxed metadata */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 font-display text-xs font-bold text-white">
                          {postInitials}
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-950">{post.author}</h3>
                          <p className="text-xs text-slate-500">
                            {post.college} <span aria-hidden="true">·</span> {post.category}{' '}
                            <span aria-hidden="true">·</span> {post.createdAt}
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="mt-3.5 text-sm leading-relaxed text-slate-700">{post.content}</p>

                    {/* Clean unboxed hashtag metadata */}
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-blue-700">
                      {post.tags.map((tag) => (
                        <span key={tag}>#{tag}</span>
                      ))}
                    </div>

                    {/* Action Bar */}
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-5">
                        <button
                          type="button"
                          onClick={() => toggleLikePost(post.id)}
                          className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                            post.likedByMe
                              ? 'text-rose-600'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${post.likedByMe ? 'fill-rose-600' : ''}`} />
                          <span className="tabular-nums">{post.likes}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedComments((prev) => ({
                              ...prev,
                              [post.id]: !prev[post.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
                        >
                          <MessageSquare className="h-4 w-4" />
                          <span className="tabular-nums">{post.comments.length} Replies</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => notify('Post link copied to clipboard.')}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        Share
                      </button>
                    </div>

                    {/* Comment Drawer */}
                    {isExpanded && (
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                        {post.comments.map((c) => (
                          <div key={c.id} className="rounded-lg bg-slate-50 px-3.5 py-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-900">
                                {c.author} · <span className="font-normal text-slate-500">{c.college}</span>
                              </span>
                              <span className="text-slate-400">{c.createdAt}</span>
                            </div>
                            <p className="mt-1 text-xs text-slate-700 leading-relaxed">{c.text}</p>
                          </div>
                        ))}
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
                            placeholder="Write a helpful reply..."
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
                <h2 className="font-display text-base font-bold text-slate-950">
                  Communities
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGroupFormOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                New
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Cross-campus circles for technical prep, projects, and placements.
            </p>

            {groupFormOpen && (
              <form
                onSubmit={handleCreateGroup}
                className="mt-4 rounded-lg border border-blue-200 bg-slate-50 p-3.5 space-y-2.5"
              >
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
                  placeholder="Category (e.g. Technical, Design)"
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
                    onClick={() => setGroupFormOpen(false)}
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
              {communities.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-xs font-medium text-slate-700">No communities created yet.</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Create a campus circle to gather peers around shared subjects or projects.
                  </p>
                </div>
              ) : (
                communities.map((group) => (
                  <div key={group.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">{group.name}</h3>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {group.category} · {group.membersCount.toLocaleString()} members
                        </p>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {group.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleJoinCommunity(group.id)}
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          group.joined
                            ? 'border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        {group.joined ? 'Joined' : 'Join'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
