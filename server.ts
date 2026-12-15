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

  const allowedOrigins = [
    process.env.APP_URL,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ].filter(Boolean) as string[];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || !isProd) {
          callback(null, true);
          return;
        }
        callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use('/api', apiRateLimiter);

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
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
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
