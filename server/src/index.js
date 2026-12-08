import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirnameSrc = path.dirname(__filename);

// Load .env from project root
dotenv.config({ path: path.resolve(__dirnameSrc, '../../.env') });

import { pipelineRouter } from './routes/pipeline.js';

const app = express();
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '127.0.0.1';

app.use(express.json());

// Serve generated videos as static files
app.use('/output', express.static(path.join(__dirnameSrc, '../output')));

// Pipeline API
app.use('/api', pipelineRouter);
app.use(express.static(path.resolve(__dirnameSrc, '../../client/dist')));

app.listen(PORT, HOST, () => {
  console.log(`\nClipfuse server`);
  console.log(`   Listening on ${HOST}:${PORT}`);
  console.log(`   Wan2GP: ${process.env.WAN2GP_API_URL ? 'configured' : 'missing'}`);
  console.log(`   Model:  ${process.env.WAN2GP_MODEL || 'ltx23_distilled_q6'}`);
  console.log(`   Gemini: ${process.env.GEMINI_API_KEY ? '✅ configured' : '❌ missing'}\n`);
});
