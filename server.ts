import 'dotenv/config';
import { createApp } from './server/app.ts';

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const app = await createApp();

  app.listen(port, '0.0.0.0', () => {
    console.log(`Univexa server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
