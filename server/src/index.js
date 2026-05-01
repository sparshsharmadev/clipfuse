import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirnameSrc = path.dirname(__filename);

// Load .env from project root
dotenv.config({ path: path.resolve(__dirnameSrc, '../../.env') });

import { pipelineRouter } from './routes/pipeline.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Serve generated videos as static files
app.use('/output', express.static(path.join(__dirnameSrc, '../output')));

// Pipeline API
app.use('/api', pipelineRouter);

app.listen(PORT, () => {
  console.log(`\n🚀 AI Video Pipeline Server`);
  console.log(`   http://localhost:${PORT}`);
  console.log(`   Wan2GP: ${process.env.WAN2GP_API_URL}`);
  console.log(`   Model:  ${process.env.WAN2GP_MODEL || 'ltx23_distilled_q6'}`);
  console.log(`   Gemini: ${process.env.GEMINI_API_KEY ? '✅ configured' : '❌ missing'}\n`);
});
