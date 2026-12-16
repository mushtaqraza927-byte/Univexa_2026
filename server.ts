import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { errorHandler } from './server/middleware/errorHandler.ts';
import { apiRateLimiter } from './server/middleware/rateLimiter.ts';
import adminRoutes from './server/routes/admin.routes.ts';
import authRoutes from './server/routes/auth.routes.ts';
import careerRoutes from './server/routes/career.routes.ts';
import collegeRoutes from './server/routes/college.routes.ts';
import communityRoutes from './server/routes/community.routes.ts';
import eventsRoutes from './server/routes/events.routes.ts';
import materialsRoutes from './server/routes/materials.routes.ts';
import notificationsRoutes from './server/routes/notifications.routes.ts';
import placementsRoutes from './server/routes/placements.routes.ts';
import projectsRoutes from './server/routes/projects.routes.ts';
import publicRoutes from './server/routes/public.routes.ts';
import staffRoutes from './server/routes/staff.routes.ts';
import studentRoutes from './server/routes/student.routes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);

  // Security headers compatible with Vite / AI Studio iframe embedding
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  const parseOrigins = (raw?: string): string[] =>
    (raw ?? '')
      .split(',')
      .map((item) => item.trim().replace(/\/+$/, ''))
      .filter(Boolean);

  const allowedOrigins = Array.from(
    new Set([
      'https://univexa-2026-two.vercel.app',
      ...parseOrigins(process.env.APP_URL),
      ...parseOrigins(process.env.ALLOWED_ORIGINS),
      ...parseOrigins(process.env.RENDER_EXTERNAL_URL),
      ...(!isProd
        ? [
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'http://localhost:5173',
            'http://127.0.0.1:5173',
          ]
        : []),
    ])
  );

  const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalizedOrigin = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.includes(normalizedOrigin)) {
        callback(null, true);
        return;
      }
      if (!isProd) {
        try {
          const parsed = new URL(normalizedOrigin);
          if (
            parsed.hostname === 'localhost' ||
            parsed.hostname === '127.0.0.1' ||
            parsed.hostname.endsWith('.run.app')
          ) {
            callback(null, true);
            return;
          }
        } catch {
          // Invalid Origin header; reject below
        }
      }
      callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '10mb' }));
  app.use('/api', apiRateLimiter);

  // Health alias for Render / external monitors
  app.get('/api/health', (_req, res) => {
    res.redirect(307, '/api/public/health');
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

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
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

  app.listen(port, '0.0.0.0', () => {
    console.log(`Univexa server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
