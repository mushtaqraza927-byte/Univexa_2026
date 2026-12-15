import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate, optionalAuthenticate } from '../middleware/authenticate.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';
import { aiRateLimiter } from '../middleware/rateLimiter.ts';
import { validateBody } from '../middleware/validateRequest.ts';
import type { AuthenticatedRequest } from '../types/api.ts';
import { getSupabaseAdmin, isSupabaseServerConfigured } from '../utils/supabaseAdmin.ts';

const router = Router();

type AssistantRoleMode = 'strategist' | 'interviewer' | 'fast';

interface IncomingHistoryItem {
  sender: 'user' | 'assistant';
  body: string;
}

interface CareerContextPayload {
  targetTrack?: string;
  readinessPct?: number;
  acquiredSkills?: string[];
  missingSkills?: string[];
  studentName?: string;
  college?: string;
  branch?: string;
  semester?: string;
  cgpa?: string;
  staffMode?: boolean;
  trackedStudentsCount?: number;
  avgClassReadiness?: number;
}

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

const ROLE_CONFIG: Record<
  AssistantRoleMode,
  {
    model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
    thinkingLevel?: ThinkingLevel;
    roleDirective: string;
  }
> = {
  strategist: {
    model: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.MEDIUM,
    roleDirective:
      'You are CareerPilot Strategist, an expert university placement advisor and technical career coach. Provide clear, structured roadmaps, skill-gap closing plans, project recommendations, and placement preparation strategies tailored to the student profile and target role.',
  },
  interviewer: {
    model: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.HIGH,
    roleDirective:
      'You are CareerPilot Mock Interviewer, a senior engineering interviewer. Conduct realistic interactive technical and behavioral interview practice: ask one focused question at a time when prompted to practice, evaluate user answers constructively with specific improvements, and probe deeper into fundamentals, system design, or problem-solving.',
  },
  fast: {
    model: 'gemini-3.5-flash-lite',
    roleDirective:
      'You are CareerPilot Quick Coach, a concise, high-speed placement helper. Give crisp, actionable bullet points for resume phrasing, quick concept recaps, and rapid interview tips in under 150 words unless more detail is explicitly requested.',
  },
};

const extractStatusAndMessage = (err: unknown): { status: number; message: string } => {
  const anyErr = err as { status?: number; code?: number; message?: string };
  const rawMessage = anyErr?.message || 'Unable to reach Gemini right now.';
  const status = Number(anyErr?.status || anyErr?.code || 0);

  if (
    status === 403 ||
    (status === 400 && /API_KEY_INVALID|API key/i.test(rawMessage)) ||
    /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMessage)
  ) {
    return {
      status: 403,
      message:
        'Gemini API key is missing or invalid. Please configure GEMINI_API_KEY in server environment secrets.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Gemini quota limit reached right now. Please wait a moment and try again.',
    };
  }
  if (status === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 404,
      message: 'The requested Gemini model is currently unavailable.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const enrichContextFromDatabase = async (
  req: AuthenticatedRequest,
  ctx?: CareerContextPayload
): Promise<CareerContextPayload> => {
  const merged: CareerContextPayload = { ...(ctx ?? {}) };
  if (!req.user || !isSupabaseServerConfigured()) return merged;

  try {
    const supabase = getSupabaseAdmin();
    const [spRes, skillsRes] = await Promise.all([
      supabase.from('student_profiles').select('*').eq('user_id', req.user.id).maybeSingle(),
      supabase.from('student_skills').select('skill_name').eq('user_id', req.user.id),
    ]);

    if (spRes.data) {
      merged.studentName = merged.studentName || req.user.fullName;
      merged.college = merged.college || spRes.data.college_name || req.user.collegeName;
      merged.branch = merged.branch || spRes.data.branch;
      merged.semester = merged.semester || spRes.data.semester;
      merged.cgpa = merged.cgpa || spRes.data.cgpa;
    }

    if ((!merged.acquiredSkills || merged.acquiredSkills.length === 0) && skillsRes.data?.length) {
      merged.acquiredSkills = skillsRes.data.map((s) => s.skill_name);
    }
  } catch {
    // Non-fatal fallback to provided context
  }

  return merged;
};

const buildSystemInstruction = (
  roleMode: AssistantRoleMode,
  ctx?: CareerContextPayload
): string => {
  const config = ROLE_CONFIG[roleMode] ?? ROLE_CONFIG.strategist;
  const targetTrack = ctx?.targetTrack?.trim() || 'Full-Stack Software Engineer';
  const readiness =
    typeof ctx?.readinessPct === 'number' ? `${ctx.readinessPct}%` : 'Not assessed';
  const acquired =
    Array.isArray(ctx?.acquiredSkills) && ctx.acquiredSkills.length > 0
      ? ctx.acquiredSkills.join(', ')
      : 'None checked yet';
  const missing =
    Array.isArray(ctx?.missingSkills) && ctx.missingSkills.length > 0
      ? ctx.missingSkills.join(', ')
      : 'None identified';

  const profileLines = ctx?.staffMode
    ? [
        `Mode: Faculty Advisory View (${ctx.trackedStudentsCount ?? 0} tracked students, average readiness ${ctx.avgClassReadiness ?? 0}%).`,
        'Tailor advice for a faculty mentor guiding a college class toward placements.',
      ]
    : [
        ctx?.studentName ? `Student Name: ${ctx.studentName}` : '',
        ctx?.college ? `College: ${ctx.college}` : '',
        ctx?.branch ? `Branch: ${ctx.branch}` : '',
        ctx?.semester ? `Semester: ${ctx.semester}` : '',
        ctx?.cgpa ? `CGPA: ${ctx.cgpa}` : '',
      ].filter(Boolean);

  return [
    config.roleDirective,
    '',
    'Univexa CareerPilot Context:',
    `- Target Role: ${targetTrack}`,
    `- Current Track Readiness: ${readiness}`,
    `- Verified Skills: ${acquired}`,
    `- Priority Skill Gaps: ${missing}`,
    ...profileLines.map((line) => `- ${line}`),
    '',
    'Formatting Rules:',
    '- Keep responses practical, accurate, and grounded in the user context above.',
    '- Use short paragraphs and clear bullet points ("- ") when listing steps or tips.',
    '- Do not fabricate fake company openings or unverified personal metrics.',
  ].join('\n');
};

const resumeImproveSchema = z.object({
  resumeText: z.string().trim().min(10, 'Please paste or upload resume content first.').max(20000),
  targetTrack: z.string().trim().max(150).default('Full-Stack Software Engineer'),
  acquiredSkills: z.array(z.string()).optional().default([]),
  missingSkills: z.array(z.string()).optional().default([]),
});

const sessionUpdateSchema = z.object({
  targetTrack: z.string().trim().max(150).optional(),
  roleMode: z.enum(['strategist', 'interviewer', 'fast']).optional(),
  resumeText: z.string().max(25000).optional(),
  roadmapCompletedSteps: z.array(z.string().max(120)).optional(),
});

// Preserved endpoint: POST /api/extract-resume
router.post(
  '/extract-resume',
  aiRateLimiter,
  async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      fileName?: unknown;
      mimeType?: unknown;
      base64Data?: unknown;
    };

    const mimeType = typeof body?.mimeType === 'string' ? body.mimeType.trim() : '';
    const base64Data = typeof body?.base64Data === 'string' ? body.base64Data.trim() : '';

    const allowedMimeTypes = new Set([
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
    ]);

    if (!allowedMimeTypes.has(mimeType) || !base64Data) {
      res.status(400).json({
        error: 'Unsupported file format. Please upload a PDF, TXT, Markdown, or image resume.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: 'Extract the resume text cleanly, focusing on experience, projects, internships, achievements, and skills as clear bullet lines (one point per line). Return plain text only without markdown code blocks.',
            },
          ],
        },
      });

      const extractedText = (response.text ?? '').trim();
      if (!extractedText) {
        res.status(422).json({
          error:
            'Could not extract readable text from this resume file. Please try another file or paste your bullets directly.',
        });
        return;
      }

      res.json({ text: extractedText });
    } catch (err) {
      const parsed = extractStatusAndMessage(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  }
);

// Preserved & DB-enriched endpoint: POST /api/career-chat
router.post(
  '/career-chat',
  aiRateLimiter,
  optionalAuthenticate,
  async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: unknown;
      roleMode?: unknown;
      context?: CareerContextPayload;
    };

    const userMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!userMessage) {
      res.status(400).json({ error: 'Please enter a message before sending.' });
      return;
    }

    const rawMode = typeof body?.roleMode === 'string' ? body.roleMode : 'strategist';
    const roleMode: AssistantRoleMode =
      rawMode === 'interviewer' || rawMode === 'fast' ? rawMode : 'strategist';
    const roleCfg = ROLE_CONFIG[roleMode];

    const rawHistory = Array.isArray(body?.history) ? (body.history as IncomingHistoryItem[]) : [];
    const formattedHistory = rawHistory
      .filter(
        (item) =>
          item &&
          (item.sender === 'user' || item.sender === 'assistant') &&
          typeof item.body === 'string' &&
          item.body.trim().length > 0
      )
      .slice(-24)
      .map((item) => ({
        role: item.sender === 'user' ? ('user' as const) : ('model' as const),
        parts: [{ text: item.body.trim() }],
      }));

    const enrichedContext = await enrichContextFromDatabase(req, body?.context);
    const systemInstruction = buildSystemInstruction(roleMode, enrichedContext);

    const maxAttempts = 2;
    let lastError: unknown = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const chat = ai.chats.create({
          model: roleCfg.model,
          history: formattedHistory,
          config: {
            systemInstruction,
            ...(roleCfg.thinkingLevel
              ? { thinkingConfig: { thinkingLevel: roleCfg.thinkingLevel } }
              : {}),
          },
        });

        const response = await chat.sendMessage({ message: userMessage });
        const replyText = (response.text ?? '').trim();

        if (!replyText) {
          res.status(502).json({
            error: 'CareerPilot received an empty response. Please try rephrasing your question.',
          });
          return;
        }

        // Persist CareerPilot conversation turn for authenticated users
        if (req.user && isSupabaseServerConfigured()) {
          try {
            const supabase = getSupabaseAdmin();
            const { data: session } = await supabase
              .from('career_pilot_sessions')
              .upsert(
                {
                  user_id: req.user.id,
                  target_track: enrichedContext.targetTrack || 'Full-Stack Software Engineer',
                  role_mode: roleMode,
                },
                { onConflict: 'user_id' }
              )
              .select('id')
              .single();

            if (session) {
              await supabase.from('career_pilot_messages').insert([
                {
                  session_id: session.id,
                  user_id: req.user.id,
                  sender: 'user',
                  body: userMessage,
                  role_mode: roleMode,
                },
                {
                  session_id: session.id,
                  user_id: req.user.id,
                  sender: 'assistant',
                  body: replyText,
                  role_mode: roleMode,
                  model_used: roleCfg.model,
                },
              ]);
            }
          } catch {
            // Non-blocking persistence
          }
        }

        res.json({
          reply: replyText,
          model: roleCfg.model,
          roleMode,
        });
        return;
      } catch (err) {
        lastError = err;
        const parsed = extractStatusAndMessage(err);
        if ((parsed.status === 503 || parsed.status === 500) && attempt < maxAttempts) {
          await sleep(600 * attempt);
          continue;
        }
        res.status(parsed.status).json({ error: parsed.message });
        return;
      }
    }

    const fallback = extractStatusAndMessage(lastError);
    res.status(fallback.status).json({ error: fallback.message });
  }
);

// New Gemini-powered ATS Resume Improvement & Gap Analysis endpoint
router.post(
  '/career/resume-improve',
  aiRateLimiter,
  optionalAuthenticate,
  validateBody(resumeImproveSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const { resumeText, targetTrack, acquiredSkills, missingSkills } = req.body as z.infer<
      typeof resumeImproveSchema
    >;

    const prompt = [
      `Target Role: ${targetTrack}`,
      acquiredSkills.length > 0 ? `Verified Student Skills: ${acquiredSkills.join(', ')}` : '',
      missingSkills.length > 0 ? `Priority Track Gaps: ${missingSkills.join(', ')}` : '',
      '',
      'Candidate Resume Content:',
      resumeText,
      '',
      'Analyze this resume for ATS compatibility and impact for the target role.',
      'Return JSON with:',
      '- atsScore (integer 0-100)',
      '- summary (2 concise sentences)',
      '- improvedBullets (array of up to 8 rewritten, measurable, strong-verb resume bullets preserving authentic projects/work)',
      '- missingKeywords (array of up to 6 high-impact keywords missing for this role)',
      '- actionChecklist (array of up to 4 concrete improvements)',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              atsScore: { type: Type.INTEGER },
              summary: { type: Type.STRING },
              improvedBullets: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              missingKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              actionChecklist: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['atsScore', 'summary', 'improvedBullets', 'missingKeywords', 'actionChecklist'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json(parsed);
    } catch (err) {
      const parsedErr = extractStatusAndMessage(err);
      res.status(parsedErr.status).json({ error: parsedErr.message });
    }
  })
);

router.get(
  '/career/session',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const { data: session } = await supabase
      .from('career_pilot_sessions')
      .select('*')
      .eq('user_id', req.user!.id)
      .maybeSingle();

    if (!session) {
      res.json({ session: null, messages: [] });
      return;
    }

    const { data: messages } = await supabase
      .from('career_pilot_messages')
      .select('id, sender, body, role_mode, created_at')
      .eq('session_id', session.id)
      .order('created_at', { ascending: true })
      .limit(40);

    res.json({
      session: {
        targetTrack: session.target_track,
        roleMode: session.role_mode,
        resumeText: session.resume_text,
        roadmapCompletedSteps: session.roadmap_completed_steps ?? [],
      },
      messages: (messages ?? []).map((m) => ({
        id: m.id,
        sender: m.sender,
        body: m.body,
        roleMode: m.role_mode,
      })),
    });
  })
);

router.put(
  '/career/session',
  authenticate,
  validateBody(sessionUpdateSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdmin();
    const body = req.body as z.infer<typeof sessionUpdateSchema>;

    const patch: Record<string, unknown> = { user_id: req.user!.id };
    if (body.targetTrack !== undefined) patch.target_track = body.targetTrack;
    if (body.roleMode !== undefined) patch.role_mode = body.roleMode;
    if (body.resumeText !== undefined) patch.resume_text = body.resumeText;
    if (body.roadmapCompletedSteps !== undefined) {
      patch.roadmap_completed_steps = body.roadmapCompletedSteps;
    }

    const { error } = await supabase
      .from('career_pilot_sessions')
      .upsert(patch, { onConflict: 'user_id' });

    if (error) {
      res.status(500).json({ error: 'Failed to save CareerPilot session.' });
      return;
    }
    res.json({ ok: true });
  })
);

export default router;
