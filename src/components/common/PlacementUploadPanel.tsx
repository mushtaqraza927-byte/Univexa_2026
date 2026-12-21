import React, { useState } from 'react';
import { Briefcase, Building2, CheckCircle2, Globe } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { OpportunityScope, PlacementOpportunity } from '../../types/univexa';

interface PlacementUploadPanelProps {
  searchQuery?: string;
}

export const PlacementUploadPanel: React.FC<PlacementUploadPanelProps> = ({ searchQuery = '' }) => {
  const { placements, addPlacementOpportunity } = useAppState();
  const [form, setForm] = useState({
    company: '',
    role: '',
    type: 'Internship' as PlacementOpportunity['type'],
    scope: 'Inter-College' as OpportunityScope,
    location: '',
    stipendOrCtc: '',
    deadline: '',
    minCgpa: '0.0',
    requiredSkills: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company.trim() || !form.role.trim()) return;
    const skills = form.requiredSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    addPlacementOpportunity({
      company: form.company.trim(),
      role: form.role.trim(),
      type: form.type,
      scope: form.scope,
      location: form.location.trim() || 'Remote / Hybrid',
      stipendOrCtc: form.stipendOrCtc.trim() || 'Competitive',
      deadline: form.deadline.trim() || 'Open',
      minCgpa: form.minCgpa.trim() || '0.0',
      requiredSkills: skills,
      verified: true,
    });

    setForm({
      company: '',
      role: '',
      type: 'Internship',
      scope: 'Inter-College',
      location: '',
      stipendOrCtc: '',
      deadline: '',
      minCgpa: '0.0',
      requiredSkills: '',
    });
  };

  const filteredPlacements = placements.filter((pl) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      pl.company.toLowerCase().includes(q) ||
      pl.role.toLowerCase().includes(q) ||
      pl.type.toLowerCase().includes(q) ||
      (pl.scope || 'Inter-College').toLowerCase().includes(q) ||
      pl.location.toLowerCase().includes(q)
    );
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-blue-600" />
          <h2 className="font-display text-lg font-bold text-slate-950">
            Upload Placement or Internship Drive
          </h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
          <input
            type="text"
            required
            value={form.company}
            onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
            placeholder="e.g. Infosys, TCS, or Startup Name"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Job / Role Title</label>
          <input
            type="text"
            required
            value={form.role}
            onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
            placeholder="e.g. Software Engineer Intern"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
            <select
              value={form.type}
              onChange={(e) =>
                setForm((p) => ({ ...p, type: e.target.value as PlacementOpportunity['type'] }))
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              <option value="Internship">Internship</option>
              <option value="Full-Time Placement">Full-Time Placement</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Eligibility Scope
            </label>
            <select
              value={form.scope}
              onChange={(e) =>
                setForm((p) => ({ ...p, scope: e.target.value as OpportunityScope }))
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              <option value="Inter-College">Inter-College</option>
              <option value="Intra-College">Intra-College</option>
            </select>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 -mt-2">
          {form.scope === 'Intra-College'
            ? 'Visible only to students and faculty from your college.'
            : 'Open to students across all colleges on Univexa.'}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="e.g. Bengaluru / Hybrid"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Stipend / CTC</label>
            <input
              type="text"
              value={form.stipendOrCtc}
              onChange={(e) => setForm((p) => ({ ...p, stipendOrCtc: e.target.value }))}
              placeholder="e.g. ₹25,000/mo or 8 LPA"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deadline</label>
            <input
              type="text"
              value={form.deadline}
              onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
              placeholder="e.g. 30 Jan 2027"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Min CGPA</label>
            <input
              type="text"
              value={form.minCgpa}
              onChange={(e) => setForm((p) => ({ ...p, minCgpa: e.target.value }))}
              placeholder="e.g. 7.0"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Required Skills (comma-separated)
          </label>
          <input
            type="text"
            value={form.requiredSkills}
            onChange={(e) => setForm((p) => ({ ...p, requiredSkills: e.target.value }))}
            placeholder="e.g. React, SQL, TypeScript"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Publish Placement Drive
        </button>
      </form>

      <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-bold text-slate-950 border-b border-slate-100 pb-3">
          Published Internships &amp; Placements ({filteredPlacements.length})
        </h2>
        <div className="mt-3 divide-y divide-slate-100">
          {filteredPlacements.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No placement drives or internships published yet.
            </p>
          ) : (
            filteredPlacements.map((pl) => {
              const scope = pl.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College';
              return (
                <div key={pl.id} className="py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-950">{pl.role}</h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                          scope === 'Intra-College'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-blue-200 bg-blue-50 text-blue-700'
                        }`}
                      >
                        {scope === 'Intra-College' ? (
                          <Building2 className="h-3 w-3" />
                        ) : (
                          <Globe className="h-3 w-3" />
                        )}
                        {scope}
                      </span>
                    </div>
                    {pl.verified && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {pl.company} · {pl.type} · {pl.location}
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    Compensation: <span className="font-semibold">{pl.stipendOrCtc}</span> · Min CGPA:{' '}
                    {pl.minCgpa} · Deadline: {pl.deadline}
                  </p>
                  {pl.requiredSkills.length > 0 && (
                    <p className="text-xs text-slate-500">
                      Skills: {pl.requiredSkills.join(' · ')}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
