import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import battleRouter from './routes/battle.js';
import modelRouter from './routes/model.js';
import roomRouter from './routes/room.js';
import pvpRouter from './routes/pvp.js';
import { corsOptions } from './lib/cors.js';

if (process.argv.includes('--local-cli')) process.env.LOCAL_CLI = '1';
const app = express();
const PORT = process.env.API_PORT || process.env.PORT || 8787;

app.use(cors(corsOptions));
app.use('/api/pvp', pvpRouter);
app.use(express.json());

// 1v1 rooms are chatty (ready, tactic picks, an event stream), so they get their own, looser limit.
app.use('/api/room', rateLimit({ windowMs: 60_000, max: 240, standardHeaders: true, legacyHeaders: false }), roomRouter);

// Cost / abuse guardrail: cap battles per IP.
const limiter = rateLimit({ windowMs: 60_000, max: 20, standardHeaders: true, legacyHeaders: false });
app.use('/api', limiter);

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/battle', battleRouter);
app.use('/api/model', modelRouter);

const server = app.listen(PORT, () => {
  console.log(`Cogimon server on http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the existing process or start with API_PORT=<free-port> npm run dev.`);
    process.exit(1);
  }

  throw err;
});
