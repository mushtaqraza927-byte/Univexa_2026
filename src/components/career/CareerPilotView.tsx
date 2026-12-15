import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Compass,
  FileText,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { apiFetch } from '../../lib/apiClient';

interface CareerPilotViewProps {
  explorerMode?: boolean;
  staffMode?: boolean;
}

type AssistantRoleMode = 'strategist' | 'interviewer' | 'fast';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  roleLabel?: string;
  body: string;
}

const ASSISTANT_ROLES: {
  id: AssistantRoleMode;
  label: string;
  badge: string;
  description: string;
  starterPrompts: string[];
}[] = [
  {
    id: 'strategist',
    label: 'Career Strategist',
    badge: 'Balanced Reasoning',
    description: 'Tailored roadmaps, skill-gap plans & placement prep',
    starterPrompts: [
      'Analyze my skill gaps for this role',
      'Build a 12-week placement sprint',
      'What portfolio projects should I build next?',
    ],
  },
  {
    id: 'interviewer',
    label: 'Mock Interviewer',
    badge: 'Deep Interactive',
    description: 'Live technical & behavioral interview rounds with feedback',
    starterPrompts: [
      'Start a technical mock interview for my target role',
      'Ask me a system design question and grade my answer',
      'Run a behavioral HR round for campus placements',
    ],
  },
  {
    id: 'fast',
    label: 'Quick Coach',
    badge: 'Fast Mode',
    description: 'Rapid ATS bullet rewrites & concise concept checks',
    starterPrompts: [
      'How do I improve my resume for placements?',
      'Give me 5 rapid interview tips for this track',
      'Summarize what recruiters test first in this role',
    ],
  },
];

const renderFormattedSegments = (text: string): React.ReactNode[] => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-violet-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

const AssistantMessageContent: React.FC<{ body: string }> = ({ body }) => {
  const lines = body.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-800">
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={index} className="h-1" />;
        }
        if (/^###?\s+/.test(line)) {
          return (
            <h4 key={index} className="font-display text-sm font-bold text-slate-950 pt-1">
              {renderFormattedSegments(line.replace(/^###?\s+/, ''))}
            </h4>
          );
        }
        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1 text-xs sm:text-[13px] text-slate-700">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-600" />
              <span>{renderFormattedSegments(line.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          );
        }
        if (/^\d+[.)]\s+/.test(line)) {
          const match = /^(\d+[.)])\s+(.*)$/.exec(line);
          return (
            <div key={index} className="flex items-start gap-2 pl-1 text-xs sm:text-[13px] text-slate-700">
              <span className="font-mono text-[11px] font-semibold text-violet-700 shrink-0 mt-0.5">
                {match?.[1]}
              </span>
              <span>{renderFormattedSegments(match?.[2] ?? line)}</span>
            </div>
          );
        }
        return <p key={index}>{renderFormattedSegments(line)}</p>;
      })}
    </div>
  );
};

interface CareerTrack {
  id: string;
  label: string;
  requiredSkills: string[];
  roadmapPhases: {
    phase: string;
    duration: string;
    topics: string[];
  }[];
}

const CAREER_TRACKS: CareerTrack[] = [
  {
    id: 'fullstack',
    label: 'Full-Stack Software Engineer',
    requiredSkills: [
      'React & TypeScript',
      'Node.js & Express',
      'Data Structures & Algorithms',
      'SQL & PostgreSQL',
      'System Design Basics',
      'Docker & CI/CD',
    ],
    roadmapPhases: [
      {
        phase: '1. Core Foundations & DSA',
        duration: 'Weeks 1–4',
        topics: [
          'Master Arrays, Trees, Graphs, and Dynamic Programming (120 problems)',
          'TypeScript strict typing and asynchronous JavaScript internals',
        ],
      },
      {
        phase: '2. Production Frontend & API Architecture',
        duration: 'Weeks 5–8',
        topics: [
          'Build accessible multi-view React SPAs with clean state management',
          'REST API design, PostgreSQL indexing, and JWT session patterns',
        ],
      },
      {
        phase: '3. Deployment & Placement Readiness',
        duration: 'Weeks 9–12',
        topics: [
          'Containerize apps with Docker and write integration test suites',
          'Complete 4 timed mock interviews and refine resume impact metrics',
        ],
      },
    ],
  },
  {
    id: 'datascience',
    label: 'Data Scientist / ML Engineer',
    requiredSkills: [
      'Python & Scikit-Learn',
      'Linear Algebra & Probability',
      'SQL & PostgreSQL',
      'Pandas & Data Visualization',
      'PyTorch / Deep Learning',
      'Model Evaluation & MLOps',
    ],
    roadmapPhases: [
      {
        phase: '1. Foundation',
        duration: 'Months 1–2',
        topics: [
          'Python basics, data structures, and vectorized NumPy operations',
          'Mathematics: Statistics, Probability, and Linear Algebra',
          'SQL querying and relational analytical aggregations',
        ],
      },
      {
        phase: '2. Data Analysis & Visualization',
        duration: 'Months 2–3',
        topics: [
          'Pandas, NumPy data cleaning pipelines',
          'Data visualization with Matplotlib, Seaborn, and Power BI',
        ],
      },
      {
        phase: '3. Machine Learning',
        duration: 'Months 3–4',
        topics: [
          'Supervised & unsupervised learning with Scikit-Learn',
          'Model evaluation, cross-validation, and hyperparameter tuning',
        ],
      },
      {
        phase: '4. Deep Learning & Portfolio',
        duration: 'Months 5–6',
        topics: [
          'PyTorch neural networks and transformer fundamentals',
          'Deploy 2 end-to-end intercollege ML projects for placements',
        ],
      },
    ],
  },
  {
    id: 'cloud',
    label: 'Cloud & DevOps Engineer',
    requiredSkills: [
      'Linux & Shell Scripting',
      'Docker & Kubernetes',
      'AWS / GCP Fundamentals',
      'CI/CD Pipelines',
      'Terraform (IaC)',
      'Monitoring & Observability',
    ],
    roadmapPhases: [
      {
        phase: '1. Linux, Networking & Containers',
        duration: 'Weeks 1–4',
        topics: [
          'Process management, DNS/HTTP debugging, and Bash automation',
          'Multi-stage Dockerfiles and container networking',
        ],
      },
      {
        phase: '2. Cloud Infrastructure & CI/CD',
        duration: 'Weeks 5–8',
        topics: [
          'Provision VPCs, IAM roles, and managed databases with Terraform',
          'Automated GitHub Actions build, security scan, and deploy pipelines',
        ],
      },
      {
        phase: '3. Orchestration & Reliability',
        duration: 'Weeks 9–12',
        topics: [
          'Kubernetes deployments, health probes, and Prometheus metrics',
          'Prepare AWS Cloud Practitioner / Solutions Architect portfolio lab',
        ],
      },
    ],
  },
];

const INITIAL_CHAT: ChatMessage[] = [];

export const CareerPilotView: React.FC<CareerPilotViewProps> = ({
  explorerMode = false,
  staffMode = false,
}) => {
  const { currentUserId, studentProfile, classStudents, navigateTo, canGoBack, goBack, notify } =
    useAppState();
  const [activeTab, setActiveTab] = useState<'assistant' | 'skills' | 'roadmap' | 'resume'>(
    'assistant'
  );
  const [selectedTrackId, setSelectedTrackId] = useState<string>('fullstack');
  const [roleMode, setRoleMode] = useState<AssistantRoleMode>('strategist');
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_CHAT);
  const [promptInput, setPromptInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const [checkedSkills, setCheckedSkills] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    studentProfile.skills.forEach((s) => {
      map[s.name] = true;
    });
    return map;
  });
  const [completedMilestones, setCompletedMilestones] = useState<Record<string, boolean>>({});
  const [resumeDraft, setResumeDraft] = useState('');
  const [uploadedResumeFile, setUploadedResumeFile] = useState<{
    name: string;
    sizeLabel: string;
  } | null>(null);
  const [isExtractingResume, setIsExtractingResume] = useState(false);
  const [isAnalyzingResume, setIsAnalyzingResume] = useState(false);
  const [resumeFeedback, setResumeFeedback] = useState<{
    atsScore?: number;
    summary?: string;
    improvedBullets: string[];
    missingKeywords?: string[];
    checklist: string[];
  } | null>(null);
  const sessionLoadedRef = useRef(false);

  const selectedTrack =
    CAREER_TRACKS.find((t) => t.id === selectedTrackId) ?? CAREER_TRACKS[0];
  const activeRoleMeta =
    ASSISTANT_ROLES.find((r) => r.id === roleMode) ?? ASSISTANT_ROLES[0];

  const skillAnalysis = useMemo(() => {
    const acquired = selectedTrack.requiredSkills.filter((s) => checkedSkills[s]);
    const missing = selectedTrack.requiredSkills.filter((s) => !checkedSkills[s]);
    const readinessPct = Math.round(
      (acquired.length / selectedTrack.requiredSkills.length) * 100
    );
    return { acquired, missing, readinessPct };
  }, [selectedTrack, checkedSkills]);

  // Sync verified profile skills as they hydrate
  useEffect(() => {
    if (studentProfile.skills.length === 0) return;
    setCheckedSkills((prev) => {
      const next = { ...prev };
      let changed = false;
      studentProfile.skills.forEach((s) => {
        if (!next[s.name]) {
          next[s.name] = true;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [studentProfile.skills]);

  // Load persisted CareerPilot session & chat history for authenticated users
  useEffect(() => {
    sessionLoadedRef.current = false;
    if (!currentUserId) {
      sessionLoadedRef.current = true;
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const data = await apiFetch<{
          session: {
            targetTrack?: string;
            roleMode?: AssistantRoleMode;
            resumeText?: string;
            roadmapCompletedSteps?: string[];
          } | null;
          messages: Array<{
            id: string;
            sender: 'user' | 'assistant';
            body: string;
            roleMode?: AssistantRoleMode;
          }>;
        }>('/api/career/session');

        if (cancelled) return;

        if (data.session) {
          const matchedTrack = CAREER_TRACKS.find(
            (t) =>
              t.id === data.session?.targetTrack || t.label === data.session?.targetTrack
          );
          if (matchedTrack) setSelectedTrackId(matchedTrack.id);
          if (
            data.session.roleMode === 'strategist' ||
            data.session.roleMode === 'interviewer' ||
            data.session.roleMode === 'fast'
          ) {
            setRoleMode(data.session.roleMode);
          }
          if (typeof data.session.resumeText === 'string' && data.session.resumeText) {
            setResumeDraft(data.session.resumeText);
          }
          if (Array.isArray(data.session.roadmapCompletedSteps)) {
            const milestoneMap: Record<string, boolean> = {};
            data.session.roadmapCompletedSteps.forEach((step) => {
              milestoneMap[step] = true;
            });
            setCompletedMilestones(milestoneMap);
          }
        }

        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setMessages(
            data.messages.map((m) => ({
              id: m.id,
              sender: m.sender,
              body: m.body,
              roleLabel:
                m.sender === 'assistant'
                  ? ASSISTANT_ROLES.find((r) => r.id === m.roleMode)?.label ||
                    'Career Strategist'
                  : undefined,
            }))
          );
        }
      } catch {
        // Non-blocking fallback
      } finally {
        if (!cancelled) {
          sessionLoadedRef.current = true;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  // Persist CareerPilot track, role mode, roadmap progress, and resume draft
  useEffect(() => {
    if (!currentUserId || !sessionLoadedRef.current) return;
    const completedSteps = Object.keys(completedMilestones).filter(
      (k) => completedMilestones[k]
    );

    const timer = setTimeout(() => {
      void apiFetch('/api/career/session', {
        method: 'PUT',
        body: JSON.stringify({
          targetTrack: selectedTrack.label,
          roleMode,
          resumeText: resumeDraft,
          roadmapCompletedSteps: completedSteps,
        }),
      }).catch(() => {});
    }, 800);

    return () => clearTimeout(timer);
  }, [currentUserId, selectedTrack.label, roleMode, completedMilestones, resumeDraft]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isGenerating]);

  const sendAssistantPrompt = async (customPrompt?: string, overrideRole?: AssistantRoleMode) => {
    if (isGenerating) return;
    const text = (customPrompt ?? promptInput).trim();
    if (!text) return;

    const effectiveRole = overrideRole ?? roleMode;
    const effectiveRoleMeta =
      ASSISTANT_ROLES.find((r) => r.id === effectiveRole) ?? activeRoleMeta;

    const priorHistory = messages.map((m) => ({
      sender: m.sender,
      body: m.body,
    }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      body: text,
    };

    setChatError(null);
    setMessages((prev) => [...prev, userMsg]);
    if (!customPrompt) setPromptInput('');
    setIsGenerating(true);

    const avgClassReadiness =
      classStudents.length > 0
        ? Math.round(
            classStudents.reduce((acc, s) => acc + s.careerReadinessPct, 0) /
              classStudents.length
          )
        : 0;

    try {
      const payload = await apiFetch<{ reply?: string; error?: string }>('/api/career-chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          history: priorHistory,
          roleMode: effectiveRole,
          context: {
            targetTrack: selectedTrack.label,
            readinessPct: skillAnalysis.readinessPct,
            acquiredSkills: skillAnalysis.acquired,
            missingSkills: skillAnalysis.missing,
            studentName: studentProfile.name,
            college: studentProfile.college,
            branch: studentProfile.branch,
            semester: studentProfile.semester,
            cgpa: studentProfile.cgpa,
            staffMode,
            trackedStudentsCount: classStudents.length,
            avgClassReadiness,
          },
        }),
      });

      if (!payload.reply) {
        setChatError('CareerPilot received an empty response. Please try again.');
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        roleLabel: effectiveRoleMeta.label,
        body: payload.reply,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Unable to reach CareerPilot AI right now. Please try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const analyzeResume = async () => {
    const trimmed = resumeDraft.trim();
    if (trimmed.length < 10) {
      notify('Enter at least one detailed project or experience line first.');
      return;
    }

    setIsAnalyzingResume(true);
    try {
      const res = await apiFetch<{
        atsScore?: number;
        summary?: string;
        improvedBullets?: string[];
        missingKeywords?: string[];
        actionChecklist?: string[];
      }>('/api/career/resume-improve', {
        method: 'POST',
        body: JSON.stringify({
          resumeText: trimmed,
          targetTrack: selectedTrack.label,
          acquiredSkills: skillAnalysis.acquired,
          missingSkills: skillAnalysis.missing,
        }),
      });

      setResumeFeedback({
        atsScore: typeof res.atsScore === 'number' ? res.atsScore : undefined,
        summary: res.summary,
        improvedBullets: Array.isArray(res.improvedBullets) ? res.improvedBullets : [],
        missingKeywords: Array.isArray(res.missingKeywords) ? res.missingKeywords : [],
        checklist: Array.isArray(res.actionChecklist) ? res.actionChecklist : [],
      });
      notify('AI-powered ATS resume analysis generated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to analyze resume right now.');
    } finally {
      setIsAnalyzingResume(false);
    }
  };

  const handleUploadResume = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const maxBytes = 4 * 1024 * 1024;
    if (file.size > maxBytes) {
      notify('Please upload a resume file smaller than 4 MB.');
      return;
    }

    const sizeLabel =
      file.size < 1024 * 1024
        ? `${Math.max(1, Math.round(file.size / 1024))} KB`
        : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

    const lowerName = file.name.toLowerCase();
    const isPlainText =
      file.type.startsWith('text/') || lowerName.endsWith('.txt') || lowerName.endsWith('.md');

    if (isPlainText) {
      try {
        const content = (await file.text()).trim();
        if (!content) {
          notify('The selected resume file is empty.');
          return;
        }
        setResumeDraft(content);
        setUploadedResumeFile({ name: file.name, sizeLabel });
        setResumeFeedback(null);
        notify(`Loaded "${file.name}" into Resume Improver.`);
      } catch {
        notify('Unable to read the selected text file.');
      }
      return;
    }

    const supportedMime =
      file.type === 'application/pdf' || lowerName.endsWith('.pdf')
        ? 'application/pdf'
        : file.type === 'image/png' || lowerName.endsWith('.png')
        ? 'image/png'
        : file.type === 'image/jpeg' || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')
        ? 'image/jpeg'
        : file.type === 'image/webp' || lowerName.endsWith('.webp')
        ? 'image/webp'
        : '';

    if (!supportedMime) {
      notify('Please upload a PDF, TXT, Markdown, or image (PNG/JPG) resume.');
      return;
    }

    setIsExtractingResume(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(new Error('File read error'));
        reader.readAsDataURL(file);
      });

      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      if (!base64Data) {
        notify('Could not read the uploaded file.');
        return;
      }

      const payload = await apiFetch<{ text?: string; error?: string }>('/api/extract-resume', {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          mimeType: supportedMime,
          base64Data,
        }),
      });

      if (!payload.text) {
        notify('Could not extract text from this resume.');
        return;
      }

      setResumeDraft(payload.text);
      setUploadedResumeFile({ name: file.name, sizeLabel });
      setResumeFeedback(null);
      notify(`Extracted resume details from "${file.name}".`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to process the uploaded resume file.');
    } finally {
      setIsExtractingResume(false);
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
              CareerPilot AI Studio
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Assess your skills, identify skill gaps, follow personalized learning roadmaps, and polish your resume.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('login-select')}
            className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 transition-colors whitespace-nowrap shrink-0"
          >
            Save Progress via Login
          </button>
        </div>
      )}

      {/* Staff Advisory Summary Strip when opened inside Staff Login */}
      {staffMode && (
        <div className="mb-5 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                Faculty CareerPilot — Class Placement Readiness Overview
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Aggregate skill readiness across your assigned sections ({classStudents.length} tracked students).
              </p>
            </div>
            <div className="flex items-center gap-6 text-right tabular-nums">
              <div>
                <p className="text-xs text-slate-500">Avg. Readiness</p>
                <p className="font-display text-xl font-bold text-slate-950">
                  {classStudents.length > 0
                    ? Math.round(
                        classStudents.reduce((acc, s) => acc + s.careerReadinessPct, 0) /
                          classStudents.length
                      )
                    : 0}
                  %
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Top Missing Skill</p>
                <p className="font-display text-sm font-semibold text-violet-700">
                  {classStudents.length > 0
                    ? skillAnalysis.missing[0] || 'None identified'
                    : 'No students tracked'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CareerPilot Controls Bar */}
      <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'assistant', label: 'AI Career Assistant', Icon: Bot },
              { id: 'skills', label: 'Skill Assessment & Gaps', Icon: Target },
              { id: 'roadmap', label: 'Learning Roadmap', Icon: Compass },
              { id: 'resume', label: 'Resume Improver', Icon: FileText },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="career-track" className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Target Role:
          </label>
          <select
            id="career-track"
            value={selectedTrackId}
            onChange={(e) => setSelectedTrackId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-violet-600 focus:outline-none"
          >
            {CAREER_TRACKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab 1: AI Career Assistant */}
      {activeTab === 'assistant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-100 px-4 sm:px-5 py-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-bold text-slate-950">
                      CareerPilot Gemini Assistant
                    </h2>
                    <p className="text-xs text-slate-500 truncate">
                      {activeRoleMeta.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    Track Match: {skillAnalysis.readinessPct}%
                  </span>
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMessages([]);
                        setChatError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <RotateCcw className="h-3 w-3" />
                      New Chat
                    </button>
                  )}
                </div>
              </div>

              {/* Assistant Role Mode Switcher */}
              <div className="flex flex-wrap items-center gap-1.5">
                {ASSISTANT_ROLES.map((r) => {
                  const selected = roleMode === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRoleMode(r.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-violet-300 bg-violet-50 text-violet-800 font-semibold'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      {r.id === 'fast' ? (
                        <Zap className="h-3 w-3 shrink-0" />
                      ) : (
                        <Sparkles className="h-3 w-3 shrink-0" />
                      )}
                      <span>{r.label}</span>
                      <span
                        className={`text-[10px] ${
                          selected ? 'text-violet-600' : 'text-slate-400'
                        }`}
                      >
                        · {r.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              ref={chatScrollRef}
              className="max-h-[430px] min-h-[260px] overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/50"
            >
              {messages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white p-6 sm:p-8 text-center">
                  <Bot className="mx-auto h-7 w-7 text-violet-600" />
                  <p className="mt-2 font-display text-sm font-bold text-slate-950">
                    Chat with {activeRoleMeta.label}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                    Ask follow-up questions across turns. CareerPilot adapts to your{' '}
                    <span className="font-semibold text-slate-700">{selectedTrack.label}</span>{' '}
                    track and current skill gaps.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xl rounded-xl p-3.5 sm:p-4 text-sm ${
                        m.sender === 'user'
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-800 shadow-2xs'
                      }`}
                    >
                      {m.sender === 'assistant' ? (
                        <div>
                          {m.roleLabel && (
                            <p className="mb-1.5 text-[11px] font-semibold text-violet-700">
                              {m.roleLabel}
                            </p>
                          )}
                          <AssistantMessageContent body={m.body} />
                        </div>
                      ) : (
                        <p className="leading-relaxed whitespace-pre-wrap">{m.body}</p>
                      )}
                    </div>
                  </div>
                ))
              )}

              {isGenerating && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-600">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-700" />
                    <span>{activeRoleMeta.label} is thinking...</span>
                  </div>
                </div>
              )}

              {chatError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">Unable to get response</p>
                    <p className="mt-0.5 leading-relaxed">{chatError}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {activeRoleMeta.starterPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => sendAssistantPrompt(q)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 transition-colors disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendAssistantPrompt();
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <input
                  type="text"
                  value={promptInput}
                  disabled={isGenerating}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder={`Ask ${activeRoleMeta.label} about ${selectedTrack.label}...`}
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isGenerating || !promptInput.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isGenerating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {isGenerating ? 'Sending...' : 'Ask AI'}
                </button>
              </form>
            </div>
          </div>

          {/* Right Summary Panel */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-display text-sm font-bold text-slate-950">
                Role Readiness Snapshot
              </h3>
              <p className="mt-1 text-xs text-slate-500">{selectedTrack.label}</p>

              <div className="mt-4">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-600">Current Match</span>
                  <span className="font-mono font-semibold text-violet-700 tabular-nums">
                    {skillAnalysis.readinessPct}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-violet-600 transition-all duration-300"
                    style={{ width: `${skillAnalysis.readinessPct}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 space-y-2">
                <p className="text-xs font-semibold text-slate-700">Priority Skill Gaps</p>
                {skillAnalysis.missing.length === 0 ? (
                  <p className="text-xs text-emerald-700">
                    All core track competencies verified. Focus on mock interviews.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {skillAnalysis.missing.map((m) => (
                      <li key={m} className="flex items-center justify-between">
                        <span>{m}</span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('skills')}
                          className="text-violet-700 font-medium hover:underline"
                        >
                          Assess
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Skill Assessment & Gaps */}
      {activeTab === 'skills' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                Skill Assessment — {selectedTrack.label}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Toggle the competencies you can confidently demonstrate in technical interviews.
              </p>
            </div>
            <div className="text-right tabular-nums">
              <span className="text-xs text-slate-500">Readiness Score</span>
              <p className="font-display text-2xl font-bold text-violet-700">
                {skillAnalysis.readinessPct}%
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
            {selectedTrack.requiredSkills.map((skill) => {
              const hasIt = Boolean(checkedSkills[skill]);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() =>
                    setCheckedSkills((prev) => ({ ...prev, [skill]: !prev[skill] }))
                  }
                  className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                    hasIt
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{skill}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {hasIt ? 'Verified in your profile' : 'Identified as a learning gap'}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      hasIt ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {hasIt ? 'Proficient' : 'Needs Focus'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Personalized Learning Roadmap */}
      {activeTab === 'roadmap' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-display text-lg font-bold text-slate-950">
              Personalized Learning Roadmap — {selectedTrack.label}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Check off milestones as you complete coursework, NPTEL lectures, and projects.
            </p>
          </div>

          <div className="space-y-4">
            {selectedTrack.roadmapPhases.map((phase) => (
              <div
                key={phase.phase}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-950">{phase.phase}</h3>
                  <span className="font-mono text-xs font-medium text-violet-700">
                    {phase.duration}
                  </span>
                </div>
                <div className="mt-3 space-y-2.5">
                  {phase.topics.map((topic, idx) => {
                    const key = `${phase.phase}-${idx}`;
                    const done = Boolean(completedMilestones[key]);
                    return (
                      <label
                        key={key}
                        className="flex items-start gap-3 cursor-pointer text-sm text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() =>
                            setCompletedMilestones((prev) => ({
                              ...prev,
                              [key]: !prev[key],
                            }))
                          }
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-600"
                        />
                        <span className={done ? 'line-through text-slate-400' : ''}>{topic}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Resume Improver */}
      {activeTab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-950">
                  Your Current Resume Bullets
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Upload your resume (PDF, TXT, MD, or image) or paste experience lines below to rewrite with impact metrics.
                </p>
              </div>
              <label
                className={`inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-800 transition-colors shrink-0 ${
                  isExtractingResume
                    ? 'opacity-60 cursor-wait'
                    : 'cursor-pointer hover:bg-violet-100'
                }`}
              >
                {isExtractingResume ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>{isExtractingResume ? 'Extracting...' : 'Upload Resume'}</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp"
                  disabled={isExtractingResume}
                  onChange={handleUploadResume}
                  className="hidden"
                />
              </label>
            </div>

            {uploadedResumeFile && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-violet-700" />
                  <span className="truncate font-medium text-slate-800">
                    {uploadedResumeFile.name}
                  </span>
                  <span className="shrink-0 text-slate-400">({uploadedResumeFile.sizeLabel})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadedResumeFile(null)}
                  aria-label="Dismiss uploaded file badge"
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <textarea
              rows={7}
              value={resumeDraft}
              onChange={(e) => setResumeDraft(e.target.value)}
              placeholder="Upload a resume file above or paste your project descriptions and experience lines (one per line)..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none leading-relaxed"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isAnalyzingResume}
                onClick={analyzeResume}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-800 transition-colors disabled:opacity-60"
              >
                {isAnalyzingResume && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isAnalyzingResume ? 'Analyzing with Gemini...' : 'Generate ATS Improvements'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!resumeDraft.trim()) {
                    notify('Enter at least one project or experience line first.');
                    return;
                  }
                  setRoleMode('fast');
                  setActiveTab('assistant');
                  void sendAssistantPrompt(
                    `Rewrite and improve these resume bullets for ${selectedTrack.label} roles:\n${resumeDraft.trim()}`,
                    'fast'
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Review with Gemini Chat
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-950">
                CareerPilot Rewritten Suggestions
              </h2>
              {typeof resumeFeedback?.atsScore === 'number' && (
                <span className="rounded-md bg-violet-50 border border-violet-200 px-2.5 py-1 text-xs font-semibold text-violet-800 tabular-nums">
                  ATS Score: {resumeFeedback.atsScore}/100
                </span>
              )}
            </div>
            {!resumeFeedback ? (
              <div className="rounded-lg bg-slate-50 p-6 text-center">
                <p className="text-xs text-slate-600">
                  Click &ldquo;Generate ATS Improvements&rdquo; to convert draft lines into placement-ready engineering bullets.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {resumeFeedback.summary && (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed">
                    {resumeFeedback.summary}
                  </p>
                )}
                <div className="space-y-2.5">
                  {resumeFeedback.improvedBullets.map((b, i) => (
                    <div key={i} className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-slate-800 leading-relaxed">
                      {b}
                    </div>
                  ))}
                </div>
                {resumeFeedback.missingKeywords && resumeFeedback.missingKeywords.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-800">Missing High-Impact Keywords</p>
                    <p className="text-xs text-slate-600">
                      {resumeFeedback.missingKeywords.join(' · ')}
                    </p>
                  </div>
                )}
                <div className="border-t border-slate-100 pt-3 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-800">Audit Notes</p>
                  {resumeFeedback.checklist.map((c, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-600">
                      <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-emerald-600" />
                      <span>{c}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
