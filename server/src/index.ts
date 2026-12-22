import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from './db/index.js';
import { apiRouter } from './routes/api.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

// Ensure DB initializes & seeds immediately on server boot
getDb();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api', apiRouter);

// Serve built frontend in production
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[ClassRescue API Error]', err);
  res.status(500).json({ error: 'Unexpected server error.' });
});

app.listen(PORT, () => {
  console.log(`ClassRescue API server running at http://localhost:${PORT}`);
});
