import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { errorHandler } from './middleware/errorHandler.ts';
import { apiRateLimiter } from './middleware/rateLimiter.ts';
import adminRoutes from './routes/admin.routes.ts';
import authRoutes from './routes/auth.routes.ts';
import careerRoutes from './routes/career.routes.ts';
import collegeRoutes from './routes/college.routes.ts';
import communityRoutes from './routes/community.routes.ts';
import eventsRoutes from './routes/events.routes.ts';
import materialsRoutes from './routes/materials.routes.ts';
import notificationsRoutes from './routes/notifications.routes.ts';
import placementsRoutes from './routes/placements.routes.ts';
import projectsRoutes from './routes/projects.routes.ts';
import publicRoutes from './routes/public.routes.ts';
import staffRoutes from './routes/staff.routes.ts';
import studentRoutes from './routes/student.routes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

export const normalizeOrigin = (raw: string): string | null => {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
};

export const parseAllowedOrigins = (values: Array<string | undefined>): string[] => {
  const result = new Set<string>();
  for (const raw of values) {
    if (!raw) continue;
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      if (trimmed.includes('*')) continue;
      const normalized = normalizeOrigin(trimmed);
      if (normalized) result.add(normalized);
    }
  }
  return Array.from(result);
};

const compileOriginWildcardPattern = (rawPattern: string): RegExp | null => {
  const cleaned = rawPattern.trim().replace(/\/+$/, '').toLowerCase();
  if (!cleaned || !cleaned.includes('*')) return null;
  if (!/^https?:\/\//i.test(cleaned)) return null;
  const escaped = cleaned.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+');
  try {
    return new RegExp(`^${escaped}$`, 'i');
  } catch {
    return null;
  }
};

const APPROVED_VERCEL_PREVIEW_PATTERNS: RegExp[] = [
  /^https:\/\/univexa-2026(?:-[a-z0-9-]+)?\.vercel\.app$/i,
  /^https:\/\/univexa-[a-z0-9-]+-2026-hajiras-projects-2bc34f9f\.vercel\.app$/i,
  /^https:\/\/univexa-2026-[a-z0-9-]+-hajiras-projects-2bc34f9f\.vercel\.app$/i,
];

export const isExplicitlyApprovedPreviewOrigin = (
  origin: string,
  extraPatterns: RegExp[] = []
): boolean => {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  return [...APPROVED_VERCEL_PREVIEW_PATTERNS, ...extraPatterns].some((re) => re.test(normalized));
};

export interface CreateAppOptions {
  isProd?: boolean;
  enableVite?: boolean;
  extraAllowedOrigins?: string[];
}

export async function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const isProd = options.isProd ?? process.env.NODE_ENV === 'production';
  const enableVite = options.enableVite ?? !isProd;

  app.set('trust proxy', 1);

  // Security headers compatible with Vite / AI Studio iframe embedding and cross-origin API calls
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false,
    })
  );

  const previewWildcardPatterns = [process.env.ALLOWED_ORIGINS, process.env.VERCEL_PREVIEW_ORIGINS]
    .flatMap((raw) => (raw ? raw.split(',') : []))
    .map((part) => compileOriginWildcardPattern(part))
    .filter((item): item is RegExp => Boolean(item));

  const allowedOrigins = Array.from(
    new Set([
      ...parseAllowedOrigins([
        'https://univexa-2026-two.vercel.app',
        'https://univexa-2026-hajiras-projects-2bc34f9f.vercel.app',
        process.env.APP_URL,
        process.env.ALLOWED_ORIGINS,
        process.env.VERCEL_PREVIEW_ORIGINS,
        process.env.RENDER_EXTERNAL_URL,
        ...(!isProd
          ? [
              'http://localhost:3000',
              'http://127.0.0.1:3000',
              'http://localhost:5173',
              'http://127.0.0.1:5173',
            ]
          : []),
      ]),
      ...(options.extraAllowedOrigins ?? [])
        .map((item) => normalizeOrigin(item))
        .filter((item): item is string => Boolean(item)),
    ])
  );

  const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
      // Allow server-to-server / curl / Render health checks with no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }

      const normalized = normalizeOrigin(origin);
      if (
        normalized &&
        (allowedOrigins.includes(normalized) ||
          isExplicitlyApprovedPreviewOrigin(normalized, previewWildcardPatterns))
      ) {
        callback(null, true);
        return;
      }

      if (!isProd && normalized) {
        try {
          const parsed = new URL(normalized);
          if (
            parsed.hostname === 'localhost' ||
            parsed.hostname === '127.0.0.1' ||
            parsed.hostname.endsWith('.run.app')
          ) {
            callback(null, true);
            return;
          }
        } catch {
          // Reject invalid origin below
        }
      }

      callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'apikey', 'x-client-info'],
    credentials: false,
    optionsSuccessStatus: 204,
  };

  // Mount CORS and preflight handling before all body parsers, rate limiters, and routes
  // so both normal and error responses carry matching CORS headers for allowed origins.
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '10mb' }));
  app.use('/api', apiRateLimiter);

  // Health aliases for Render / uptime monitors
  app.get('/api/health', (_req, res) => {
    res.redirect(307, '/api/public/health');
  });

  // Public directory aliases (in addition to /api/public/*)
  app.get('/api/colleges', (req, res, next) => {
    req.url = '/colleges';
    publicRoutes(req, res, next);
  });
  app.get('/api/settings', (req, res, next) => {
    req.url = '/settings';
    publicRoutes(req, res, next);
  });

  // Modular API routes
  app.use('/api/public', publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/college', collegeRoutes);
  app.use('/api/student', studentRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/materials', materialsRoutes);
  app.use('/api/community', communityRoutes);
  app.use('/api/projects', projectsRoutes);
  app.use('/api/events', eventsRoutes);
  app.use('/api/placements', placementsRoutes);
  app.use('/api', careerRoutes);
  app.use('/api', notificationsRoutes);

  // JSON 404 for unknown API paths
  app.use('/api/*', (req, res) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
      code: 'NOT_FOUND',
    });
  });

  // Global error handler
  app.use(errorHandler);

  if (enableVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(projectRoot, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(indexPath);
      });
    } else {
      app.get('/', (_req, res) => {
        res.json({
          ok: true,
          service: 'univexa-api',
          health: '/api/public/health',
        });
      });
      app.get('*', (_req, res) => {
        res.status(404).json({
          error: 'Route not found on Univexa API server.',
          code: 'NOT_FOUND',
        });
      });
    }
  }

  return app;
}
