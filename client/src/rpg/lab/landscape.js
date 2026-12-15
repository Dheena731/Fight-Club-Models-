import { Art } from '../../../vendor/sprite-stack-engine/art.js';

const { hash, noise } = Art;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const SIDES = [
  { s: 'a', color: '#c34431' },
  { s: 'b', color: '#277477' },
];
const shade = (hex, k) =>
  '#' +
  [1, 3, 5]
    .map(i =>
      clamp(Math.round(parseInt(hex.substr(i, 2), 16) * k), 0, 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('');
export const pal = new Art.Palette();
Object.entries({
  grass1: '#7cc24a',
  grass2: '#69b043',
  grass3: '#93d05a',
  flowerW: '#fff6dc',
  flowerY: '#ffd23f',
  flowerP: '#ff7eb6',
  earth: '#8a6a45',
  sand: '#ecd9a0',
  dirt: '#cfa76a',
  dirt2: '#bb9358',
  pebble: '#e3cfa2',
  water: '#3fb6d8',
  water2: '#34a3c9',
  sea: '#2c9bd0',
  sea2: '#2790c6',
  stone1: '#d9d3c4',
  stone2: '#c6bfae',
  stone3: '#b0a996',
  stoneD: '#8e8777',
  trunk: '#7a5230',
  leaf1: '#4fae45',
  leaf2: '#3d9a3c',
  leaf3: '#66c653',
  leafO1: '#ff9a3c',
  leafO2: '#f47b2a',
  leafP1: '#ff9ccb',
  leafP2: '#f77fb8',
  wood: '#a9773f',
  wood2: '#8f6233',
  iron: '#3c4250',
  iron2: '#555c6c',
  pole: '#efe9da',
  canvas: '#f4ecd6',
  skin: '#f2c9a0',
  plaster: '#f3ead2',
  plaster2: '#e6d9b8',
  timber: '#6b4a2e',
  tile1: '#d9623b',
  tile2: '#c4532f',
  rock1: '#b9a184',
  rock2: '#a58d70',
  wheat1: '#f0cf5a',
  wheat2: '#e2bb44',
  wheat3: '#fbe38a',
  pine1: '#2f7d4f',
  pine2: '#256b43',
  smoke: '#8c8f98',
  smoke2: '#6f727b',
  debris: '#a39c8c',
}).forEach(([n, c]) => pal.add(n, c));
pal.add('window', '#ffd97a', 0.6);
pal.add('fire', '#ffb13d', 1);
pal.add('fire2', '#ff6a2b', 1);
SIDES.forEach(({ s, color }) => {
  pal.add('team' + s, color);
  pal.add('teamD' + s, shade(color, 0.7));
  pal.add('teamL' + s, shade(color, 1.25));
});
export const fine = (d, r) => ({
  ...d,
  w: d.w * r,
  h: d.h * r,
  layers: d.layers * r,
  res: r,
  zres: r,
  fn: (x, y, z) => d.fn(x / r, y / r, d.smoothZ ? (z + 0.5) / r - 0.5 : Math.floor(z / r)),
});
export function house(name, roofA, roofB) {
  const hw = 7,
    hd = 4.5,
    wallH = 8,
    roofH = 6;
  return {
    name,
    w: 20,
    h: 16,
    layers: wallH + roofH + 3,
    fn(x, y, z) {
      const ax = Math.abs(x),
        ay = Math.abs(y),
        r = z - wallH;
      if (Math.abs(x - 4) < 1.2 && Math.abs(y - 1.5) < 1.2 && z > wallH && z < wallH + roofH + 2)
        return z === wallH + roofH + 1 ? 'stoneD' : 'stone3';
      if (z < wallH) {
        if (ax > hw || ay > hd) return null;
        const onY = ay > hd - 1,
          onX = ax > hw - 1;
        if (!onX && !onY) return 'plaster2';
        if (onY && y < 0 && ax < 1.3 && z < 5) return 'wood2'; // door
        if (onY && Math.abs(ax - 4) < 1.1 && z >= 3 && z < 6) return 'window';
        if (onX && ay < 1.2 && z >= 3 && z < 6) return 'window';
        if ((onX && onY) || z === wallH - 1 || z === 0 || (onY && Math.abs(ax - 2.2) < 0.5)) return 'timber';
        return hash(Math.floor(x), Math.floor(y), z) < 0.2 ? 'plaster2' : 'plaster';
      }
      if (r >= roofH) return null;
      const half = (hd + 1.6) * (1 - r / roofH);
      if (ay > half || ax > hw + 1) return null;
      if (ay < half - 1.2) return ax > hw - 1 ? 'plaster' : 'plaster2'; // the gable ends, under the roof
      return hash(Math.floor(x / 2), r, 3) < 0.4 ? roofB : roofA;
    },
  };
}
export function crates() {
  return {
    name: 'crates',
    w: 8,
    h: 8,
    layers: 6,
    fn(x, y, z) {
      const box = (cx, cy, h, r) => Math.abs(x - cx) < r && Math.abs(y - cy) < r && z < h;
      const edge = (cx, cy, h, r) => Math.abs(x - cx) > r - 0.6 || Math.abs(y - cy) > r - 0.6 || z === h - 1;
      if (box(-1.5, -1, 4, 2)) return edge(-1.5, -1, 4, 2) ? 'wood2' : 'wood';
      if (box(2, 1.5, 3, 1.6)) return edge(2, 1.5, 3, 1.6) ? 'timber' : 'wood';
      return Math.hypot(x - 1.5, y + 2) < 1.2 && z < 3 ? (z === 1 ? 'iron' : 'wood2') : null; // a barrel
    },
  };
}
function boat(s) {
  // a sailing boat, bow along +x
  return {
    name: 'boat' + s,
    w: 16,
    h: 8,
    layers: 13,
    smoothZ: true,
    noShadow: true,
    fn(x, y, z) {
      if (z < 3) {
        const k = (x / 7) ** 2 + (y / (2.2 + z * 0.35)) ** 2;
        return k > 1 ? null : k > 0.6 || z < 1 ? 'wood2' : 'wood';
      }
      if (Math.hypot(x, y) < 0.6) return 'pole';
      return Math.abs(y) < 0.5 && z > 3.6 && z < 11.5 && x > 0.5 && x < 6 - (z - 4) * 0.75
        ? Math.abs(z - 7) < 0.8
          ? 'team' + s
          : 'canvas'
        : null;
    },
  };
}
function tree(name, a, b, c) {
  return {
    name,
    w: 18,
    h: 18,
    layers: 26,
    soft: 0.5,
    smoothZ: true,
    sway: true,
    fn(x, y, z) {
      if (z < 11 && Math.hypot(x, y) < 1.5) return 'trunk';
      const d = Math.hypot(x, y, (z - 16) * 1.05) + 2.6 * noise(x * 0.6 + z, y * 0.6 - z, 13);
      if (d > 8) return null;
      const n = hash(Math.floor(x / 1.5), Math.floor(y / 1.5), Math.floor(z / 1.5));
      return n < 0.3 ? b : n < 0.75 ? a : c;
    },
  };
}
function pine(name) {
  // a conifer in tiers, for the hills
  return {
    name,
    w: 13,
    h: 13,
    layers: 30,
    soft: 0.4,
    smoothZ: true,
    sway: true,
    fn(x, y, z) {
      const r = Math.hypot(x, y);
      if (z < 6) return r < 1.3 ? 'trunk' : null;
      const t = (z - 6) / 24,
        tier = 1 - (((z - 6) % 6) / 6) * 0.55;
      return r < 5.8 * (1 - t) * tier + 0.7
        ? hash(Math.floor(x), Math.floor(y), Math.floor(z / 2)) < 0.4
          ? 'pine2'
          : 'pine1'
        : null;
    },
  };
}
function rock() {
  return {
    name: 'rock',
    w: 11,
    h: 10,
    layers: 7,
    smoothZ: true,
    fn(x, y, z) {
      if (Math.hypot(x / 4.4, y / 3.7, (z - 0.5) / 5) + 0.35 * noise(x * 0.7 + z, y * 0.7 - z, 23) > 1) return null;
      const r = hash(Math.floor(x / 1.5), Math.floor(y / 1.5), Math.floor(z / 1.5));
      return z > 3.6 && r < 0.3 ? 'grass2' : r < 0.35 ? 'stoneD' : r < 0.7 ? 'stone3' : 'stone2';
    },
  };
}
function bush() {
  return {
    name: 'bush',
    w: 9,
    h: 9,
    layers: 6,
    soft: 0.6,
    smoothZ: true,
    sway: true,
    noShadow: true,
    fn(x, y, z) {
      if (Math.hypot(x, y, (z - 1.4) * 1.3) + 1.3 * noise(x * 0.8 + z, y * 0.8, 29) > 3.6) return null;
      const r = hash(Math.floor(x), Math.floor(y), Math.floor(z));
      return r < 0.05 ? 'flowerP' : r < 0.1 ? 'flowerY' : r < 0.45 ? 'leaf2' : r < 0.8 ? 'leaf1' : 'leaf3';
    },
  };
}
const ball = (name, r, fn) => ({
  name,
  w: r * 2 + 1,
  h: r * 2 + 1,
  layers: r * 2 + 1,
  soft: 0.6,
  smoothZ: true,
  noShadow: true,
  fn: (x, y, z) => (Math.hypot(x, y, z - r) <= r + 0.2 ? fn(x, y, z) : null),
});

export function landscapeModels() {
  return [
    crates(),
    tree('green', 'leaf1', 'leaf2', 'leaf3'),
    tree('orange', 'leafO1', 'leafO2', 'flowerY'),
    tree('pink', 'leafP1', 'leafP2', 'flowerW'),
    pine('pine'),
    rock(),
    bush(),
    boat('b'),
    ball('steam', 2, () => 'stone1'),
  ].map(d => fine(d, 2));
}
