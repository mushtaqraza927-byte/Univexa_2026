import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  if (!apiKey) {
    return null;
  }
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const extractStatusAndMessage = (err: unknown): { status: number; message: string } => {
  const anyErr = err as { status?: number; code?: number; message?: string };
  const rawMessage = anyErr?.message || 'Unable to reach Gemini right now.';
  const status = Number(anyErr?.status || anyErr?.code || 0);

  if (
    status === 403 ||
    status === 400 && /API_KEY_INVALID|API key/i.test(rawMessage) ||
    /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMessage)
  ) {
    return {
      status: 403,
      message:
        'Gemini API key is missing or invalid. Please check your key in the Settings > Secrets panel.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)) {
    return {
      status: 429,
      message:
        'Gemini quota limit reached right now. Please wait a moment and try again, or check your API key tier in Settings > Secrets.',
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

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '8mb' }));

  app.post('/api/extract-resume', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in the Settings > Secrets panel.',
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
          error: 'Could not extract readable text from this resume file. Please try another file or paste your bullets directly.',
        });
        return;
      }

      res.json({ text: extractedText });
    } catch (err) {
      const parsed = extractStatusAndMessage(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.post('/api/career-chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in the Settings > Secrets panel.',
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

    const systemInstruction = buildSystemInstruction(roleMode, body?.context);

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
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Univexa server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
