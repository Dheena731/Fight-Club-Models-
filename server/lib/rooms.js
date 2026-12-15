import { randomUUID, randomInt } from 'node:crypto';
import { buildPrompt } from '../../shared/prompts.js';
import { resolveFighter } from '../../shared/resolveFighter.js';
import { MODES } from '../../shared/fighters.js';
import { sanitizeForNextModel } from './sanitize.js';
import { safeCall } from './battle.js';
import { judgeRoomRound } from '../routes/judge.js';
import { assertSafeFighterEndpoint } from './safeEndpoint.js';

// 1v1 rooms. Two players join by invite code, each brings a model, the game's own judge scores every round.
// Rooms live in memory: a restart drops them. A player's fighter spec (with its API key) stays on the seat for the
// life of the room and is never sent to anyone: see publicState().
// shortcut: in-memory rooms on one process; move to a store (and sticky sessions) before running more than one server.

// Each round both players secretly coach their model with a tactic. Tactics beat each other in a ring, and reading
// the opponent right is worth points on top of the judge's score.
export const TACTICS = {
  savage: { id: 'savage', name: 'Savage', beats: 'clever', hint: 'One brutal, direct burn.', prompt: 'Go for the jugular: your single most brutal, direct burn.' },
  clever: { id: 'clever', name: 'Clever', beats: 'counter', hint: 'Wordplay and a twist.', prompt: 'Win on wordplay: a pun, a double meaning or an unexpected twist.' },
  counter: { id: 'counter', name: 'Counter', beats: 'savage', hint: 'Flip their own words.', prompt: 'Turn their own words against them: quote or flip what they just said.' },
};
export const publicTactics = () => Object.values(TACTICS).map(({ id, name, beats, hint }) => ({ id, name, beats, hint }));

const START_HP = 100, CLASH_BONUS = 4, HOT_STREAK = 2, HOT_MULT = 1.25, MAX_DAMAGE = 45;
const PICK_TIMEOUT_MS = 90_000, ROOM_TTL_MS = 60 * 60_000, MAX_ROOMS = 200;
const ROUND_CHOICES = [1, 3, 5], ALT_COLOR = '#8B5CF6';
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';               // no 0/O, 1/I/L
const OPENING_LINE = 'The bell rings. Open with your best shot.';
const other = (s) => (s === 'a' ? 'b' : 'a');

const rooms = new Map();
const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });
const cleanName = (name) => String(name ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) || 'Player';
const newSeat = (name) => ({ token: randomUUID(), name: cleanName(name), fighter: null, ready: false, tactic: null, rematch: false });

// who read the other right: 'a', 'b' or null
export function clashWinner(a, b) { return TACTICS[a].beats === b ? 'a' : TACTICS[b].beats === a ? 'b' : null; }
// the loser's damage for a round won by `margin` points; `hot` when the winner is on a streak
export function roundDamage(margin, hot) { return Math.min(MAX_DAMAGE, Math.round((Math.round(Math.abs(margin) * 2.2) + 6) * (hot ? HOT_MULT : 1))); }

function sweep() { const now = Date.now(); for (const [code, r] of rooms) if (now - r.touched > ROOM_TTL_MS) rooms.delete(code); }
function emit(room, event, data) { room.touched = Date.now(); for (const fn of room.listeners) fn(event, data); }
const pushState = (room) => emit(room, 'state', publicState(room));

// What everyone may see. No tokens, no specs, no keys; a tactic shows only as "picked" until the round resolves.
export function publicState(room) {
  const seat = (s) => {
    const p = room.seats[s];
    if (!p) return null;
    const f = p.fighter, clash = s === 'b' && f && room.seats.a?.fighter?.color === f.color;
    return { name: p.name, model: f?.name ?? null, creature: f ? (f.source === 'builtin' ? f.id : f.provider) : null, color: f ? (clash ? ALT_COLOR : f.color) : null,
      ready: p.ready, picked: Boolean(p.tactic), rematch: p.rematch };
  };
  return { code: room.code, phase: room.phase, mode: room.mode, rounds: room.rounds, round: room.round, hp: { ...room.hp }, seats: { a: seat('a'), b: seat('b') } };
}

export function createRoom(name) {
  sweep();
  if (rooms.size >= MAX_ROOMS) throw fail('The arena is full. Try again in a few minutes.', 503);
  let code;
  do { code = Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join(''); } while (rooms.has(code));
  const room = { code, seats: { a: newSeat(name), b: null }, mode: 'roast', rounds: 3, phase: 'lobby', round: 0, hp: { a: START_HP, b: START_HP },
    listeners: new Set(), touched: Date.now(), picks: null, quit: null };
  rooms.set(code, room);
  return { code, seat: 'a', token: room.seats.a.token };
}
export function getRoom(code) {
  const room = rooms.get(String(code ?? '').toUpperCase());
  if (!room) throw fail('No match with that code.', 404);
  return room;
}
export function joinRoom(code, name) {
  const room = getRoom(code);
  if (room.seats.b) throw fail('That match already has two players.', 409);
  room.seats.b = newSeat(name);
  pushState(room);
  return { code: room.code, seat: 'b', token: room.seats.b.token };
}
function auth(code, token) {
  const room = getRoom(code), s = ['a', 'b'].find((k) => room.seats[k] && room.seats[k].token === token);
  if (!s) throw fail('You are not in this match.', 403);
  return { room, s, me: room.seats[s] };
}
const inLobby = (room) => { if (room.phase !== 'lobby') throw fail('The match has already started.', 409); };

// Bring your model: a built-in { id, apiKey } or a custom { provider, model, apiKey, baseURL? }.
export function setModel(code, token, spec) {
  const { room, me } = auth(code, token);
  inLobby(room);
  const fighter = resolveFighter(spec);
  assertSafeFighterEndpoint(fighter);
  me.fighter = fighter;
  me.ready = false;
  pushState(room);
}
export function setSettings(code, token, { mode, rounds }) {
  const { room, s } = auth(code, token);
  inLobby(room);
  if (s !== 'a') throw fail('Only the host sets the rules.', 403);
  if (mode !== undefined) { if (!MODES[mode]) throw fail('Unknown mode.'); room.mode = mode; }
  if (rounds !== undefined) { if (!ROUND_CHOICES.includes(rounds)) throw fail('Rounds must be 1, 3 or 5.'); room.rounds = rounds; }
  pushState(room);
}
export function setReady(code, token, ready) {
  const { room, me } = auth(code, token);
  inLobby(room);
  if (!me.fighter) throw fail('Bring a model first.');
  me.ready = Boolean(ready);
  pushState(room);
  const { a, b } = room.seats;
  if (a?.ready && b?.ready) runMatch(room).catch((err) => { room.phase = 'lobby'; a.ready = b.ready = false; emit(room, 'error', { error: err.message }); pushState(room); });
}
export function setTactic(code, token, tactic) {
  const { room, me } = auth(code, token);
  if (room.phase !== 'pick') throw fail('Not picking right now.', 409);
  if (!TACTICS[tactic]) throw fail('Unknown tactic.');
  me.tactic = tactic;
  pushState(room);
  if (room.seats.a.tactic && room.seats.b.tactic) room.picks?.();
}
export function askRematch(code, token) {
  const { room, me } = auth(code, token);
  if (room.phase !== 'done') throw fail('The match is not over.', 409);
  me.rematch = true;
  const { a, b } = room.seats;
  if (a.rematch && b?.rematch) { room.phase = 'lobby'; room.round = 0; room.hp = { a: START_HP, b: START_HP }; a.rematch = b.rematch = a.ready = b.ready = false; }
  pushState(room);
}
// Leaving the lobby frees the seat (the host leaving closes the room). Leaving a fight forfeits it.
export function leaveRoom(code, token) {
  const { room, s } = auth(code, token);
  if (room.phase === 'pick' || room.phase === 'fighting') { room.quit = s; room.picks?.(); return; }
  if (s === 'a') { rooms.delete(room.code); emit(room, 'closed', {}); return; }
  room.seats.b = null; room.seats.a.ready = room.seats.a.rematch = false; room.phase = 'lobby';
  pushState(room);
}
export function listen(code, fn) {
  const room = getRoom(code);
  room.listeners.add(fn);
  fn('state', publicState(room));
  return () => room.listeners.delete(fn);
}

function waitForPicks(room) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, PICK_TIMEOUT_MS);
    room.picks = () => { clearTimeout(timer); resolve(); };
  }).then(() => {
    room.picks = null;
    const ids = Object.keys(TACTICS);
    for (const p of Object.values(room.seats)) p.tactic ??= ids[randomInt(ids.length)];      // a player who never picked gets one at random
  });
}

async function runMatch(room) {
  const { a, b } = room.seats, seats = room.seats;
  room.hp = { a: START_HP, b: START_HP }; room.quit = null;
  let last = OPENING_LINE, streak = { s: null, n: 0 };

  const say = (s, r, heard) => {
    const system = `${buildPrompt(room.mode, { self: seats[s].fighter, opponent: seats[other(s)].fighter, round: r })}\nYour coach's call for this round: ${TACTICS[seats[s].tactic].prompt}`;
    return safeCall(seats[s].fighter, system, heard);
  };

  for (let r = 1; r <= room.rounds && !room.quit; r++) {
    room.round = r; room.phase = 'pick'; a.tactic = b.tactic = null;
    pushState(room);
    await waitForPicks(room);
    if (room.quit) break;
    room.phase = 'fighting';
    pushState(room);

    const first = r % 2 ? 'a' : 'b', second = other(first), turn = {};      // the opener alternates, so neither side always gets the last word
    turn[first] = await say(first, r, last);
    turn[second] = await say(second, r, sanitizeForNextModel(turn[first].text) || last);
    const score = await judgeRoomRound({ a: a.fighter, b: b.fighter, mode: room.mode, turnA: turn.a.text, turnB: turn.b.text });

    const clash = clashWinner(a.tactic, b.tactic), total = { ...score.total };
    if (clash) total[clash] += CLASH_BONUS;
    const margin = total.a - total.b, winner = margin > 0 ? 'a' : margin < 0 ? 'b' : null;
    streak = winner && winner === streak.s ? { s: winner, n: streak.n + 1 } : { s: winner, n: winner ? 1 : 0 };
    const hot = streak.n >= HOT_STREAK, damage = winner ? roundDamage(margin, hot) : 0;
    if (winner) room.hp[other(winner)] = Math.max(0, room.hp[other(winner)] - damage);

    emit(room, 'round', { round: r, first, a: { text: turn.a.text, tactic: a.tactic }, b: { text: turn.b.text, tactic: b.tactic },
      total, rationale: score.rationale, clash, clashBonus: CLASH_BONUS, winner, hot, damage, hp: { ...room.hp } });
    last = sanitizeForNextModel(turn[second].text) || last;
    if (room.hp.a === 0 || room.hp.b === 0) break;
  }

  if (room.quit) room.hp[room.quit] = 0;                             // a forfeit
  room.phase = 'done'; a.ready = b.ready = false;
  emit(room, 'end', { winner: room.hp.a === room.hp.b ? null : room.hp.a > room.hp.b ? 'a' : 'b', ko: room.hp.a === 0 || room.hp.b === 0, forfeit: room.quit, hp: { ...room.hp } });
  pushState(room);
}
