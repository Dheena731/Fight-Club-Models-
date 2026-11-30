// The 1v1 game's HTML layer over the world: create or join a match by code, bring your model, coach it each
// round, and watch the server's rounds play out from your own side of the island.
// Text has to be HTML (names, speech, typing a key); everything else is the world in game.js.
import { getMeta } from '../lib/api';
import { loadKeys, saveKeys } from '../lib/keys';
import { CREATURES, FIGHTER_CREATURE } from '../components/creatures/pixelData';
import * as sfx from '../lib/sfx';
import * as world from './game';

const $ = (id) => document.getElementById(id);
const h = (tag, props, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids.flat().filter((k) => k != null && k !== false)); return el; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const idle = async () => { while (world.busy()) await sleep(100); };
const other = (s) => (s === 'a' ? 'b' : 'a');
const BASE = import.meta.env.VITE_API_URL || '';
const CRIT = 22, PICK_SECONDS = 15, EMPTY = '#8a8f98';

// ---------------------------------------------------------------- what persists: your seat (this tab), your record (this browser)
const store = (area, key) => ({ get: () => { try { return JSON.parse(area.getItem(key)); } catch { return null; } }, set: (v) => (v ? area.setItem(key, JSON.stringify(v)) : area.removeItem(key)) });
const seatStore = store(sessionStorage, 'aba:seat'), profileStore = store(localStorage, 'aba:profile');
const profile = { name: '', xp: 0, wins: 0, losses: 0, streak: 0, best: 0, ...profileStore.get() };
const XP_PER_LEVEL = 150, TITLES = [[15, 'Legend'], [10, 'Champion'], [6, 'Brawler'], [3, 'Contender'], [1, 'Rookie']];
const level = () => Math.floor(profile.xp / XP_PER_LEVEL) + 1;
const rank = () => `Lv ${level()} ${TITLES.find(([n]) => level() >= n)[1]}`;
const record = () => `${profile.wins}W ${profile.losses}L` + (profile.streak > 1 ? ` · ${profile.streak} win streak` : '');
const xpBar = () => h('div', { className: 'xp', title: `${profile.xp % XP_PER_LEVEL} / ${XP_PER_LEVEL} XP` }, h('i', { style: `width:${(profile.xp % XP_PER_LEVEL) / XP_PER_LEVEL * 100}%` }));

const S = { meta: null, me: seatStore.get(), room: null, error: null, offline: false, playing: false, result: null, roundsWon: 0, pickRound: 0, deadline: 0, myTactic: null,
  form: { pick: null, provider: 'openrouter', model: '', key: '' }, join: new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '' };
let chain = Promise.resolve(), streamStop = null;
const seat = (s) => S.room?.seats[s];
const mine = () => S.me.seat, theirs = () => other(S.me.seat);

async function post(path, body = {}) {
  const res = await fetch(`${BASE}/api/room${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Server error');
  return data;
}
const act = (fn) => async () => { try { S.error = null; await fn(); } catch (err) { S.error = err.message; } render(); };      // a button: run it, show what went wrong
const send = (path, body) => post(`/${S.me.code}/${path}`, { token: S.me.token, ...body });

// A fighter's face: its pixel creature drawn small and crisp.
function portrait(id, size) {
  const c = CREATURES[FIGHTER_CREATURE[id]] ?? CREATURES.robot, cols = Math.max(...c.px.map((r) => r.length));
  const cv = h('canvas', { width: cols, height: c.px.length, className: 'face' }), g = cv.getContext('2d');
  c.px.forEach((row, y) => [...row].forEach((ch, x) => { if (c.pal[ch]) { g.fillStyle = c.pal[ch]; g.fillRect(x, y, 1, 1); } }));
  cv.style.height = size + 'px';
  return cv;
}
const label = (s) => { const p = seat(s); return p ? p.name + (p.model ? ` · ${p.model}` : '') : ''; };

// ---------------------------------------------------------------- top: you on the left, your opponent on the right
let lastHp = null;
function bars() {
  const el = $('bars');
  el.hidden = !S.room;
  if (!S.room) return;
  const st = world.state(), r = S.room;
  el.replaceChildren(
    ...[mine(), theirs()].map((s, i) => {
      const f = st.find((x) => x.s === s), p = seat(s);
      return h('div', { className: 'bar ' + 'ab'[i] }, portrait(p?.creature ?? 'custom', 40),
        h('div', { className: 'meter' }, h('div', { className: 'name', textContent: p ? `${i ? '' : 'You · '}${label(s)}` : 'Waiting for opponent' }),
          h('div', { className: 'track' }, h('div', { className: 'fill', style: `width:${f.hp}%;background:${f.color}` }))),
        h('div', { className: 'hp', textContent: String(f.hp) }));
    }),
    h('div', { className: 'badge', textContent: r.round && r.phase !== 'lobby' ? `Round ${r.round}/${r.rounds}` : 'VS' }));
}
world.subscribe(() => {
  const st = world.state();
  if (lastHp && S.playing) st.forEach((f, i) => {                    // a hit just landed: sound, and the number over the fighter's head
    const lost = lastHp[i] - f.hp;
    if (lost <= 0) return;
    const crit = lost >= CRIT || f.hp === 0, p = world.anchor(f.s);
    sfx.punch(crit); if (lost >= CRIT) sfx.crowd(f.hp === 0);
    const el = h('div', { className: 'dmg' + (crit ? ' crit' : ''), textContent: (crit ? 'Critical! ' : '') + `-${lost}`, style: `left:${p.x}px;top:${p.y}px` });
    document.body.append(el);
    setTimeout(() => el.remove(), 1300);
  });
  lastHp = st.map((f) => f.hp);
  bars();
});
function announce(text, sub, ms = 1400) {
  const el = $('announce');
  el.replaceChildren(h('div', { textContent: text }), sub && h('small', { textContent: sub }));
  el.hidden = false;
  setTimeout(() => { el.hidden = true; }, ms);
}

// ---------------------------------------------------------------- the dialogue box: one speaker, typed out a page at a time
const talk = $('talk'), emote = $('emote');
let poke = () => {}, speaker = null;
talk.onclick = () => poke();
addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !talk.hidden && e.target === document.body) { e.preventDefault(); poke(); } });
(function follow() {                                               // the "…" above whoever is talking
  if (speaker) { const p = world.anchor(speaker); emote.style.transform = `translate(${p.x - 20}px, ${p.y - 44}px)`; }
  requestAnimationFrame(follow);
})();
function pages(text, max = 130) {                                   // whole sentences per page where they fit, words where they do not
  const out = [];
  let cur = '';
  for (const part of text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…]["')\]]?)\s+/)) {
    for (const word of part.length > max ? part.split(' ') : [part]) {
      if (cur && (cur + ' ' + word).length > max) { out.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word;
    }
  }
  if (cur) out.push(cur);
  return out;
}
async function speak(s, text) {
  const p = seat(s), line = $('line'), more = $('more');
  speaker = s; world.focus(s);
  talk.className = 'talk ' + (s === mine() ? 'a' : 'b'); talk.style.setProperty('--team', p.color || EMPTY); talk.hidden = false; emote.hidden = false;
  $('who').textContent = label(s); $('mug').replaceChildren(portrait(p.creature, 72));
  for (const page of pages(text)) {
    let hurry = false; poke = () => { hurry = true; }; more.hidden = true;
    for (let i = 1; i <= page.length && S.room; i++) {              // typed out; a press finishes the page
      line.textContent = page.slice(0, i);
      if (!hurry) { if (i % 3 === 0) sfx.tick(); await sleep(20); }
    }
    more.hidden = false;
    await new Promise((r) => { const t = setTimeout(r, 900 + page.length * 14); poke = () => { clearTimeout(t); r(); }; });      // time to read; a press moves on
    if (!S.room) break;
  }
  talk.hidden = true; emote.hidden = true; speaker = null; poke = () => {};
}
function quiet() { talk.hidden = true; emote.hidden = true; speaker = null; world.focus(null); }

// ---------------------------------------------------------------- the panel
const chip = (text, on, onclick, face) => h('button', { className: 'chip' + (on ? ' on' : ''), onclick, ariaPressed: String(on) }, face, text);
const tactic = (id) => S.meta.tactics.find((t) => t.id === id);

function title() {
  const go = (fn) => act(async () => {
    profile.name = $('name').value.trim(); profileStore.set(profile);
    S.me = await fn(); seatStore.set(S.me); history.replaceState(null, '', location.pathname); connect();
  });
  return [
    h('h1', { className: 'logo', textContent: 'Lab Wars' }),
    h('p', { className: 'sub', textContent: 'Bring your model. Coach it. Break their castle.' }),
    h('div', { className: 'row' }, h('input', { id: 'name', type: 'text', value: profile.name, placeholder: 'Your name', maxLength: 16, ariaLabel: 'Your name', autocomplete: 'nickname' })),
    h('button', { className: 'go', textContent: 'Create match', onclick: go(() => post('', { name: $('name').value })) }),
    h('div', { className: 'row' },
      h('input', { id: 'code', type: 'text', value: S.join, placeholder: 'Invite code', maxLength: 5, ariaLabel: 'Invite code', autocapitalize: 'characters', oninput: (e) => { S.join = e.target.value.toUpperCase(); } }),
      h('button', { textContent: 'Join', onclick: go(() => post(`/${S.join}/join`, { name: $('name').value })) })),
    h('p', { className: 'sub', textContent: `${rank()} · ${record()}` }), xpBar(),
  ];
}

function lobby() {
  const r = S.room, me = seat(mine()), opp = seat(theirs()), F = S.form, host = mine() === 'a';
  F.pick ??= S.meta.fighters[0].id;
  const builtin = S.meta.fighters.find((f) => f.id === F.pick), provider = S.meta.providers.find((p) => p.id === (builtin ? builtin.provider : F.provider));
  const keyless = S.meta.localCli || provider?.keyless, saved = loadKeys()[provider?.id] ?? '';
  const card = (p, who) => h('div', { className: 'seat' + (p?.ready ? ' ready' : '') }, p ? portrait(p.creature ?? 'custom', 36) : null,
    h('div', {}, h('b', { textContent: p ? `${who} · ${p.name}` : who }), p ? `${p.model ?? 'No model yet'} · ${p.ready ? 'Ready' : 'Not ready'}` : 'Waiting to join…'));
  const lockIn = act(async () => {
    const apiKey = keyless ? undefined : (F.key || saved);
    await send('model', { spec: builtin ? { id: builtin.id, apiKey } : { name: F.model, provider: F.provider, model: F.model, apiKey } });
    if (apiKey) saveKeys({ ...loadKeys(), [provider.id]: apiKey });   // remembered in this browser only, like the classic screen
  });
  return [
    h('div', { className: 'row' }, h('span', { className: 'label', textContent: 'Code' }), h('span', { className: 'code', textContent: r.code }),
      h('button', { textContent: S.copied ? 'Copied' : 'Copy invite', onclick: act(async () => { await navigator.clipboard.writeText(`${location.origin}${location.pathname}?room=${r.code}`); S.copied = true; }) })),
    h('div', { className: 'seats' }, card(me, 'You'), card(opp, 'Opponent')),
    S.meta.localCli && h('p', { className: 'note', textContent: 'Local CLI test mode: every model and the judge is played by the claude CLI.' }),
    !me.ready && [
      h('div', { className: 'row' }, h('span', { className: 'label', textContent: 'Model' }),
        ...S.meta.fighters.map((f) => chip(f.name, F.pick === f.id, () => { F.pick = f.id; F.key = ''; render(); }, portrait(f.id, 24))),
        chip('Custom', F.pick === 'custom', () => { F.pick = 'custom'; F.key = ''; render(); })),
      F.pick === 'custom' && h('div', { className: 'row' },
        h('select', { id: 'provider', ariaLabel: 'Provider', onchange: (e) => { F.provider = e.target.value; F.key = ''; render(); } }, ...S.meta.providers.map((p) => h('option', { value: p.id, textContent: p.name, selected: p.id === F.provider }))),
        h('input', { id: 'model', type: 'text', value: F.model, placeholder: provider?.sampleModels?.[0] ?? 'model id', ariaLabel: 'Model id', oninput: (e) => { F.model = e.target.value; } })),
      h('div', { className: 'row' },
        !keyless && h('input', { id: 'key', type: 'password', value: F.key, placeholder: saved ? 'Saved key will be used' : `${provider?.name ?? 'Provider'} API key`, ariaLabel: 'API key', autocomplete: 'off', oninput: (e) => { F.key = e.target.value; } }),
        h('button', { textContent: me.model ? 'Change model' : 'Lock in model', onclick: lockIn })),
    ],
    host ? [
      h('div', { className: 'row' }, h('span', { className: 'label', textContent: 'Mode' }), ...S.meta.modes.map((m) => chip(m.name, r.mode === m.id, act(() => send('settings', { mode: m.id }))))),
      h('div', { className: 'row' }, h('span', { className: 'label', textContent: 'Rounds' }), ...[1, 3, 5].map((n) => chip(String(n), r.rounds === n, act(() => send('settings', { rounds: n }))))),
    ] : h('p', { className: 'sub', textContent: `${S.meta.modes.find((m) => m.id === r.mode)?.name} · ${r.rounds} ${r.rounds === 1 ? 'round' : 'rounds'} (the host sets the rules)` }),
    h('button', { className: 'go', disabled: !me.model, textContent: !me.model ? 'Lock in a model first' : me.ready ? 'Not ready' : 'Ready', onclick: act(() => send('ready', { ready: !me.ready })) }),
    h('p', { className: 'sub', textContent: !opp ? 'Share the code. The fight starts when you are both ready.' : !opp.model ? `${opp.name} is choosing a model.` : opp.ready ? `${opp.name} is ready.` : `${opp.name} is not ready yet.` }),
  ];
}

function picking() {
  const r = S.room, opp = seat(theirs());
  const choose = (id) => act(async () => { S.myTactic = id; await send('tactic', { tactic: id }); });
  if (S.pickRound !== r.round) {                                    // a new pick: start the clock; out of time picks at random
    S.pickRound = r.round; S.myTactic = null; S.deadline = Date.now() + PICK_SECONDS * 1000;
    const tick = setInterval(() => {
      const left = S.deadline - Date.now(), bar = $('clock');
      if (S.room?.phase !== 'pick' || S.room.round !== r.round || S.myTactic) return clearInterval(tick);
      if (bar) bar.style.width = `${Math.max(0, left) / (PICK_SECONDS * 10)}%`;
      if (left <= 0) { clearInterval(tick); choose(S.meta.tactics[Math.floor(Math.random() * S.meta.tactics.length)].id)(); }
    }, 200);
  }
  return [
    h('h1', { textContent: `Round ${r.round}: coach your model` }),
    h('div', { className: 'tactics' }, ...S.meta.tactics.map((t) => h('button', { className: 'tactic' + (S.myTactic === t.id ? ' on' : ''), disabled: Boolean(S.myTactic), onclick: choose(t.id) },
      h('b', { textContent: t.name }), t.hint, h('span', { textContent: `Beats ${tactic(t.beats).name}` })))),
    S.myTactic ? h('p', { textContent: `Locked in. ${opp.picked ? 'Both picked.' : `Waiting for ${opp.name}…`}` })
      : [h('div', { className: 'timer' }, h('i', { id: 'clock', style: 'width:100%' })), h('p', { className: 'sub', textContent: opp.picked ? `${opp.name} has locked in. Read them right for bonus points.` : 'Read your opponent right for bonus points.' })],
  ];
}

function result() {
  const x = S.result, me = seat(mine()), opp = seat(theirs());
  const how = x.forfeit ? (x.forfeit === mine() ? 'You left the match' : `${opp?.name ?? 'Opponent'} left the match`) : x.ko ? 'by K.O.' : 'on points';
  return [
    h('h1', { textContent: x.winner ? (x.winner === mine() ? 'You win!' : 'You lose') : 'A draw', style: `color:${x.winner === mine() ? 'var(--gold)' : '#fff'}` }),
    h('p', { className: 'sub', textContent: how }),
    h('p', { textContent: `+${x.xp} XP · ${rank()} · ${record()}` }), xpBar(),
    h('div', { className: 'row' },
      h('button', { className: 'go', disabled: me.rematch || !opp, textContent: me.rematch ? `Waiting for ${opp?.name ?? 'opponent'}…` : opp?.rematch ? `${opp.name} wants a rematch!` : 'Rematch', onclick: act(() => send('rematch')) }),
      h('button', { textContent: 'Leave', onclick: leave })),
  ];
}

function render() {
  const p = $('panel'), status = $('status'), r = S.room, focused = document.activeElement?.id;
  $('exit').hidden = !r;
  bars();
  const body = S.offline ? [h('p', { textContent: 'Could not reach the server. Is the API running?' }), h('button', { textContent: 'Retry', onclick: boot })]
    : !S.meta ? [h('p', { textContent: 'Reaching the arena…' })]
      : !r ? title()
        : S.playing ? null
          : r.phase === 'lobby' ? lobby()
            : r.phase === 'pick' ? picking()
              : r.phase === 'done' && S.result ? result() : null;
  status.hidden = Boolean(body) || S.playing || !r;
  status.textContent = r?.phase === 'fighting' ? 'The models are cooking…' : 'The judge is deciding…';
  p.hidden = !body;
  if (!body) return;
  p.replaceChildren(...[S.error && h('p', { className: 'note', textContent: S.error }), ...body].flat().filter(Boolean));      // (replaceChildren would print a null as text)
  if (focused) $(focused)?.focus();                                 // a re-render must not throw you out of the field you are typing in
}

// ---------------------------------------------------------------- the room's event stream
const fighterOf = (p) => p && { id: p.creature ?? 'custom', name: p.name, color: p.color ?? EMPTY };
function applyState(st) {
  const before = S.room;
  S.room = st;
  world.setPov(mine());
  world.setFighters(fighterOf(st.seats.a), fighterOf(st.seats.b));
  if (st.phase === 'pick' && st.round === 1 && before?.phase !== 'pick') {      // the match starts
    S.result = null; S.roundsWon = 0; world.reset();
    sfx.bell(); announce('Round 1', 'Pick your tactic');
  }
  if (st.phase === 'lobby' && before?.phase === 'done') { S.result = null; world.reset(); }      // a rematch was agreed
  render();
}
// A round: the tactics are revealed, each model says its line in close-up, the judge calls it, the winner throws.
async function playRound(r) {
  const me = mine(), them = theirs();
  S.playing = true; render();
  if (r.round > 1) sfx.bell();
  announce(`${tactic(r[me].tactic).name} vs ${tactic(r[them].tactic).name}`, r.clash ? (r.clash === me ? `You read them! +${r.clashBonus}` : `They read you! +${r.clashBonus}`) : 'No edge', 1900);
  await sleep(2000);
  await speak(r.first, r[r.first].text);
  if (S.room) await speak(other(r.first), r[other(r.first)].text);
  if (!S.room) return;
  world.focus(null);
  announce(r.winner ? (r.winner === me ? 'You take the round' : `${seat(them).name} takes it`) : 'Even round', `${r.total[me]} — ${r.total[them]}${r.hot ? ' · On fire!' : ''}`, 1500);
  await sleep(1500);
  if (r.winner) world.fire(r.winner, r.damage, r.hp[other(r.winner)]); else world.setHp(r.hp);
  if (r.winner === me) S.roundsWon++;
  await sleep(300); await idle(); await sleep(1200);                 // the shell lands and the dust settles
  S.playing = false;
}
async function finish(e) {
  await idle();
  world.setHp(e.hp); world.end(e.winner);
  if (e.ko && !e.forfeit) { sfx.ko(); announce('K.O.', null, 2000); }
  const won = e.winner === mine();
  if (e.winner) { profile.streak = won ? profile.streak + 1 : 0; profile[won ? 'wins' : 'losses']++; profile.best = Math.max(profile.best, profile.streak); }
  const xp = 20 + 10 * S.roundsWon + (won ? 40 + Math.min(25, 5 * profile.streak) : 0);      // showing up, rounds won, the win, the streak
  profile.xp += xp; profileStore.set(profile);
  await sleep(2000);
  S.result = { ...e, xp }; render();
}
function toTitle(msg) {
  streamStop?.(); streamStop = null;
  S.me = null; S.room = null; S.result = null; S.playing = false; S.error = msg ?? null; seatStore.set(null);
  chain = Promise.resolve(); quiet(); world.setFighters(null, null); world.reset(); render();
}
const leave = async () => { const me = S.me; toTitle(); try { await post(`/${me.code}/leave`, { token: me.token }); } catch { /* the room is already gone */ } };
$('exit').onclick = leave;

function connect() {
  const me = S.me, ctrl = new AbortController();
  streamStop = () => ctrl.abort();
  const on = { state: applyState, round: playRound, end: finish, error: (d) => { S.error = d.error; render(); }, closed: (d) => toTitle(d.error ?? 'The host closed the match.') };
  (async () => {
    while (S.me === me) {
      try {
        const res = await fetch(`${BASE}/api/room/${me.code}/events`, { signal: ctrl.signal }), reader = res.body.getReader(), dec = new TextDecoder();
        for (let buf = ''; ;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const parts = buf.split('\n\n'); buf = parts.pop();
          for (const part of parts) {
            const ev = part.match(/^event: (\w+)/m)?.[1], data = part.match(/^data: (.+)/m)?.[1];
            if (ev && data && on[ev]) { const d = JSON.parse(data); chain = chain.then(() => S.me === me && on[ev](d)).catch((err) => { S.error = err.message; S.playing = false; render(); }); }
          }
        }
      } catch { /* dropped: try again below */ }
      if (S.me === me) await sleep(2000);
    }
  })();
}

// ---------------------------------------------------------------- start up
const mute = $('mute');
const showMute = () => { const m = sfx.isMuted(); mute.textContent = m ? 'Sound off' : 'Sound on'; mute.ariaPressed = String(!m); };
mute.onclick = () => { sfx.toggleMute(); showMute(); };
showMute();

async function boot() {
  S.offline = false; render();
  try { S.meta = await getMeta(); } catch { S.offline = true; }
  world.setFighters(null, null);
  if (S.meta && S.me) connect();
  render();
}
boot();
