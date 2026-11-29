import express from 'express';
import { createRoom, joinRoom, setModel, setSettings, setReady, setTactic, askRematch, leaveRoom, listen } from '../lib/rooms.js';

const router = express.Router();

// Every action answers { ok } or { error }; the room's state itself arrives on the event stream.
const act = (fn) => (req, res) => {
  try { res.json({ ok: true, ...fn(req) }); }
  catch (err) { res.status(err.status || 400).json({ error: err.message }); }
};

router.post('/', act((req) => createRoom(req.body?.name)));
router.post('/:code/join', act((req) => joinRoom(req.params.code, req.body?.name)));
router.post('/:code/model', act((req) => setModel(req.params.code, req.body?.token, req.body?.spec)));
router.post('/:code/settings', act((req) => setSettings(req.params.code, req.body?.token, req.body ?? {})));
router.post('/:code/ready', act((req) => setReady(req.params.code, req.body?.token, req.body?.ready)));
router.post('/:code/tactic', act((req) => setTactic(req.params.code, req.body?.token, req.body?.tactic)));
router.post('/:code/rematch', act((req) => askRematch(req.params.code, req.body?.token)));
router.post('/:code/leave', act((req) => leaveRoom(req.params.code, req.body?.token)));

// The room's public event stream (state, round, end, error, closed). It carries nothing private, so it needs no token.
router.get('/:code/events', (req, res) => {
  let off;
  try {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.flushHeaders();
    off = listen(req.params.code, (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
  } catch (err) {
    res.write(`event: closed\ndata: ${JSON.stringify({ error: err.message })}\n\n`);
    return res.end();
  }
  const beat = setInterval(() => res.write(': keep-alive\n\n'), 25_000);
  req.on('close', () => { clearInterval(beat); off(); });
});

export default router;
