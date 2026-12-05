import React, { useMemo, useState } from 'react';
import { Building2, Megaphone, Search } from 'lucide-react';
import { normalizeCollegeName, useAppState } from '../../context/AppStateContext';
import { CollegeAnnouncement } from '../../types/univexa';

interface CollegeAnnouncementsSectionProps {
  role: 'Student' | 'Staff';
  userCollege: string;
  searchQuery?: string;
  onConfigureCollege?: () => void;
}

const CATEGORIES: Array<'All' | CollegeAnnouncement['category']> = [
  'All',
  'General',
  'Placements',
  'Workshops',
  'Academics',
];

export const CollegeAnnouncementsSection: React.FC<CollegeAnnouncementsSectionProps> = ({
  role,
  userCollege,
  searchQuery = '',
  onConfigureCollege,
}) => {
  const { announcements } = useAppState();
  const [selectedCategory, setSelectedCategory] = useState<'All' | CollegeAnnouncement['category']>(
    'All'
  );
  const [localSearch, setLocalSearch] = useState('');

  const cleanCollege = userCollege.trim();
  const normalizedUserCollege = normalizeCollegeName(cleanCollege);

  // Only show announcements created by a College whose College Name matches this user's College Name
  const collegeMatchedAnnouncements = useMemo(() => {
    if (!normalizedUserCollege) return [];
    return announcements.filter((an) => {
      const annCollege = (an.college || an.author.replace(/\s+Office$/i, '')).trim();
      return normalizeCollegeName(annCollege) === normalizedUserCollege;
    });
  }, [announcements, normalizedUserCollege]);

  const filteredAnnouncements = useMemo(() => {
    const q = (localSearch || searchQuery).trim().toLowerCase();
    return collegeMatchedAnnouncements.filter((an) => {
      const matchCat = selectedCategory === 'All' || an.category === selectedCategory;
      const matchQuery =
        !q ||
        an.title.toLowerCase().includes(q) ||
        an.summary.toLowerCase().includes(q) ||
        an.category.toLowerCase().includes(q) ||
        an.author.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [collegeMatchedAnnouncements, selectedCategory, localSearch, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Header + College Match Badge + Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-950">
              College Announcements
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Official announcements published by your college are accessible only to students and
              staff from the same college.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-blue-600" />
            <div className="text-xs">
              <span className="text-slate-500">{role} College: </span>
              <span className="font-semibold text-slate-900">
                {cleanCollege || 'Not Set'}
              </span>
            </div>
          </div>
        </div>

        {normalizedUserCollege && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {CATEGORIES.map((cat) => {
                const count =
                  cat === 'All'
                    ? collegeMatchedAnnouncements.length
                    : collegeMatchedAnnouncements.filter((an) => an.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                      selectedCategory === cat
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search announcements..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Content States */}
      {!normalizedUserCollege ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center max-w-xl mx-auto">
          <Building2 className="mx-auto h-9 w-9 text-slate-300" />
          <h2 className="mt-3 font-display text-base font-bold text-slate-950">
            College Name Required
          </h2>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            Announcements are shared strictly with students and staff from the same college.{' '}
            {role === 'Student'
              ? 'Add your College Name in Profile & Goals to view announcements from your institution.'
              : 'Sign in or register as Staff with your College Name to view announcements from your institution.'}
          </p>
          {onConfigureCollege && (
            <button
              type="button"
              onClick={onConfigureCollege}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Set College in Profile &amp; Goals →
            </button>
          )}
        </div>
      ) : collegeMatchedAnnouncements.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Megaphone className="mx-auto h-9 w-9 text-slate-300" />
          <h2 className="mt-3 font-display text-base font-bold text-slate-950">
            No Announcements for {cleanCollege} Yet
          </h2>
          <p className="mt-1.5 text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Official notices published by {cleanCollege} will appear here automatically.
          </p>
        </div>
      ) : filteredAnnouncements.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Megaphone className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-900">
            No announcements match this filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setLocalSearch('');
            }}
            className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAnnouncements.map((an) => (
            <article
              key={an.id}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                    {an.category}
                  </span>
                  <span className="text-slate-500">{an.date}</span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-medium text-slate-700">{an.author}</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  <Building2 className="h-3 w-3 text-blue-600" />
                  {an.college || cleanCollege}
                </span>
              </div>
              <h2 className="font-display text-base font-bold text-slate-950">{an.title}</h2>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                {an.summary}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
