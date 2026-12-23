import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  Globe,
  GraduationCap,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { apiFetch } from '../../lib/apiClient';
import { isSupabaseConfigured, supabase } from '../../supabaseClient.js';
import { UserRole } from '../../types/univexa';
import { DynamicEcosystemLogo, UnivexaLogo } from '../common/BrandMark';

export const HomePage: React.FC = () => {
  const { activeRole, logout, navigateTo, notify, platformSettings, reportSuspiciousOpportunity } =
    useAppState();
  const [contactOpen, setContactOpen] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState('');
  const [authPromptFeature, setAuthPromptFeature] = useState<'community' | 'career' | null>(null);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    college: '',
    message: '',
  });
  const [contactDoc, setContactDoc] = useState<File | null>(null);
  const [reportForm, setReportForm] = useState({
    title: '',
    source: '',
    externalUrl: '',
    riskLevel: 'High' as 'High' | 'Medium',
    reportedBy: '',
    flagReason: '',
  });

  const handleFeatureAccess = (feature: 'community' | 'career') => {
    if (activeRole) {
      navigateTo(feature === 'community' ? 'explorer-community' : 'explorer-career');
      return;
    }
    setAuthPromptFeature(feature);
  };

  const openContactModal = () => {
    setContactSent(false);
    setContactError('');
    setContactDoc(null);
    setContactOpen(true);
  };

  const handleContactFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setContactError('');
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setContactDoc(null);
      return;
    }
    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];
    const allowedExt = /\.(pdf|jpe?g|png)$/i;
    if (!allowedMimes.includes(file.type.toLowerCase()) || !allowedExt.test(file.name)) {
      setContactError('Please attach a PDF, JPG, or PNG verification document.');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setContactError('Verification document must be 10 MB or smaller.');
      e.target.value = '';
      return;
    }
    setContactDoc(file);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (!contactForm.name.trim() || !contactForm.email.includes('@') || !contactForm.message.trim()) {
      setContactError('Please complete your name, valid email address, and message.');
      return;
    }
    setContactSubmitting(true);
    try {
      let documentPayload: {
        documentPath?: string;
        documentName?: string;
        documentSize?: number;
        documentMimeType?: string;
      } = {};

      if (contactDoc) {
        if (!isSupabaseConfigured) {
          throw new Error('Document storage is not configured in this environment.');
        }
        const signed = await apiFetch<{
          bucket: string;
          path: string;
          token: string;
          signedUrl: string;
        }>('/api/public/contact/upload-url', {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({
            fileName: contactDoc.name,
            mimeType: contactDoc.type || 'application/pdf',
            fileSize: contactDoc.size,
          }),
        });

        const { error: uploadErr } = await supabase.storage
          .from(signed.bucket || 'college-verification-documents')
          .uploadToSignedUrl(signed.path, signed.token, contactDoc, {
            contentType: contactDoc.type || undefined,
          });

        if (uploadErr) {
          throw new Error(uploadErr.message || 'Failed to upload verification document.');
        }

        documentPayload = {
          documentPath: signed.path,
          documentName: contactDoc.name,
          documentSize: contactDoc.size,
          documentMimeType: contactDoc.type || 'application/pdf',
        };
      }

      await apiFetch('/api/public/contact', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          ...contactForm,
          ...documentPayload,
        }),
      });
      setContactSent(true);
      setContactDoc(null);
      notify(
        documentPayload.documentPath
          ? 'Inquiry and verification document sent to Admin.'
          : 'Message sent to the Univexa team.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send message right now.';
      setContactError(msg);
      notify(msg);
    } finally {
      setContactSubmitting(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError('');
    if (!reportForm.title.trim() || !reportForm.flagReason.trim()) {
      return;
    }
    setReportSubmitting(true);
    try {
      const ok = await reportSuspiciousOpportunity({
        title: reportForm.title,
        source: reportForm.source,
        externalUrl: reportForm.externalUrl,
        riskLevel: reportForm.riskLevel,
        reportedBy: reportForm.reportedBy,
        flagReason: reportForm.flagReason,
      });
      if (ok) {
        setReportSent(true);
      } else {
        setReportError('Unable to submit report right now. Please check your details and try again.');
      }
    } finally {
      setReportSubmitting(false);
    }
  };

  const rolePortals: {
    role: UserRole;
    title: string;
    subtitle: string;
    highlights: string[];
    Icon: React.FC<{ className?: string }>;
  }[] = [
    {
      role: 'student',
      title: 'Student Portal',
      subtitle: 'Learn, collaborate & prepare',
      highlights: [
        'Profile, skills & career goals',
        'Study materials & communities',
        'Projects, hackathons & CareerPilot',
      ],
      Icon: GraduationCap,
    },
    {
      role: 'college',
      title: 'College Portal',
      subtitle: 'Campus governance & outreach',
      highlights: [
        'College info & authorized staff',
        'Events, announcements & resources',
        'Hackathons & engagement analytics',
      ],
      Icon: Building2,
    },
    {
      role: 'staff',
      title: 'Staff Login',
      subtitle: 'Faculty mentorship & classes',
      highlights: [
        'Class-wise student rosters',
        'Upload study materials & events',
        'Track student progress & CareerPilot',
      ],
      Icon: UserCheck,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
      {platformSettings.maintenanceBanner.trim() && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900">
          {platformSettings.maintenanceBanner}
        </div>
      )}
      {/* Header — Top-left Univexa logo + tagline below, Top-right Login & Register (or Dashboard & Logout when signed in) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:gap-6 lg:gap-8 px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5">
          <div className="shrink-0 min-w-0">
            <UnivexaLogo showTagline onClick={() => navigateTo('home')} />
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => handleFeatureAccess('community')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Community
            </button>
            <button
              type="button"
              onClick={() => handleFeatureAccess('career')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Career Pilot
            </button>
            <a
              href="#role-portals"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Role Portals
            </a>
            <button
              type="button"
              onClick={openContactModal}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Contact Us
            </button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {activeRole ? (
              <>
                <button
                  type="button"
                  onClick={() => navigateTo('dashboard', { role: activeRole, tab: 'overview' })}
                  className="rounded-lg bg-blue-600 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  Open Dashboard
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-lg border border-slate-300 bg-white px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Logout
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => navigateTo('login-select')}
                className="rounded-lg bg-blue-600 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section: Dynamic Logo -> Univexa -> Proposed Solution -> Two Prominent Action Buttons */}
        <section className="relative overflow-hidden bg-gradient-to-b from-white via-slate-50 to-slate-100/70 pt-10 pb-16 sm:pt-14 sm:pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center text-center">
              {/* 2. Dynamic Logo */}
              <DynamicEcosystemLogo
                onSelectPillar={(pillarId) => {
                  if (pillarId === 'community') handleFeatureAccess('community');
                  if (pillarId === 'careers') handleFeatureAccess('career');
                }}
              />

              {/* 3. Hero Title & Proposed Solution */}
              <h1 className="mt-5 font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-950 text-balance">
                Univexa
              </h1>
              <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold tracking-tight text-blue-700">
                Proposed Solution
              </h2>
              <p className="mt-3 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed text-balance">
                One platform. Many colleges. Endless opportunities.
              </p>
              <p className="mt-2 max-w-2xl text-sm text-slate-500 leading-relaxed">
                Students across colleges lack a single platform to collaborate on projects, share
                study materials, discover events, and access internships. Univexa bridges this gap
                by uniting campuses in one academic and career ecosystem.
              </p>
            </div>

            {/* 4. Main Action Buttons — Two Prominent Feature Cards */}
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch max-w-5xl mx-auto">
              {/* Button 1: Intercollege Community */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-xs transition-all duration-200 hover:border-blue-300 hover:shadow-md">
                <div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Users className="h-6 w-6" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-950">
                      Intercollege Community
                    </h3>
                  </div>
                  <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-slate-600">
                    Connect with students from different colleges, build professional networks,
                    collaborate on projects, share knowledge, and participate in college
                    communities.
                  </p>
                </div>

                <div className="mt-7">
                  <button
                    type="button"
                    onClick={() => handleFeatureAccess('community')}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                  >
                    Explore Community
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Button 2: Career Pilot */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-xs transition-all duration-200 hover:border-violet-300 hover:shadow-md">
                <div>
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                      <Brain className="h-6 w-6" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-950">Career Pilot</h3>
                  </div>
                  <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-slate-600">
                    Get AI-powered career guidance, assess your skills, identify skill gaps,
                    receive personalized learning roadmaps, improve your resume, and prepare for
                    placements.
                  </p>
                </div>

                <div className="mt-7">
                  <button
                    type="button"
                    onClick={() => handleFeatureAccess('career')}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-violet-700 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-800 transition-colors whitespace-nowrap"
                  >
                    Start with Career Pilot
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Role-Wise Access Launchpad */}
        <section id="role-portals" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
                  Built for Every Campus Role
                </h2>
                  <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-600">
                  Dedicated portals for students, colleges, and faculty staff. Sign in or create an
                  account with your campus role.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('login-select')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Choose Login Type
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {rolePortals.map(({ role, title, subtitle, highlights, Icon }) => (
                <div
                  key={role}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-5 hover:border-slate-300 hover:bg-white transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-900">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-slate-950">{title}</h3>
                        <p className="text-xs text-slate-500">{subtitle}</p>
                      </div>
                    </div>

                    <ul className="mt-4 space-y-2 border-t border-slate-200/80 pt-4 text-xs text-slate-600">
                      {highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-blue-600" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 flex items-center gap-2">
                    {activeRole === role ? (
                      <button
                        type="button"
                        onClick={() => navigateTo('dashboard', { role, tab: 'overview' })}
                        className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                      >
                        Open {title}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigateTo('login', { role })}
                        className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        Login
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 5. Footer */}
      <footer className="bg-[#0B1E47] text-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Brand */}
            <div className="md:col-span-3 space-y-3">
              <UnivexaLogo showTagline darkSurface onClick={() => navigateTo('home')} />
              <p className="text-xs text-slate-300 leading-relaxed max-w-xs">
                Univexa — Connect. Collaborate. Create. A unified platform connecting students,
                faculty, and colleges across India.
              </p>
            </div>

            {/* Features */}
            <div className="md:col-span-3">
              <h3 className="font-display text-sm font-bold text-white">Features</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('login', { role: 'student' })}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-blue-300" />
                    Study Materials
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleFeatureAccess('community')}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors"
                  >
                    <Users className="h-3.5 w-3.5 text-blue-300" />
                    Community
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('login', { role: 'student' })}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors"
                  >
                    <Calendar className="h-3.5 w-3.5 text-blue-300" />
                    Events &amp; Hackathons
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleFeatureAccess('career')}
                    className="inline-flex items-center gap-2 hover:text-white transition-colors"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-blue-300" />
                    Placements
                  </button>
                </li>
              </ul>
            </div>

            {/* Contact Us */}
            <div className="md:col-span-3">
              <h3 className="font-display text-sm font-bold text-white">Contact Us</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-300">
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-blue-300 shrink-0" />
                  <a
                    href="mailto:jessicathomas0206@gmail.com"
                    className="hover:text-white transition-colors"
                  >
                    jessicathomas0206@gmail.com
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-blue-300 shrink-0" />
                  <a
                    href="mailto:admin.univexa@gmail.com"
                    className="hover:text-white transition-colors"
                  >
                    admin.univexa@gmail.com
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={openContactModal}
                    className="inline-flex items-center gap-2 text-blue-300 hover:text-white transition-colors"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0" />
                    Contact Page
                  </button>
                </li>
              </ul>
            </div>

            {/* Admin Panel & Copyright */}
            <div className="md:col-span-3 md:text-right flex flex-col md:items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-white">© 2026 Univexa.</p>
                <p className="mt-1 text-xs text-slate-400">All rights reserved.</p>
              </div>
              <div className="flex flex-col md:items-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    activeRole === 'admin'
                      ? navigateTo('dashboard', { role: 'admin', tab: 'overview' })
                      : navigateTo('login', { role: 'admin' })
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-blue-400 hover:bg-slate-800 hover:text-white transition-colors w-fit"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-blue-300 shrink-0" />
                  Admin Panel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportSent(false);
                    setReportForm({
                      title: '',
                      source: '',
                      externalUrl: '',
                      riskLevel: 'High',
                      reportedBy: '',
                      flagReason: '',
                    });
                    setReportOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-rose-400 hover:bg-slate-800 hover:text-white transition-colors text-left w-fit"
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-300 shrink-0" />
                  <span>Invalid content</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Contact Page Modal */}
      {contactOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-modal-title"
        >
          <div className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 sm:pb-4">
              <div className="min-w-0 flex-1">
                <h2 id="contact-modal-title" className="font-display text-base sm:text-lg font-bold text-slate-950">
                  Contact Univexa
                </h2>
                <p className="text-xs text-slate-500">
                  Campus onboarding, placement partnerships, or student support.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactOpen(false)}
                aria-label="Close contact dialog"
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {contactSent ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h3 className="font-display text-base font-bold text-slate-950">
                  Inquiry Received
                </h3>
                <p className="text-sm text-slate-600">
                  Thank you, {contactForm.name}. Our campus onboarding team will reply to{' '}
                  {contactForm.email} within 24 hours.
                </p>
                <button
                  type="button"
                  onClick={() => setContactOpen(false)}
                  className="mt-2 rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={contactForm.name}
                      onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Your full name"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={contactForm.email}
                      onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="you@college.edu.in"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    College / Organization
                  </label>
                  <input
                    type="text"
                    value={contactForm.college}
                    onChange={(e) => setContactForm((p) => ({ ...p, college: e.target.value }))}
                    placeholder="Your college or organization"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Message
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={contactForm.message}
                    onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                    placeholder="How can we help your campus or student chapter?"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    College Verification Document (Optional)
                  </label>
                  <p className="mb-1.5 text-[11px] text-slate-500">
                    Upload accreditation or authorization proof (PDF, JPG, or PNG · max 10 MB). Stored
                    privately for Admin review.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                      <Upload className="h-3.5 w-3.5 text-blue-600" />
                      <span>{contactDoc ? 'Replace Document' : 'Upload Document'}</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        className="hidden"
                        onChange={handleContactFileChange}
                      />
                    </label>
                    {contactDoc ? (
                      <div className="flex items-center gap-2 min-w-0 flex-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5">
                        <FileText className="h-3.5 w-3.5 text-blue-700 shrink-0" />
                        <span className="truncate text-xs font-medium text-slate-800">
                          {contactDoc.name}
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
                          {(contactDoc.size / (1024 * 1024) >= 1
                            ? `${(contactDoc.size / (1024 * 1024)).toFixed(2)} MB`
                            : `${Math.max(1, Math.round(contactDoc.size / 1024))} KB`)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setContactDoc(null)}
                          aria-label="Remove attached document"
                          className="ml-auto shrink-0 rounded p-0.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">No document attached</span>
                    )}
                  </div>
                </div>
                {contactError && (
                  <p className="text-xs font-medium text-rose-600" role="alert">
                    {contactError}
                  </p>
                )}
                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2">
                  <span className="text-xs text-slate-500 text-center sm:text-left">support@univexa.in</span>
                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="w-full sm:w-auto rounded-lg bg-blue-600 px-5 py-2.5 sm:py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {contactSubmitting
                      ? contactDoc
                        ? 'Uploading & Sending...'
                        : 'Sending...'
                      : 'Send Message'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Report Suspicious or Misleading Opportunity Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-opportunity-title"
        >
          <div className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2.5 sm:gap-3 border-b border-slate-100 pb-3 sm:pb-4">
              <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <ShieldAlert className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2
                    id="report-opportunity-title"
                    className="font-display text-base sm:text-lg font-bold text-slate-950 leading-snug"
                  >
                    Report Suspicious or Misleading Opportunity
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Submit scam internships, fake job links, or misleading offers directly to the Admin team.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report dialog"
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {reportSent ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h3 className="font-display text-base font-bold text-slate-950">
                  Report Sent to Admin
                </h3>
                <p className="text-sm text-slate-600">
                  Thank you for helping keep students safe. Your report for{' '}
                  <span className="font-semibold text-slate-900">{reportForm.title}</span> is now
                  queued in the Admin Panel under Review Suspicious or Misleading Opportunities.
                </p>
                <div className="pt-2 flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setReportSent(false);
                      setReportForm({
                        title: '',
                        source: '',
                        externalUrl: '',
                        riskLevel: 'High',
                        reportedBy: '',
                        flagReason: '',
                      });
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Report Another
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Opportunity / Company Name
                  </label>
                  <input
                    type="text"
                    required
                    value={reportForm.title}
                    onChange={(e) => setReportForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. FastTrack Paid Internship Offer"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-rose-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Where Did You Find It?
                    </label>
                    <input
                      type="text"
                      value={reportForm.source}
                      onChange={(e) => setReportForm((p) => ({ ...p, source: e.target.value }))}
                      placeholder="e.g. Placement Feed, WhatsApp, Email"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-rose-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Risk Level
                    </label>
                    <select
                      value={reportForm.riskLevel}
                      onChange={(e) =>
                        setReportForm((p) => ({
                          ...p,
                          riskLevel: e.target.value as 'High' | 'Medium',
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-rose-600 focus:outline-none"
                    >
                      <option value="High">High Risk (Scam / Fee / Phishing)</option>
                      <option value="Medium">Medium Risk (Misleading / Unverified)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Suspicious Link / URL (Optional)
                    </label>
                    <input
                      type="text"
                      value={reportForm.externalUrl}
                      onChange={(e) =>
                        setReportForm((p) => ({ ...p, externalUrl: e.target.value }))
                      }
                      placeholder="https://suspicious-link.example"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-rose-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Your Name or Email (Optional)
                    </label>
                    <input
                      type="text"
                      value={reportForm.reportedBy}
                      onChange={(e) =>
                        setReportForm((p) => ({ ...p, reportedBy: e.target.value }))
                      }
                      placeholder="you@college.edu.in"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-rose-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Why Is It Suspicious or Misleading?
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={reportForm.flagReason}
                    onChange={(e) => setReportForm((p) => ({ ...p, flagReason: e.target.value }))}
                    placeholder="Describe the issue (e.g., asking for registration fee, fake company domain, misleading stipend)..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-rose-600 focus:outline-none"
                  />
                </div>

                {reportError && (
                  <p className="text-xs font-medium text-rose-600">{reportError}</p>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2">
                  <span className="text-xs text-slate-500 text-center sm:text-left">Sent directly to Admin Console</span>
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="w-full sm:w-auto rounded-lg bg-rose-600 px-5 py-2.5 sm:py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    {reportSubmitting ? 'Sending...' : 'Send Report to Admin'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* Login / Register Prompt Modal for Community & Career Pilot */}
      {authPromptFeature && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-prompt-title"
        >
          <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    authPromptFeature === 'community'
                      ? 'bg-blue-50 text-blue-600'
                      : 'bg-violet-50 text-violet-700'
                  }`}
                >
                  {authPromptFeature === 'community' ? (
                    <Users className="h-5 w-5" />
                  ) : (
                    <Brain className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h2 id="auth-prompt-title" className="font-display text-lg font-bold text-slate-950">
                    {authPromptFeature === 'community'
                      ? 'Explore Intercollege Community'
                      : 'Start with Career Pilot'}
                  </h2>
                  <p className="text-xs text-slate-500">Account access required</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthPromptFeature(null)}
                aria-label="Close prompt"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {authPromptFeature === 'community'
                ? 'Please login to connect with students across colleges, join communities, and collaborate on projects.'
                : 'Please login to unlock Career Pilot roadmaps, skill assessments, and resume feedback.'}
            </p>

            <div className="mt-6 flex">
              <button
                type="button"
                onClick={() => {
                  setAuthPromptFeature(null);
                  navigateTo('login-select');
                }}
                className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors ${
                  authPromptFeature === 'community'
                    ? 'bg-blue-600 hover:bg-blue-700'
                    : 'bg-violet-700 hover:bg-violet-800'
                }`}
              >
                Sign in
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
