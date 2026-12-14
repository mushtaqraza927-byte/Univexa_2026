import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Compass,
  FileText,
  Send,
  Target,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';

interface CareerPilotViewProps {
  explorerMode?: boolean;
  staffMode?: boolean;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  title?: string;
  body: string;
  bullets?: string[];
  sources?: string[];
}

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
  const { studentProfile, classStudents, navigateTo, canGoBack, goBack, notify } = useAppState();
  const [activeTab, setActiveTab] = useState<'assistant' | 'skills' | 'roadmap' | 'resume'>(
    'assistant'
  );
  const [selectedTrackId, setSelectedTrackId] = useState<string>('fullstack');
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_CHAT);
  const [promptInput, setPromptInput] = useState('');
  const [checkedSkills, setCheckedSkills] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    studentProfile.skills.forEach((s) => {
      map[s.name] = true;
    });
    return map;
  });
  const [completedMilestones, setCompletedMilestones] = useState<Record<string, boolean>>({});
  const [resumeDraft, setResumeDraft] = useState('');
  const [resumeFeedback, setResumeFeedback] = useState<{
    improvedBullets: string[];
    checklist: string[];
  } | null>(null);

  const selectedTrack =
    CAREER_TRACKS.find((t) => t.id === selectedTrackId) ?? CAREER_TRACKS[0];

  const skillAnalysis = useMemo(() => {
    const acquired = selectedTrack.requiredSkills.filter((s) => checkedSkills[s]);
    const missing = selectedTrack.requiredSkills.filter((s) => !checkedSkills[s]);
    const readinessPct = Math.round(
      (acquired.length / selectedTrack.requiredSkills.length) * 100
    );
    return { acquired, missing, readinessPct };
  }, [selectedTrack, checkedSkills]);

  const sendAssistantPrompt = (customPrompt?: string) => {
    const text = (customPrompt ?? promptInput).trim();
    if (!text) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      body: text,
    };

    const lower = text.toLowerCase();
    let reply: ChatMessage;

    if (lower.includes('resume') || lower.includes('cv')) {
      reply = {
        id: `a-${Date.now() + 1}`,
        sender: 'assistant',
        title: 'Resume Optimization Guidance',
        body: `For ${selectedTrack.label} roles, recruiters scan for quantified impact and concrete stack ownership within 8 seconds:`,
        bullets: [
          'Lead each project bullet with an action verb + system metric (e.g., "Reduced query latency by 38% using PostgreSQL indexing").',
          `Highlight your strongest verified skills first: ${skillAnalysis.acquired.slice(0, 3).join(', ') || 'React, TypeScript, SQL'}.`,
          'Include a live GitHub repo link and 1–2 intercollege hackathon achievements.',
        ],
        sources: ['Univexa Placement Cell ATS Rubric', 'Tech Interview Handbook'],
      };
    } else if (lower.includes('gap') || lower.includes('skill') || lower.includes('assess')) {
      reply = {
        id: `a-${Date.now() + 1}`,
        sender: 'assistant',
        title: `Skill Gap Summary for ${selectedTrack.label}`,
        body: `Your current readiness is ${skillAnalysis.readinessPct}% (${skillAnalysis.acquired.length} of ${selectedTrack.requiredSkills.length} core skills verified).`,
        bullets:
          skillAnalysis.missing.length > 0
            ? skillAnalysis.missing.map(
                (gap) => `Priority Gap: ${gap} — complete 1 guided project module and add to GitHub.`
              )
            : ['All core track skills are checked! Focus on timed mock interviews and system design.'],
        sources: ['CareerPilot Competency Matrix 2026'],
      };
    } else {
      const semesterContext = studentProfile.semester.trim()
        ? `${studentProfile.semester} `
        : '';
      reply = {
        id: `a-${Date.now() + 1}`,
        sender: 'assistant',
        title: `Action Plan: ${selectedTrack.label}`,
        body: `Here is a focused 3-step strategy tailored for your ${semesterContext}placement preparation:`,
        bullets: [
          `Close your top missing skills (${skillAnalysis.missing.slice(0, 2).join(', ') || 'System Design'}) over the next 4 weeks.`,
          'Collaborate on an intercollege project in Univexa Projects to demonstrate version-controlled teamwork.',
          'Participate in campus or intercollege hackathons to add verifiable deliverables to your portfolio.',
        ],
        sources: ['NPTEL Placement Prep Series', 'Univexa CareerPilot Curriculum'],
      };
    }

    setMessages((prev) => [...prev, userMsg, reply]);
    if (!customPrompt) setPromptInput('');
  };

  const analyzeResume = () => {
    const lines = resumeDraft
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      notify('Enter at least one project or experience line first.');
      return;
    }

    const actionVerbs = ['Architected', 'Implemented', 'Engineered', 'Developed', 'Delivered'];
    const improved = lines.map((line, index) => {
      const cleaned = line
        .replace(/^(i\s+)?(built|worked on|did|know|made|created)\s+/i, '')
        .replace(/\.$/, '');
      const verb = actionVerbs[index % actionVerbs.length];
      return `${verb} ${cleaned}, adding measurable scope, clear ownership, and verifiable outcomes for ${selectedTrack.label} screening.`;
    });

    const skillsList =
      skillAnalysis.acquired.slice(0, 4).join(' · ') ||
      selectedTrack.requiredSkills.slice(0, 3).join(' · ');

    setResumeFeedback({
      improvedBullets: improved,
      checklist: [
        'Replaced passive phrasing with strong engineering action verbs.',
        'Structured bullets around deliverable scope and measurable outcomes (replace placeholders with your actual metrics).',
        `Recommended skills to surface in header: ${skillsList}.`,
      ],
    });
    notify('Resume bullet improvements generated.');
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
            <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-950">CareerPilot Assistant</h2>
                  <p className="text-xs text-slate-500">
                    Structured roadmaps, skill-gap advice & placement prep
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                Track Match: {skillAnalysis.readinessPct}%
              </span>
            </div>

            <div className="max-h-[430px] overflow-y-auto p-5 space-y-4 bg-slate-50/50">
              {messages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center">
                  <Bot className="mx-auto h-7 w-7 text-violet-600" />
                  <p className="mt-2 font-display text-sm font-bold text-slate-950">
                    Ask CareerPilot to build your plan
                  </p>
                  <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                    Select a target role above, mark your current skills in Skill Assessment, or choose a starter prompt below.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xl rounded-xl p-4 text-sm ${
                        m.sender === 'user'
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      {m.title && (
                        <h3 className="font-display text-sm font-bold text-slate-950 mb-1.5">
                          {m.title}
                        </h3>
                      )}
                      <p className="leading-relaxed">{m.body}</p>
                      {m.bullets && (
                        <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                          {m.bullets.map((b, i) => (
                            <li key={i} className="leading-relaxed">
                              {b}
                            </li>
                          ))}
                        </ul>
                      )}
                      {m.sources && (
                        <div className="mt-3 border-t border-slate-100 pt-2.5">
                          <p className="text-[11px] font-semibold text-slate-500">Recommended Sources:</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {m.sources.join(' · ')}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {[
                  'Analyze my skill gaps for this role',
                  'How do I improve my resume for placements?',
                  'Build a 12-week placement sprint',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendAssistantPrompt(q)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 transition-colors"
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
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="Ask CareerPilot about roadmaps, interviews, or skill gaps..."
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  Ask AI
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
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                Your Current Resume Bullets
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Paste project descriptions or experience lines (one per line) to rewrite with impact metrics.
              </p>
            </div>
            <textarea
              rows={7}
              value={resumeDraft}
              onChange={(e) => setResumeDraft(e.target.value)}
              placeholder="Paste your project descriptions or experience lines (one per line)..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none leading-relaxed"
            />
            <button
              type="button"
              onClick={analyzeResume}
              className="rounded-lg bg-violet-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-800 transition-colors"
            >
              Generate ATS Improvements
            </button>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-950">
              CareerPilot Rewritten Suggestions
            </h2>
            {!resumeFeedback ? (
              <div className="rounded-lg bg-slate-50 p-6 text-center">
                <p className="text-xs text-slate-600">
                  Click &ldquo;Generate ATS Improvements&rdquo; to convert draft lines into placement-ready engineering bullets.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  {resumeFeedback.improvedBullets.map((b, i) => (
                    <div key={i} className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-slate-800 leading-relaxed">
                      {b}
                    </div>
                  ))}
                </div>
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
