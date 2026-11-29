// Lab Wars test battlefield, drawn with the vendored sprite-stack engine (window.Art / window.Engine,
// loaded by world.html from /vendor/sprite-stack-engine, MIT). Everything here is a voxel function: no art files.
import { CREATURES, FIGHTER_CREATURE } from '../components/creatures/pixelData';
import { FIGHTER_COLORS } from '../lib/colors';

const { Art, Engine } = window;
const { hash, noise } = Art;
const W = 320, H = 224, G = 3, TILE = 32, TAU = Math.PI * 2;        // the map: an island with sea all round
const CX = W / 2, CY = H / 2, OX = (W - 256) / 2, OY = (H - 160) / 2;      // the battlefield is laid out in a 256 x 160 box at the middle
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- who fights (the first two of the roster until setFighters)
const q = new URLSearchParams(location.search);
const SIDES = Object.keys(FIGHTER_COLORS).slice(0, 2).map((id, i) => ({ s: 'ab'[i], id, name: id, color: FIGHTER_COLORS[id], kind: FIGHTER_CREATURE[id], dir: i ? -1 : 1, hp: 100 }));
const KINDS = Object.keys(CREATURES);

// ---------------------------------------------------------------- palette
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => clamp(Math.round(parseInt(hex.substr(i, 2), 16) * k), 0, 255).toString(16).padStart(2, '0')).join('');
const pal = new Art.Palette();
Object.entries({
  grass1: '#7cc24a', grass2: '#69b043', grass3: '#93d05a', flowerW: '#fff6dc', flowerY: '#ffd23f', flowerP: '#ff7eb6',
  earth: '#8a6a45', sand: '#ecd9a0', dirt: '#cfa76a', dirt2: '#bb9358', pebble: '#e3cfa2',
  water: '#3fb6d8', water2: '#34a3c9', sea: '#2c9bd0', sea2: '#2790c6', stone1: '#d9d3c4', stone2: '#c6bfae', stone3: '#b0a996', stoneD: '#8e8777',
  trunk: '#7a5230', leaf1: '#4fae45', leaf2: '#3d9a3c', leaf3: '#66c653', leafO1: '#ff9a3c', leafO2: '#f47b2a', leafP1: '#ff9ccb', leafP2: '#f77fb8',
  wood: '#a9773f', wood2: '#8f6233', iron: '#3c4250', iron2: '#555c6c', pole: '#efe9da', canvas: '#f4ecd6', skin: '#f2c9a0', plaster: '#f3ead2', plaster2: '#e6d9b8', timber: '#6b4a2e', tile1: '#d9623b', tile2: '#c4532f',
  rock1: '#b9a184', rock2: '#a58d70', wheat1: '#f0cf5a', wheat2: '#e2bb44', wheat3: '#fbe38a', pine1: '#2f7d4f', pine2: '#256b43',
  smoke: '#8c8f98', smoke2: '#6f727b', debris: '#a39c8c',
}).forEach(([n, c]) => pal.add(n, c));
pal.add('window', '#ffd97a', 0.6);
pal.add('fire', '#ffb13d', 1);
pal.add('fire2', '#ff6a2b', 1);
SIDES.forEach(({ s, color }) => { pal.add('team' + s, color); pal.add('teamD' + s, shade(color, 0.7)); pal.add('teamL' + s, shade(color, 1.25)); });
KINDS.forEach((k) => Object.entries(CREATURES[k].pal).forEach(([ch, c]) => pal.add('cr' + k + ch, c)));

// ---------------------------------------------------------------- the land
const riverX = (y) => CX + 10 * Math.sin((y - OY) * 0.05);
const roadY = (x) => CY + 3 * Math.sin((x - OX) * 0.04);
const coast = (x, y) => Math.min(x, W - 1 - x, y, H - 1 - y) + 26 * noise(x / 40, y / 40, 9) - 13;      // how far inland, with a ragged shore
const FIELDS = [[CX - 36, OY + 30, 0.25], [CX + 36, OY + 130, 0.25], [CX - 32, OY + 131, -0.2], [CX + 32, OY + 29, -0.2]];      // wheat: x, y, turn
function field(x, y) {                                              // inside a field: how far across its rows
  for (const [fx, fy, r] of FIELDS) {
    const dx = x - fx, dy = y - fy, u = dx * Math.cos(r) + dy * Math.sin(r), v = dy * Math.cos(r) - dx * Math.sin(r);
    if (Math.abs(u) < 15 && Math.abs(v) < 10) return v + 40;
  }
  return 0;
}
function land(x, y) {
  const c = coast(x, y), d = Math.abs(x - riverX(y));
  if (c < 22) return { h: c < 15 ? 1 : 2, k: 'water' };             // the sea, shallow by the shore
  if (d < 7) return { h: 2, k: 'water' };
  if (c < 25 || d < 10) return { h: G, k: 'sand' };
  if (Math.abs(y - roadY(x)) < 4.5) return { h: G, k: 'road' };
  const row = field(x, y);
  if (row) return Math.floor(row) % 4 === 0 ? { h: G, k: 'furrow' } : { h: G + 1, k: 'wheat', row };
  const edge = Math.min(y, H - 1 - y) - 28;                         // hills behind the north and south shores
  return { h: G + Math.round((clamp(18 - edge, 0, 18) / 18) * clamp((c - 25) / 8, 0, 1) * 9 * noise(x / 22, y / 22, 3)), k: 'grass' };
}
function tile(tx, ty) {
  const ox = tx * TILE + TILE / 2, oy = ty * TILE + TILE / 2;
  let tall = 1;
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) tall = Math.max(tall, land(tx * TILE + x, ty * TILE + y).h);
  return { name: 'ground' + tx + '_' + ty, w: TILE, h: TILE, layers: tall, pad: 6, ground: true, fn(x, y, z) {
    const gx = Math.floor(ox + x), gy = Math.floor(oy + y), L = land(gx, gy);
    if (z >= L.h) return null;
    if (L.k === 'water') return L.h === 1 ? (noise(gx / 9, gy / 9, 4) < 0.55 ? 'sea' : 'sea2') : noise(gx / 5, gy / 5, 4) < 0.5 ? 'water' : 'water2';
    if (z < L.h - 1) return z >= G ? (hash(gx >> 2, gy >> 2, z) < 0.5 ? 'rock1' : 'rock2') : 'earth';      // hillsides show rock
    if (L.k === 'furrow') return 'earth';
    if (L.k === 'wheat') { const r = hash(gx, gy, 8); return r < 0.12 ? 'wheat3' : Math.floor(L.row / 2) & 1 ? 'wheat1' : 'wheat2'; }
    if (L.k === 'sand') return 'sand';
    if (L.k === 'road') { const r = hash(gx, gy, 5); return r < 0.08 ? 'pebble' : r < 0.55 ? 'dirt' : 'dirt2'; }
    const f = hash(gx, gy, 6), n = noise(gx / 9, gy / 9, 7);
    return f < 0.012 ? 'flowerW' : f < 0.024 ? 'flowerY' : f < 0.034 ? 'flowerP' : n < 0.4 ? 'grass2' : n < 0.7 ? 'grass1' : 'grass3';
  } };
}

// ---------------------------------------------------------------- models
// Sample a model r times finer than the scene's art pixel: smaller voxels, so shapes read rounder and less blocky.
// fn still works in coarse units; z stays a whole layer unless the model is smooth in z (smoothZ).
const fine = (d, r) => ({ ...d, w: d.w * r, h: d.h * r, layers: d.layers * r, res: r, zres: r,
  fn: (x, y, z) => d.fn(x / r, y / r, d.smoothZ ? (z + 0.5) / r - 0.5 : Math.floor(z / r)) });
const stone = (a, z, seed) => { const row = Math.floor(z / 3), r = hash(Math.floor((a + (row & 1) * 2.5 + 400) / 5), row, seed); return r < 0.15 ? 'stone3' : r < 0.6 ? 'stone1' : 'stone2'; };

function keep(s) {                                                  // a faction's castle: corner turrets, team band and banners, cone roofs, flag
  const R = 11, body = 30, T = 3.6;                                 // half width, wall height, turret radius
  return { name: 'keep' + s, w: 36, h: 36, layers: body + 18, fn(x, y, z) {
    const ax = Math.abs(x), ay = Math.abs(y), m = Math.max(ax, ay), r = Math.hypot(x, y), rt = Math.hypot(ax - R, ay - R);
    if (rt < T + (z < 3 ? 1 : 0)) {                                 // the four corner turrets, taller than the walls
      if (z < body + 5) return z > 8 && z % 9 === 4 && rt > T - 1.2 && Math.abs(ax - ay) < 0.9 ? 'iron' : z === body + 1 ? 'team' + s : stone(ax + ay, z, 6);
      const cap = (T + 0.8) * (1 - (z - body - 5) / 7);
      return rt < cap ? (z & 1 ? 'team' + s : 'teamD' + s) : null;
    }
    if (z < body) {
      if (m > R + (z < 3 ? 1 : 0)) return null;                     // a flared foot
      if (m > R - 1.5 && z > 12 && z < 19 && Math.min(ax, ay) < 2) return 'window';
      if (y < -(R - 1.5) && Math.hypot(x, Math.max(0, z - 6)) < 2.8) return ax < 0.4 || z === 4 ? 'iron' : 'wood2';      // the gate
      if (m > R - 1 && z >= 9 && z < 21 && Math.abs(Math.min(ax, ay) - 5.5) < 1.3) return z < 11 && Math.abs(Math.min(ax, ay) - 5.5) > 0.5 ? null : z % 4 === 0 ? 'teamL' + s : 'team' + s;   // banners
      if (z >= 22 && z < 25) return 'team' + s;
      return stone(x + y, z, 7);
    }
    if (z < body + 4 && m > R - 1.2) {                             // parapet with crenels
      if (m > R + 1) return null;
      return z < body + 2 || (Math.floor(((ax > ay ? y : x) + 40) / 3) & 1) ? stone(x - y, z, 8) : null;
    }
    if (z === body) return 'stone2';
    if (z < body + 7) return r < 5 ? stone(x + y, z, 9) : null;      // the middle tower
    if (z < body + 14) return r < 6.5 * (1 - (z - body - 7) / 7) + 0.6 ? (z & 1 ? 'team' + s : 'teamD' + s) : null;
    if (r < 0.9) return 'pole';
    return z >= body + 14 && Math.abs(x) < 0.9 && y > 0 && y < 9 - (body + 17 - z) * 0.5 ? 'teamL' + s : null;   // flag
  } };
}
// A cottage: timber frame, plaster, a gabled roof (ridge along x), a chimney; the door is on the -y side.
function house(name, roofA, roofB) {
  const hw = 7, hd = 4.5, wallH = 8, roofH = 6;
  return { name, w: 20, h: 16, layers: wallH + roofH + 3, fn(x, y, z) {
    const ax = Math.abs(x), ay = Math.abs(y), r = z - wallH;
    if (Math.abs(x - 4) < 1.2 && Math.abs(y - 1.5) < 1.2 && z > wallH && z < wallH + roofH + 2) return z === wallH + roofH + 1 ? 'stoneD' : 'stone3';
    if (z < wallH) {
      if (ax > hw || ay > hd) return null;
      const onY = ay > hd - 1, onX = ax > hw - 1;
      if (!onX && !onY) return 'plaster2';
      if (onY && y < 0 && ax < 1.3 && z < 5) return 'wood2';                                    // door
      if (onY && Math.abs(ax - 4) < 1.1 && z >= 3 && z < 6) return 'window';
      if (onX && ay < 1.2 && z >= 3 && z < 6) return 'window';
      if ((onX && onY) || z === wallH - 1 || z === 0 || (onY && Math.abs(ax - 2.2) < 0.5)) return 'timber';
      return hash(Math.floor(x), Math.floor(y), z) < 0.2 ? 'plaster2' : 'plaster';
    }
    if (r >= roofH) return null;
    const half = (hd + 1.6) * (1 - r / roofH);
    if (ay > half || ax > hw + 1) return null;
    if (ay < half - 1.2) return ax > hw - 1 ? 'plaster' : 'plaster2';                           // the gable ends, under the roof
    return hash(Math.floor(x / 2), r, 3) < 0.4 ? roofB : roofA;
  } };
}
function tower(s) {                                                 // a wooden watchtower with a roofed platform
  return { name: 'tower' + s, w: 12, h: 12, layers: 28, fn(x, y, z) {
    const ax = Math.abs(x), ay = Math.abs(y), m = Math.max(ax, ay);
    if (z < 18) {
      if (Math.abs(ax - 3) < 0.8 && Math.abs(ay - 3) < 0.8) return 'wood2';                     // legs
      return z % 6 === 5 && m < 3.6 && m > 2.6 ? 'wood' : null;                                // braces
    }
    if (z === 18) return m <= 4.6 ? 'wood' : null;
    if (z < 21) return m > 3.8 && m <= 4.6 && (z === 20 || (Math.floor((ax > ay ? y : x) + 20) & 1)) ? 'wood2' : null;      // railing
    if (z < 23) return Math.abs(ax - 4) < 0.6 && Math.abs(ay - 4) < 0.6 ? 'wood2' : null;      // posts
    return m <= 5.6 * (1 - (z - 23) / 5) ? (z & 1 ? 'team' + s : 'teamD' + s) : null;
  } };
}
function banner(s) {
  return { name: 'banner' + s, w: 3, h: 14, layers: 16, noShadow: true, fn(x, y, z) {
    if (Math.hypot(x, y) < 0.7) return z === 15 ? 'window' : 'pole';
    return Math.abs(x) < 0.6 && y > 0 && y < 5.5 && z >= 8 && z < 15 && !(z < 10 && Math.abs(y - 2.8) < 1) ? (z % 3 === 0 ? 'teamL' + s : 'team' + s) : null;
  } };
}
function crates() {
  return { name: 'crates', w: 8, h: 8, layers: 6, fn(x, y, z) {
    const box = (cx, cy, h, r) => Math.abs(x - cx) < r && Math.abs(y - cy) < r && z < h;
    const edge = (cx, cy, h, r) => Math.abs(x - cx) > r - 0.6 || Math.abs(y - cy) > r - 0.6 || z === h - 1;
    if (box(-1.5, -1, 4, 2)) return edge(-1.5, -1, 4, 2) ? 'wood2' : 'wood';
    if (box(2, 1.5, 3, 1.6)) return edge(2, 1.5, 3, 1.6) ? 'timber' : 'wood';
    return Math.hypot(x - 1.5, y + 2) < 1.2 && z < 3 ? (z === 1 ? 'iron' : 'wood2') : null;      // a barrel
  } };
}
function boat(s) {                                                  // a sailing boat, bow along +x
  return { name: 'boat' + s, w: 16, h: 8, layers: 13, smoothZ: true, noShadow: true, fn(x, y, z) {
    if (z < 3) { const k = (x / 7) ** 2 + (y / (2.2 + z * 0.35)) ** 2; return k > 1 ? null : k > 0.6 || z < 1 ? 'wood2' : 'wood'; }
    if (Math.hypot(x, y) < 0.6) return 'pole';
    return Math.abs(y) < 0.5 && z > 3.6 && z < 11.5 && x > 0.5 && x < 6 - (z - 4) * 0.75 ? (Math.abs(z - 7) < 0.8 ? 'team' + s : 'canvas') : null;
  } };
}
function wall(s) {
  return { name: 'wall' + s, w: 44, h: 8, layers: 14, fn(x, y, z) {
    const ay = Math.abs(y);
    if (z < 10) return ay > 2.6 ? null : z === 7 ? 'team' + s : stone(x, z, 11);
    if (ay > 3.4) return null;
    if (z === 10) return 'stone2';
    return ay > 2 && (Math.floor((x + 60) / 3) & 1) ? stone(x, z, 12) : null;
  } };
}
function tent(s) {
  return { name: 'tent' + s, w: 14, h: 12, layers: 8, smoothZ: true, fn(x, y, z) {
    const half = 5.5 * (1 - (z + 0.5) / 8);
    return Math.abs(y) <= half && Math.abs(x) < 6 ? (Math.abs(x) > 4.6 || z < 0.5 ? 'team' + s : (Math.floor(x + 20) & 3) === 0 ? 'teamD' + s : 'canvas') : null;
  } };
}
function cannon() {                                                 // nose along +x, barrel raised
  return { name: 'cannon', w: 16, h: 10, layers: 10, smoothZ: true, fn(x, y, z) {
    const ay = Math.abs(y);
    if (ay > 3 && ay < 4.6 && Math.hypot(x + 2, z - 3.5) < 3.6) return Math.hypot(x + 2, z - 3.5) > 2.4 ? 'wood2' : 'wood';   // wheels
    if (ay < 3 && z >= 2 && z < 4 && x > -6 && x < 2) return 'wood';
    const cz = 4.5 + (x + 4) * 0.35;                                // the barrel's axis climbs towards the muzzle
    if (x > -5 && x < 7.5 && Math.hypot(y, z - cz) < (x < -2 ? 2.4 : 1.9)) return x > 6 ? 'iron2' : 'iron';
    return null;
  } };
}
function tree(name, a, b, c) {
  return { name, w: 18, h: 18, layers: 26, soft: 0.5, smoothZ: true, sway: true, fn(x, y, z) {
    if (z < 11 && Math.hypot(x, y) < 1.5) return 'trunk';
    const d = Math.hypot(x, y, (z - 16) * 1.05) + 2.6 * noise(x * 0.6 + z, y * 0.6 - z, 13);
    if (d > 8) return null;
    const n = hash(Math.floor(x / 1.5), Math.floor(y / 1.5), Math.floor(z / 1.5));
    return n < 0.3 ? b : n < 0.75 ? a : c;
  } };
}
function bridge() {
  return { name: 'bridge', w: 26, h: 12, layers: 6, fn(x, y, z) {
    const ay = Math.abs(y);
    if (ay > 5.5) return null;
    if (z === 3) return (Math.floor(x + 30) & 3) === 0 ? 'wood2' : 'wood';
    if (z > 3) return ay > 4.5 && (z === 5 || (Math.floor(x + 30) % 5) === 0) ? 'wood2' : null;
    return ay > 3.5 && (Math.floor(x + 30) % 8) === 0 ? 'wood2' : null;      // piles
  } };
}
function pine(name) {                                               // a conifer in tiers, for the hills
  return { name, w: 13, h: 13, layers: 30, soft: 0.4, smoothZ: true, sway: true, fn(x, y, z) {
    const r = Math.hypot(x, y);
    if (z < 6) return r < 1.3 ? 'trunk' : null;
    const t = (z - 6) / 24, tier = 1 - (((z - 6) % 6) / 6) * 0.55;
    return r < 5.8 * (1 - t) * tier + 0.7 ? (hash(Math.floor(x), Math.floor(y), Math.floor(z / 2)) < 0.4 ? 'pine2' : 'pine1') : null;
  } };
}
function rock() {
  return { name: 'rock', w: 11, h: 10, layers: 7, smoothZ: true, fn(x, y, z) {
    if (Math.hypot(x / 4.4, y / 3.7, (z - 0.5) / 5) + 0.35 * noise(x * 0.7 + z, y * 0.7 - z, 23) > 1) return null;
    const r = hash(Math.floor(x / 1.5), Math.floor(y / 1.5), Math.floor(z / 1.5));
    return z > 3.6 && r < 0.3 ? 'grass2' : r < 0.35 ? 'stoneD' : r < 0.7 ? 'stone3' : 'stone2';
  } };
}
function bush() {
  return { name: 'bush', w: 9, h: 9, layers: 6, soft: 0.6, smoothZ: true, sway: true, noShadow: true, fn(x, y, z) {
    if (Math.hypot(x, y, (z - 1.4) * 1.3) + 1.3 * noise(x * 0.8 + z, y * 0.8, 29) > 3.6) return null;
    const r = hash(Math.floor(x), Math.floor(y), Math.floor(z));
    return r < 0.05 ? 'flowerP' : r < 0.1 ? 'flowerY' : r < 0.45 ? 'leaf2' : r < 0.8 ? 'leaf1' : 'leaf3';
  } };
}
function dock() {                                                   // a pier on piles, running along x
  return { name: 'dock', w: 26, h: 8, layers: 6, fn(x, y, z) {
    const ay = Math.abs(y), post = (Math.floor(x + 30) % 6) === 0;
    if (ay > 3) return null;
    if (z < 3) return ay > 2 && post ? 'wood2' : null;
    if (z === 3) return (Math.floor(x + 30) & 1) ? 'wood' : 'wood2';
    return ay > 2.2 && post && Math.abs(x) > 9 ? 'timber' : null;                                // mooring posts at the ends
  } };
}
function minion(s) {                                                // a foot soldier in the faction's colours, facing +x
  return { name: 'minion' + s, w: 6, h: 6, layers: 11, smoothZ: true, noShadow: true, fn(x, y, z) {
    const ay = Math.abs(y);
    if (z < 3) return ay > 0.4 && ay < 2 && Math.abs(x) < 1 ? 'iron' : null;                    // legs
    if (z < 6.6) return Math.hypot(x * 1.2, y) < 2.3 ? (x > 1 && z > 4.5 ? 'teamL' + s : 'team' + s) : null;
    if (Math.hypot(x, y, z - 8.3) > 2.1) return null;                                              // head
    return z > 9 ? 'teamD' + s : x > 1.1 && Math.abs(ay - 0.8) < 0.45 && z > 7.7 && z < 8.6 ? 'iron' : 'skin';
  } };
}
function bird(name, up) {
  return { name, w: 4, h: 10, layers: 3, noShadow: true, fn(x, y, z) {
    const ay = Math.abs(y);
    if (ay < 1) return z === 1 && Math.abs(x) < 2 ? 'canvas' : null;
    return Math.abs(x) < 1 && z === (up ? (ay > 2.5 ? 2 : 1) : ay > 3 ? 0 : 1) ? 'canvas' : null;
  } };
}
function campfire() {
  return { name: 'campfire', w: 8, h: 8, layers: 5, smoothZ: true, noShadow: true, fn(x, y, z) {
    const r = Math.hypot(x, y);
    if (z < 1.2 && r > 2.4 && r < 3.6) return hash(Math.floor(Math.atan2(y, x) * 2), 1, 31) < 0.5 ? 'stoneD' : 'stone3';
    if (z < 1.6 && r < 2.4 && (Math.abs(x) < 0.7 || Math.abs(y) < 0.7)) return 'wood2';
    return r < 1.7 * (1 - z / 5) ? (z > 2 ? 'fire' : 'fire2') : null;
  } };
}
const ball = (name, r, fn) => ({ name, w: r * 2 + 1, h: r * 2 + 1, layers: r * 2 + 1, soft: 0.6, smoothZ: true, noShadow: true, fn: (x, y, z) => (Math.hypot(x, y, z - r) <= r + 0.2 ? fn(x, y, z) : null) });

// A character: the 2D pixel creature stood upright and given depth, sampled three times finer than its pixels.
// The outline and the depth are read smoothed between pixels, so it comes out a rounded figure and not a stack of
// blocks. The face (+x) keeps every colour; the back and sides use only the creature's two body colours.
function creature(kind) {
  const c = CREATURES[kind], R = 3, rows = c.px.length, cols = Math.max(...c.px.map((r) => r.length)), body = Object.keys(c.pal).slice(0, 2);
  const at = (col, row) => { const ch = (c.px[row] || '')[col]; return ch && ch !== '_' && ch !== ' ' ? ch : null; };
  const inset = c.px.map((_, row) => Array.from({ length: cols }, (_, col) => {      // how far inside the outline: 0 outside, up to 4
    if (!at(col, row)) return 0;
    for (let d = 1; d <= 3; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (!at(col + i, row + j)) return d;
    return 4;
  }));
  const bil = (f, u, v) => { const i = Math.floor(u - 0.5), j = Math.floor(v - 0.5), a = u - 0.5 - i, b = v - 0.5 - j;
    return f(i, j) * (1 - a) * (1 - b) + f(i + 1, j) * a * (1 - b) + f(i, j + 1) * (1 - a) * b + f(i + 1, j + 1) * a * b; };
  const occ = (i, j) => (at(i, j) ? 1 : 0), ins = (i, j) => (inset[j] && inset[j][i]) || 0;
  return { name: 'creature' + kind, w: 12 * R, h: cols * R, layers: rows * R, res: R, zres: R, noShadow: true, fn(x, y, z) {
    const u = y / R + cols / 2, v = rows - (z + 0.5) / R;          // image coordinates: u across, v down
    if (bil(occ, u, v) < 0.5) return null;
    const depth = 0.7 + bil(ins, u, v) * 1.15;
    if (Math.abs(x / R) > depth) return null;
    const ch = at(Math.floor(u), Math.floor(v)) || body[0];
    return 'cr' + kind + (x / R > depth - 1.3 || body.includes(ch) ? ch : body[0]);
  } };
}

// ---------------------------------------------------------------- build the atlas
const canvas = document.getElementById('world');
const E = Engine.create(canvas);
const atlas = new Art.Atlas(4096), S = {};
const defs = [fine(cannon(), 2), fine(bridge(), 2), fine(campfire(), 2), fine(crates(), 2), fine(house('houseT', 'tile1', 'tile2'), 2), fine(rock(), 2), fine(bush(), 2), fine(dock(), 2), fine(pine('pine'), 2), bird('birdA', false), bird('birdB', true),
  fine(tree('treeG', 'leaf1', 'leaf2', 'leaf3'), 2), fine(tree('treeO', 'leafO1', 'leafO2', 'flowerY'), 2), fine(tree('treeP', 'leafP1', 'leafP2', 'flowerW'), 2),
  ball('shell', 2, () => 'iron'), ball('spark', 1, (x, y) => (x + y > 0 ? 'fire' : 'fire2')), ball('smoke', 3, (x, y, z) => (z > 3 ? 'smoke' : 'smoke2')),
  { name: 'debris', w: 3, h: 3, layers: 2, noShadow: true, fn: (x) => (x > 0 ? 'debris' : 'stone3') }];
SIDES.forEach(({ s }) => defs.push(fine(keep(s), 2), fine(wall(s), 2), fine(tent(s), 2), fine(minion(s), 2),
  fine(house('house' + s, 'team' + s, 'teamD' + s), 2), fine(tower(s), 2), fine(banner(s), 2), fine(boat(s), 2)));
KINDS.forEach((k) => defs.push(creature(k)));
KINDS.forEach((k) => {                                              // a fighter's arms: beads of its body colour, a darker hand
  const [main, dark] = Object.keys(CREATURES[k].pal);
  defs.push(fine(ball('arm' + k, 2, () => 'cr' + k + main), 2), fine(ball('hand' + k, 2, () => 'cr' + k + dark), 2));
});
for (let ty = 0; ty < H / TILE; ty++) for (let tx = 0; tx < W / TILE; tx++) defs.push(tile(tx, ty));
defs.forEach((d) => { S[d.name] = Art.buildStack(d, pal, atlas, 3); });
const atlasTex = E.makeAtlas(atlas.data, atlas.size);

// palette row 1 is the same colours washed towards white: an item with row = 1 flashes (a hit landing)
function uploadPalette() {
  const base = pal.bytes(), two = new Uint8Array(base.length * 2);
  two.set(base);
  for (let i = 0; i < 256; i++) { for (let c = 0; c < 3; c++) two[base.length + i * 4 + c] = Math.round(base[i * 4 + c] * 0.25 + 255 * 0.75); two[base.length + i * 4 + 3] = 160; }
  E.setPalette(two, 2);
}
uploadPalette();

// ---------------------------------------------------------------- layout
const statics = [], swayers = [], fires = [], minions = [], boats = [];
const place = (name, x, y, rot, scale) => {
  const it = Engine.item(S[name], x, y, name.startsWith('ground') ? 0 : land(x, y).h, rot, scale);
  statics.push(it); if (S[name].def.sway) swayers.push(it);
  return it;
};
for (let ty = 0; ty < H / TILE; ty++) for (let tx = 0; tx < W / TILE; tx++) place('ground' + tx + '_' + ty, tx * TILE + TILE / 2, ty * TILE + TILE / 2, 0);
place('bridge', riverX(roadY(CX)), roadY(CX), 0).z = 0;
SIDES.forEach((side) => {
  const { s, dir } = side, X = (d) => CX - dir * (128 - d);      // d: distance from this side's own edge
  side.home = { x: X(84), y: roadY(X(84)) };
  side.keepAt = { x: X(34), y: CY };
  side.keep = place('keep' + s, side.keepAt.x, side.keepAt.y, 0);
  place('wall' + s, X(58), CY - 34, Math.PI / 2); place('wall' + s, X(58), CY + 34, Math.PI / 2);
  [[16, 44], [20, 118], [40, 132], [42, 30]].forEach(([d, y], i) => place('tent' + s, X(d), OY + y, i * 0.7));
  place('cannon', X(74), CY - dir * 14, dir > 0 ? 0 : Math.PI);
  [[30, 52], [30, 108]].forEach(([d, y]) => { place('campfire', X(d), OY + y, 0); fires.push({ x: X(d), y: OY + y, t: Math.random() }); });
  // the village behind the castle: cottages with smoking chimneys, half of them roofed in the faction's colour
  [[10, 63, 0.2, 1], [9, 98, -0.25, 0], [-3, 44, 0.5, 0], [-1, 117, -0.4, 1], [15, 16, 0.1, 0], [17, 145, -0.1, 1], [-8, 80, 0, 1]].forEach(([d, y, r, own]) => {
    const x = X(d), yy = OY + y, rot = r * dir;
    if (land(x, yy).k !== 'grass' && land(x, yy).k !== 'road') return;      // the shore is ragged: no house in the sea
    place(own ? 'house' + s : 'houseT', x, yy, rot);
    fires.push({ smoke: true, x: x + 4 * Math.cos(rot) - 1.5 * Math.sin(rot), y: yy + 4 * Math.sin(rot) + 1.5 * Math.cos(rot), z: land(x, yy).h + 17, t: Math.random() });
  });
  [[63, 10], [63, 150]].forEach(([d, y]) => {                       // watchtowers at the wall ends, a lookout on each
    const x = X(d), yy = OY + y;
    place('tower' + s, x, yy, 0);
    statics.push(Engine.item(S['minion' + s], x, yy, land(x, yy).h + 19, dir > 0 ? 0 : Math.PI, 1));
  });
  [[47, 71], [47, 89], [72, 70], [72, 90]].forEach(([d, y]) => place('banner' + s, X(d), OY + y, dir > 0 ? 0.4 : Math.PI - 0.4));      // banners line the road
  [[23, 40], [27, 122], [45, 36], [47, 128]].forEach(([d, y], i) => place('crates', X(d), OY + y, i * 1.1));
  for (let y = CY - 70; y < CY + 70; y += 6) {                      // a boat, where the sea is open
    const x = X(-22);
    if (land(x, y).h !== 1 || land(x - 6, y).h !== 1 || land(x + 6, y).h !== 1) continue;
    boats.push({ s, x, y, ph: dir });
    for (let sx = x, yy = y + 15; Math.abs(sx - x) < 44; sx += dir) {      // a pier from the nearest beach, a little along from the boat
      if (land(sx, yy).k !== 'water') { place('dock', sx - dir * 11, yy, 0).z = 0; break; }
    }
    break;
  }
  for (let i = 0; i < 10; i++) {                                    // troops wander their own camp, north and south of the keep
    const yard = () => ({ x: X(rnd(20, 52)), y: OY + (i % 2 ? rnd(96, 138) : rnd(22, 64)) }), p = yard();
    minions.push({ side, yard, x: p.x, y: p.y, to: yard(), wait: rnd(0, 3), rot: rnd(0, TAU), ph: rnd(0, TAU), it: Engine.item(S['minion' + s], p.x, p.y, G, 0, 1) });
  }
});
const wild = (x, y) => land(x, y).k === 'grass' && coast(x, y) > 28 && Math.abs(y - CY) > 26 && y < CY + 44 && Math.abs(x - riverX(y)) > 13 && !SIDES.some((sd) => Math.abs(x - sd.keepAt.x) < 34);
for (let i = 0, n = 0; i < 700 && n < 54; i++) {                    // trees: pines on the hills, broadleaves below
  const x = 6 + hash(i, 1, 21) * (W - 12), y = 6 + hash(i, 2, 21) * (H - 12), k = hash(i, 3, 21);
  if (!wild(x, y)) continue;
  place(land(x, y).h > G + 1 ? 'pine' : k < 0.6 ? 'treeG' : k < 0.82 ? 'treeO' : 'treeP', x, y, k * TAU, 0.8 + hash(i, 4, 21) * 0.5); n++;
}
for (let i = 0, n = 0; i < 500 && n < 34; i++) {                    // bushes and boulders in the open ground between
  const x = 6 + hash(i, 1, 41) * (W - 12), y = 6 + hash(i, 2, 41) * (H - 12), k = hash(i, 3, 41);
  if (!wild(x, y) && !(land(x, y).k === 'grass' && coast(x, y) > 28 && Math.abs(y - CY) > 9 && Math.abs(y - CY) < 24 && Math.abs(x - CX) < 50)) continue;
  place(k < 0.35 ? 'rock' : 'bush', x, y, k * 9, 0.6 + hash(i, 4, 41) * 0.8); n++;
}
for (let i = 0, n = 0; i < 400 && n < 12; i++) {                    // rocks standing in the shallows
  const x = 4 + hash(i, 1, 51) * (W - 8), y = 4 + hash(i, 2, 51) * (H - 8);
  if (land(x, y).k !== 'water' || coast(x, y) < 14 || coast(x, y) > 21) continue;
  place('rock', x, y, i, 0.7 + hash(i, 3, 51) * 0.9).z = 1; n++;
}
// the rest of the roster watches from the north bank, facing the fight (and the default camera)
const crowd = KINDS.map((k, i, all) => {
  let x = OX + 34 + (i + 0.5) * (188 / all.length); const y = CY + 54 + (i % 2) * 10;
  if (Math.abs(x - riverX(y)) < 13) x += x < riverX(y) ? -9 : 9;
  return { kind: k, it: Engine.item(S['creature' + k], x, y, land(x, y).h, -Math.PI / 2, 0.85), z: land(x, y).h, ph: i * 1.3 };
});
const birds = Array.from({ length: 7 }, (_, i) => ({ r: 46 + i * 7, sp: 0.35 + (i % 3) * 0.08, ph: i * 0.9, z: 58 + (i % 4) * 5 }));

// the shadow height map: ground, then the top of every static column (half units a step)
const hm = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) hm[y * W + x] = land(x, y).h * 2;
statics.forEach((it) => {
  const st = it.stack, d = st.def;
  if (d.ground || d.noShadow) return;
  const c = Math.cos(it.rot), sn = Math.sin(it.rot), k = it.scale * st.k;      // st.k: a fine model's voxels are smaller
  for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
    let z = st.n - 1;
    while (z >= 0 && !st.vox[(z * st.h + y) * st.w + x]) z--;
    if (z < 0) continue;
    const lx = (x + 0.5 - st.w / 2) * k, ly = (y + 0.5 - st.h / 2) * k, wx = it.x + lx * c - ly * sn, wy = it.y + lx * sn + ly * c, top = clamp(Math.round((it.z + (z + 1) * k) * 2), 0, 255);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {    // the neighbours too, or turned stacks leave holes
      const cx = Math.floor(wx) + i, cy = Math.floor(wy) + j;
      if (cx >= 0 && cy >= 0 && cx < W && cy < H && hm[cy * W + cx] < top) hm[cy * W + cx] = top;
    }
  }
});
E.setHeightMap(hm, W, H);

// ---------------------------------------------------------------- the fight
const CSCALE = 1.5;                                                 // fighters are giants beside their keeps
const still = (o) => { o.dx = o.dy = o.dz = o.rot = 0; o.scale = 1; return o; };
SIDES.forEach((side) => {
  side.item = Engine.item(S['creature' + side.kind], side.home.x, side.home.y, G, side.face, CSCALE);
  side.flash = 0; side.hop = 0; side.ko = -1; side.cheer = 0; side.lunge = 0;
  side.enter = 0;                                                   // 0 to 1: the walk out from the castle gate
  side.throw = -1; side.queue = []; side.released = false;          // the throw in progress (seconds), and shots waiting
  side.hands = { [-1]: [2, -13.5, 7.5], 1: [2, 13.5, 7.5] };        // each hand, in the fighter's own frame (forward, side, up)
  side.keep.each = (z, n, o) => (z >= n * (0.3 + 0.7 * side.hp / 100) ? null : still(o));      // the keep loses height with HP
  side.item.each = (z, n, o) => {                                   // KO: the fighter comes apart slice by slice, top first
    if (side.ko < 0) return still(o);
    const u = clamp((side.ko - (1 - z / n) * 1.1) / 0.9, 0, 1);
    if (u >= 1) return null;
    o.dx = Math.sin(z * 1.7) * u * 26; o.dy = Math.cos(z * 2.3) * u * 26; o.dz = u * 34; o.rot = u * 5; o.scale = 1 - u;
    return o;
  };
});
const parts = [], shells = [], flashes = [];
let shake = 0, over = false, roar = 0, onChange = () => {};

function spawn(stack, x, y, z, speed, up, life, scale, grav) {
  const a = Math.random() * TAU, v = speed * (0.3 + Math.random());
  parts.push({ stack: S[stack], x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: up * (0.4 + Math.random()), life, max: life, scale, grav, rot: a, spin: (Math.random() - 0.5) * 10 });
}
function explode(x, y, z, big) {
  const n = big ? 2 : 1;
  for (let i = 0; i < 34 * n; i++) spawn('spark', x, y, z, 55, 70, 0.5 + Math.random() * 0.5, 1.2, 150);
  for (let i = 0; i < 16 * n; i++) spawn('debris', x, y, z, 40, 80, 0.9 + Math.random() * 0.6, 1.4, 190);
  for (let i = 0; i < 9 * n; i++) spawn('smoke', x, y, z + 2, 12, 16, 1.2 + Math.random(), 1.3, -4);
  flashes.push({ x, y, z, t: 0, big });
  shake = big ? 5 : 2.5;
}
// side s throws at the other fighter (queued if it is mid-throw); the damage lands when the shell does.
// hp (optional): the target's health after the hit, when the server has already worked it out.
export function fire(s, dmg, hp) {
  const from = SIDES.find((d) => d.s === s);
  if (!over && from.ko < 0) from.queue.push({ dmg, hp });
}
function impact(sh) {
  const { to, from, dmg } = sh, crit = dmg >= 22;
  explode(to.home.x, to.home.y, G + 14, crit);
  to.hp = sh.hp !== undefined ? sh.hp : Math.max(0, to.hp - dmg); to.flash = 0.14; to.hop = -from.dir * (crit ? 9 : 5);
  from.cheer = crit ? 2 : 1.2; roar = crit ? 1.6 : 1;               // the firing side's troops cheer; the stand jumps
  for (let i = 0; i < 14; i++) spawn('debris', to.keepAt.x, to.keepAt.y, G + 46 * (0.3 + 0.7 * to.hp / 100), 30, 40, 1.2, 1.6, 190);   // masonry off the keep
  if (to.hp === 0) {
    over = true; to.ko = 0; from.win = 0; from.cheer = 60;
    for (let i = 0; i < 12; i++) spawn((i % 5 ? 'arm' : 'hand') + to.kind, to.home.x, to.home.y, G + 16, 34, 60, 1.6, 1.1, 190);      // its arms come apart too
  }
  onChange();
}
export function reset() {
  over = false; focusOn = null; shells.length = parts.length = 0;
  SIDES.forEach((d) => { d.hp = 100; d.ko = -1; d.win = undefined; d.flash = d.hop = d.cheer = d.lunge = d.enter = 0; d.throw = -1; d.queue.length = 0; d.released = false; });
  onChange();
}
export const state = () => SIDES.map(({ s, id, name, color, hp, absent }) => ({ s, id, name, color, hp, absent }));
// Who is on the field: { id (creature key), name, color } per seat, or null for an empty seat. Team colours are
// palette entries, so a change is one upload. Only a seat that changed walks out again.
const EMPTY = '#8a8f98';
export function setFighters(a, b) {
  let changed = false;
  [a, b].forEach((f, i) => {
    const d = SIDES[i], key = f ? `${f.id}|${f.color}` : '';
    d.name = f?.name ?? '';
    if (key === d.key) return;
    d.key = key; d.absent = !f; d.id = f?.id; d.color = f?.color ?? EMPTY; d.kind = FIGHTER_CREATURE[f?.id] || 'robot'; d.item.stack = S['creature' + d.kind];
    d.enter = 0; changed = true;
    [['team', 1], ['teamD', 0.7], ['teamL', 1.25]].forEach(([n, k]) => {
      const hex = shade(d.color, k);
      pal.rgba[pal.names[n + d.s]] = [1, 3, 5].map((j) => parseInt(hex.substr(j, 2), 16)).concat(0);
    });
  });
  if (changed) uploadPalette();
  onChange();
}
export function focus(s) { focusOn = s ? SIDES.find((d) => d.s === s) : null; }      // 'a', 'b', or null for the wide shot
export function setHp(hp) { SIDES.forEach((d) => { d.hp = hp[d.s]; }); onChange(); }      // a drawn round: no throw, the health still moves
export function end(winner) {                                       // the fight is over: winner 'a', 'b' or null (a draw)
  over = true;
  SIDES.forEach((d) => { if (d.s === winner) { if (d.win === undefined) d.win = 0; d.cheer = 60; } });
}
export const busy = () => shells.length > 0 || SIDES.some((d) => d.queue.length > 0 || d.throw >= 0 || (!d.absent && d.enter < 1));
export function anchor(s) {                                         // where a fighter's head is on screen, in CSS pixels
  const it = SIDES.find((d) => d.s === s).item, v = Engine.cameraMatrices(cam, canvas.width / canvas.height).vp, x = it.x, y = it.y, z = it.z + 38;
  const w = v[3] * x + v[7] * y + v[11] * z + v[15];
  return { x: ((v[0] * x + v[4] * y + v[8] * z + v[12]) / w * 0.5 + 0.5) * innerWidth, y: (0.5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w * 0.5) * innerHeight };
}
export const subscribe = (fn) => { onChange = fn; fn(); };

// ---------------------------------------------------------------- camera and input
const cam = { mode: 'ortho', tx: W / 2, ty: H / 2, tz: 0, yaw: 0, pitch: 0.66, dist: 250, fov: (40 * Math.PI) / 180 };
const YAW0 = Math.PI / 2 - 0.42;
let yaw = YAW0, drag = null, dist = 250, pov = 'a';
// Point of view: the camera sits behind this seat's own castle. Fighters stand three-quarters on, facing the enemy
// with their faces towards that camera, and throw with the arm nearer it.
export function setPov(s) {
  pov = s === 'b' ? 'b' : 'a';
  const k = pov === 'b' ? -1 : 1;
  yaw = YAW0 + (pov === 'b' ? Math.PI : 0);
  SIDES.forEach((d) => { d.face = d.dir > 0 ? -0.95 * k : Math.PI + 0.95 * k; d.arm = (d.dir > 0 ? -1 : 1) * k; });
}
setPov('a');
let focusOn = null, focusX = 0, zoomK = 1;                          // the camera leans and closes in on whoever is speaking
canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  yaw -= (e.clientX - drag[0]) * 0.006;
  cam.pitch = clamp(cam.pitch + (e.clientY - drag[1]) * 0.004, 0.36, 1.4);     // flat slices hold above about 15 degrees
  drag = [e.clientX, e.clientY];
});
canvas.addEventListener('wheel', (e) => { e.preventDefault(); dist = clamp(dist * (e.deltaY > 0 ? 1.08 : 0.93), 70, 420); }, { passive: false });
function resize() { const d = window.devicePixelRatio || 1; canvas.width = Math.round(innerWidth * d); canvas.height = Math.round(innerHeight * d); }
addEventListener('resize', resize); resize();
const LINES = Number(q.get('lines')) || 900;                        // internal picture height; ?lines=440 for the chunky look or a weak GPU
const FILM = q.get('film') !== '0' && { dof: [0, 1e6, 0.5, 0.85], vignette: 0.3, grain: 0.006, exposure: 0.92, bloom: 0.25, knee: 1.3, grade: [0.45, 0.03, 1.4, 0.6] };   // tilt-shift, vignette, grade; ?film=0 for the plain picture
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // no camera drift or shake

// ---------------------------------------------------------------- the frame
const el = (38 * Math.PI) / 180, az = (-40 * Math.PI) / 180;
const light = { sun: [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)], sunCol: [1.38, 1.24, 1.0], skyCol: [0.40, 0.49, 0.64], bounceCol: [0.32, 0.27, 0.16],
  hazeCol: [0.80, 0.90, 0.98], hazeK: 0.25, glow: 0.3, exposure: 1.0, outer: [0.17, 0.56, 0.78], cloud: 0.5 };
const list = [];
let last = performance.now(), time = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  list.length = 0;
  for (let i = 0; i < statics.length; i++) list.push(statics[i]);
  const blobs = [], lamps = [], rings = [];
  roar = Math.max(0, roar - dt * 0.8);

  for (const it of swayers) {                                       // wind in the trees
    const ph = time * 1.5 - it.x * 0.045 - it.y * 0.026, a = 0.035 * (0.35 + Math.sin(ph) + 0.4 * Math.sin(ph * 2.3 + it.x));
    it.shx = a * 0.8; it.shy = a * 0.6;
  }

  SIDES.forEach((d) => {
    d.flash = Math.max(0, d.flash - dt); d.hop *= Math.exp(-dt * 7); d.cheer = Math.max(0, d.cheer - dt);
    if (d.ko >= 0) d.ko += dt;
    if (d.win !== undefined) d.win += dt;
    d.enter = Math.min(1, d.enter + dt / 2.6);
    if (d.absent) return;                                             // nobody in this seat yet
    const it = d.item, walking = d.enter < 1, e = d.enter * d.enter * (3 - 2 * d.enter), step = time * 9, to = SIDES.find((o) => o !== d);

    // the throw: wind up (lean back, arm high behind), release (lunge, arm whips over), follow through
    if (d.throw < 0 && d.queue.length && !walking && d.ko < 0 && !over) { d.throw = 0; d.released = false; }
    const u = d.throw >= 0 ? (d.throw += dt) : -1, winding = u >= 0 && u < 0.28, releasing = u >= 0.28 && u < 0.5;
    d.lunge += ((winding ? -3 : releasing ? 5 : 0) - d.lunge) * Math.min(1, dt * 16);
    if (u > 0.85) d.throw = -1;                                      // released stays set until the next throw starts, or this frame would launch a second shell

    const front = d.dir > 0 ? 0 : Math.PI, gate = d.keepAt.x + d.dir * 20, jump = d.win !== undefined ? Math.abs(Math.sin(d.win * 6)) * 10 * Math.exp(-d.win * 0.4) : 0;
    it.rot = front + (d.face - front) * clamp((d.enter - 0.8) / 0.2, 0, 1) + (walking ? 0.1 * Math.sin(step) : 0.12 * Math.sin(time * 0.9 + d.dir));   // marching, then looking about
    const fx = Math.cos(it.rot), fy = Math.sin(it.rot), lean = (winding ? -0.14 : releasing ? 0.2 : 0.05 * Math.sin(time * 1.7 + d.dir)), waddle = walking ? 0.07 * Math.sin(step) : 0;
    it.x = (walking ? gate + (d.home.x - gate) * e : d.home.x) + d.dir * d.lunge + d.hop; it.y = d.home.y;
    it.z = G + jump + (walking ? Math.abs(Math.sin(step)) * 2.5 : 0);
    it.zs = 1 + 0.03 * Math.sin(time * 3 + d.dir) - (winding ? 0.07 : 0);                       // breathing, and a crouch on the wind-up
    it.shx = fx * lean - fy * waddle; it.shy = fy * lean + fx * waddle;                          // leaning into the throw, rocking as it walks
    it.row = d.flash > 0 ? 1 : 0;
    list.push(it);
    if (d.ko >= 0) return;
    blobs.push([it.x, it.y, it.z + 30, 9, it.z]);

    // arms: each hand eases towards where the pose wants it; the arm is a sagging string of beads from the shoulder
    const world = (l) => [it.x + fx * l[0] - fy * l[1] + it.shx * l[2], it.y + fy * l[0] + fx * l[1] + it.shy * l[2], it.z + l[2] * it.zs];
    for (const side of [-1, 1]) {
      const T = side === d.arm, h = d.hands[side];
      const want = winding ? (T ? [-9, side * 13, 31] : [8, side * 12, 15])
        : releasing ? (T ? [16, side * 9, 24] : [-4, side * 13, 11])
        : d.win !== undefined || d.cheer > 0 ? [1, side * 14, 31 + 2 * Math.sin(time * 12 + side)]      // arms up
        : d.flash > 0 || Math.abs(d.hop) > 1.5 ? [-5, side * 16, 25]                                     // thrown back by a hit
        : focusOn === d ? [7 + 3 * Math.sin(time * 9 + side), side * 13, 17 + 5 * Math.sin(time * 6.5 + side * 2)]      // talking with its hands
        : walking ? [6 * side * Math.sin(step), side * 13.5, 8]                                           // swinging
        : [2 + 1.5 * Math.sin(time * 1.7 + side), side * 13.5, 7.5 + 0.8 * Math.sin(time * 2.1 + side)];
      const k = Math.min(1, dt * (releasing ? 30 : 12));
      for (let i = 0; i < 3; i++) h[i] += (want[i] - h[i]) * k;
      const sh = [0, side * 10.5, 16];
      for (let i = 1; i <= 4; i++) {
        const t = i / 5, w = world([sh[0] + (h[0] - sh[0]) * t, sh[1] + (h[1] - sh[1]) * t, sh[2] + (h[2] - sh[2]) * t - 2.5 * Math.sin(Math.PI * t)]);
        const bead = Engine.item(S['arm' + d.kind], w[0], w[1], w[2] - 2, 0, 1); bead.row = it.row; list.push(bead);
      }
      const w = world(h), hand = Engine.item(S['hand' + d.kind], w[0], w[1], w[2] - 3, 0, 1.4); hand.row = it.row; list.push(hand);
      if (!T || u < 0) continue;
      if (u < 0.34) list.push(Engine.item(S.shell, w[0], w[1], w[2] + 2, 0, 1.4));               // the shell, held
      else if (!d.released) { d.released = true; shells.push({ from: d, to, ...d.queue.shift(), t: 0, x0: w[0], y0: w[1], z0: w[2] + 2 }); }
    }
  });

  for (const m of minions) {
    const it = m.it, lost = m.side.ko >= 0, cheering = m.side.cheer > 0;
    let hop = 0;
    if (lost) it.zs = 0.6;                                          // cowering
    else if (cheering) { hop = Math.abs(Math.sin(time * 9 + m.ph)) * 3; it.zs = 1; }
    else if (m.wait > 0) { m.wait -= dt; it.zs = 1 + 0.04 * Math.sin(time * 4 + m.ph); }
    else {
      const dx = m.to.x - m.x, dy = m.to.y - m.y, d = Math.hypot(dx, dy);
      if (d < 1) { m.to = m.yard(); m.wait = rnd(0.5, 4); }
      else { m.x += (dx / d) * 9 * dt; m.y += (dy / d) * 9 * dt; m.rot = Math.atan2(dy, dx); hop = Math.abs(Math.sin(time * 11 + m.ph)) * 0.9; }
    }
    it.x = m.x; it.y = m.y; it.z = land(m.x, m.y).h + hop; it.rot = m.rot;
    list.push(it);
  }
  for (const c of crowd) {
    if (SIDES.some((d) => !d.absent && d.kind === c.kind)) continue;              // that one is down on the field
    c.it.z = c.z + Math.abs(Math.sin(time * 8 + c.ph)) * 5 * Math.min(1, roar);
    c.it.zs = 1 + 0.04 * Math.sin(time * 2.6 + c.ph);
    list.push(c.it);
  }
  for (const b of birds) {
    const a = time * b.sp + b.ph, x = W / 2 + Math.cos(a) * b.r, y = H / 2 + Math.sin(a) * b.r * 0.6;
    list.push(Engine.item(S[Math.sin(time * 9 + b.ph) > 0 ? 'birdA' : 'birdB'], x, y, b.z, a + Math.PI / 2, 1));
  }
  for (const b of boats) {                                          // boats ride the swell, turning slowly
    const a = time * 0.12 + b.ph;
    list.push(Engine.item(S['boat' + b.s], b.x + Math.cos(a) * 4, b.y + Math.sin(a) * 7, 0.7 + 0.25 * Math.sin(time * 1.4 + b.ph), a + Math.PI / 2 + 0.2 * Math.sin(time * 0.5), 1));
  }
  for (const f of fires) {
    f.t -= dt;
    if (f.smoke) { if (f.t < 0) { f.t = 0.45; spawn('smoke', f.x, f.y, f.z, 1.2, 7, 2.6, 0.55, -1.5); } continue; }      // a chimney
    const k = 0.75 + 0.25 * Math.sin(time * 13 + f.x) * Math.sin(time * 7.3);
    lamps.push([f.x, f.y, G + 3, 26, 1.5 * k, 0.8 * k, 0.25 * k, 0, 0]);
    if (f.t < 0) { f.t = 0.22; spawn('smoke', f.x, f.y, G + 4, 1.5, 9, 2.2, 0.5, -2); spawn('spark', f.x, f.y, G + 3, 3, 16, 0.6, 0.45, 20); }
  }

  for (let i = shells.length - 1; i >= 0; i--) {
    const sh = shells[i]; sh.t += dt / 1.1;
    const u = Math.min(1, sh.t), x = sh.x0 + (sh.to.home.x - sh.x0) * u, y = sh.y0 + (sh.to.home.y - sh.y0) * u, z = sh.z0 + (G + 14 - sh.z0) * u + 46 * Math.sin(Math.PI * u);
    list.push(Engine.item(S.shell, x, y, z, 0, 1.4));
    blobs.push([x, y, z + 5, 3, z]);
    if (Math.random() < dt * 40) spawn('smoke', x, y, z, 3, 4, 0.5, 0.7, -3);
    if (sh.t >= 1) { shells.splice(i, 1); impact(sh); }
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.vz -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
    const floor = land(p.x, p.y).h;
    if (p.z < floor) { p.z = floor; p.vz *= -0.35; p.vx *= 0.6; p.vy *= 0.6; }
    list.push(Engine.item(p.stack, p.x, p.y, p.z, p.rot, p.scale * Math.min(1, (p.life / p.max) * 2)));   // nothing fades: it shrinks
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i]; f.t += dt;
    const u = f.t / 0.5, k = (1 - u) * (f.big ? 1.6 : 1);
    if (u >= 1) { flashes.splice(i, 1); continue; }
    lamps.push([f.x, f.y, f.z, 70, 3 * k, 1.9 * k, 0.8 * k, 0, 1]);
    rings.push([f.x, f.y, G, 4 + u * (f.big ? 70 : 44), 3, 2.2 * k, 1.5 * k, 0.6 * k, 0.8 * k, 4 * k]);
  }
  shake *= Math.exp(-dt * 9);
  const sk = calm ? 0 : shake;
  const ease = calm ? 1 : Math.min(1, dt * 3);
  focusX += ((focusOn ? (focusOn.item.x - W / 2) * 0.6 : 0) - focusX) * ease; zoomK += ((focusOn ? 0.7 : 1) - zoomK) * ease;
  cam.tx = W / 2 + focusX + Math.sin(time * 71) * sk; cam.ty = H / 2 + Math.cos(time * 83) * sk; cam.dist = dist * zoomK;
  cam.yaw = yaw + (calm || drag ? 0 : 0.05 * Math.sin(time * 0.17));  // a slow drift, so the picture is never quite still

  E.render({ cam, list, atlas: atlasTex, hsr: true, fill: true, guard: true, scale: Math.max(1, Math.round(canvas.height / LINES)),
    shadows: true, ao: true, bloom: true, light, lamps, blobs, rings, water: pal.names.water, ground: G, time, post: FILM || undefined });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
