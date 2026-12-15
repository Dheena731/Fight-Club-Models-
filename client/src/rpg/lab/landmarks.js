import { fine, pal } from './landscape.js';

Object.entries({
  pave1: '#d4c997',
  pave2: '#c4bc8d',
  pave3: '#dcd1a4',
  oak: '#bd8754',
  oak2: '#c79059',
  moss: '#55964c',
  ruin: '#758887',
  ruin2: '#98a294',
  void: '#272336',
  heath: '#b59152',
  heath2: '#c2ab63',
  heath3: '#dcc579',
  crystal: '#6eefff',
  purple: '#8061ce',
  violet: '#4f397e',
  charcoal: '#282234',
}).forEach(([name, color]) => pal.add(name, color));
pal.add('questGold', '#ffda4a', 0.82);

export function landmarkModels() {
  const models = [];
  function model(name, w, h, layers, fn, noShadow = false) {
    models.push(fine({ name, w, h, layers, fn, noShadow }, 2));
  }
  model('waypost', 9, 3, 12, (x, y, z) => {
    if (z < 5) return Math.abs(x) < 0.8 && Math.abs(y) < 0.8 ? 'timber' : null;
    if (z === 11 || Math.abs(x) > 3.5 || z === 5) return 'wood2';
    return (z === 9 || (z === 7 && x < 1)) && Math.abs(x) < 2.6 ? 'wood' : 'canvas';
  });
  model('beehive', 8, 8, 10, (x, y, z) => {
    const r = Math.hypot(x, y);
    if (z < 2) return r < 3.9 ? 'timber' : null;
    if (r > 3.3 - Math.max(0, z - 5) * 0.52) return null;
    if (y < -2 && Math.abs(x) < 1 && z < 5) return 'charcoal';
    return z % 2 ? 'wheat1' : 'wheat3';
  });
  model('postbox', 6, 5, 10, (x, y, z) => {
    if (z < 5) return Math.hypot(x, y) < 1 ? 'wood2' : null;
    if (z > 8 && Math.abs(x) > 2) return null;
    return y < -1.8 && z === 7 ? 'iron' : z === 5 ? 'wood' : 'tile1';
  });
  for (const [name, glass] of [
    ['lamp', 'window'],
    ['unlitLamp', 'iron2'],
  ]) {
    model(name, 6, 6, 15, (x, y, z) => {
      const r = Math.hypot(x, y);
      if (z < 2) return r < 2.8 ? 'stone3' : null;
      if (z < 9) return r < 0.83 ? 'timber' : null;
      if (z > 12) return r < 15.8 - z ? 'iron' : null;
      return r < 2.2 ? (z === 9 ? 'iron' : glass) : null;
    });
  }
  // Distinct signs let the three adjacent battle stations read from a distance.
  for (const [name, banner] of [
    ['practice', 'wheat1'],
    ['circuit', 'teamb'],
    ['arena', 'teama'],
  ]) {
    model(name, 10, 4, 14, (x, y, z) => {
      if (z < 5) return Math.abs(Math.abs(x) - 3) < 0.8 && Math.abs(y) < 0.9 ? 'timber' : null;
      if (z > 11) return Math.abs(x) < 17 - z ? 'wood2' : null;
      if (Math.abs(y) > 1) return null;
      if (Math.abs(x) > 4 || z === 5) return 'timber';
      const radius = Math.hypot(x, z - 8.5);
      if (name === 'practice') return radius < 1 || Math.abs(radius - 2.4) < 0.48 ? 'teama' : banner;
      if (name === 'arena') return Math.abs(Math.abs(x) - Math.abs(z - 8.5)) < 0.7 ? 'canvas' : banner;
      return z <= 8 + Math.floor(x / 2) && z >= 6 ? 'wheat3' : banner;
    });
  }
  model('portal', 14, 5, 17, (x, y, z) => {
    if (z > 13) return z === 16 ? 'tile2' : Math.abs(x) < 1.5 ? 'window' : 'timber';
    if (Math.abs(x) < 4.4) return null;
    return z % 4 === 0 ? 'stone3' : 'stone1';
  });
  model('barrier', 10, 2, 4, (x, y, z) => (z === 3 ? 'timber' : Math.floor((x + 6) / 2) % 2 ? 'tile1' : 'canvas'));
  model(
    'threshold',
    8,
    5,
    1,
    (x, y) => (Math.abs(x) < 3 && Math.abs(y + Math.abs(x) * 0.6 - 1) < 0.8 ? 'questGold' : null),
    true
  );
  model(
    'quest',
    5,
    5,
    6,
    (x, y, z) => (Math.abs(x) + Math.abs(y) + Math.abs(z - 2.5) < 2.7 ? 'questGold' : null),
    true
  );
  model(
    'gem',
    6,
    6,
    9,
    (x, y, z) => (Math.abs(x) + Math.abs(y) + Math.abs(z - 4) * 0.61 < 3 ? (x < 0 ? 'crystal' : 'canvas') : null),
    true
  );
  model('roomWall', 8, 4, 12, (x, y, z) =>
    z === 11 || z < 2 || Math.abs(x) > 3.45 ? 'timber' : z === 9 ? 'wood' : 'plaster'
  );
  model('span', 8, 8, 2, (x, y, z) => (z === 0 ? 'timber' : Math.abs(x) < 0.51 ? 'wood2' : 'wood'));
  model('rail', 8, 1, 4, (x, y, z) => (z === 3 || Math.abs(x) < 0.57 ? 'wood2' : null));
  model('ladder', 6, 8, 1, (x, y) => (Math.abs(x) > 2 ? 'wood2' : Math.floor(y + 4) % 3 === 0 ? 'sand' : null), true);
  model('journal', 7, 5, 4, (x, y, z) => (z < 2 ? 'timber' : z === 2 || Math.abs(x) < 0.5 ? 'teama' : 'canvas'));
  model('brassBell', 8, 5, 13, (x, y, z) => {
    if (Math.abs(x) > 3.15 || z === 12) return 'wood2';
    if (z > 4 && Math.hypot(x, y) < 0.65 + (12 - z) * 0.35) return z === 5 ? 'wood' : 'wheat3';
    return z === 4 && Math.hypot(x, y) < 0.8 ? 'iron' : null;
  });
  model('lens', 9, 6, 12, (x, y, z) => {
    if (z < 6) return Math.abs(Math.abs(x) - (6 - z) * 0.4) < 0.65 && Math.abs(y) < 0.7 ? 'timber' : null;
    if (Math.hypot(y, z - 8 - x * 0.42) > 1.7) return null;
    return x > 3.5 ? 'crystal' : Math.abs(x) > 2.7 ? 'wheat3' : 'iron';
  });
  model('dial', 8, 6, 10, (x, y, z) => {
    if (z < 3) return 'stone3';
    const r = Math.hypot(x, z - 6);
    if (r > 3.6 || Math.abs(y) > 1.3) return null;
    return r > 2.7 ? 'wood' : Math.abs(x + z - 6) < 0.55 ? 'questGold' : 'teamb';
  });
  model(
    'flowers',
    7,
    7,
    3,
    (x, y, z) => {
      const a = Math.round(x),
        b = Math.round(y);
      if (a % 2 || b % 2 || Math.abs(x - a) > 0.42 || Math.abs(y - b) > 0.42) return null;
      return z < 2 ? 'leaf2' : a === 0 ? 'flowerP' : b === 0 ? 'flowerY' : 'flowerW';
    },
    true
  );
  model('stream', 8, 8, 1, (x, y) => (Math.abs(x) < 3.3 ? (Math.floor(y + 4) % 3 ? 'water' : 'crystal') : null), true);
  model('pennant', 8, 1, 4, (x, y, z) => (z === 3 ? 'timber' : Math.abs(x) < z + 0.8 ? 'tile1' : null), true);
  for (const [name, color, trim] of [
    ['wisp', 'purple', 'violet'],
    ['crab', 'tile1', 'tile2'],
    ['ram', 'stone1', 'stoneD'],
    ['warden', 'iron2', 'teamb'],
  ]) {
    model(
      name,
      14,
      10,
      13,
      (x, y, z) => {
        const ax = Math.abs(x),
          r = Math.hypot(x, y, (z - 6) * 0.94);
        if (name === 'crab' && ax > 4.3 && Math.hypot(ax - 5.5, y + 1, z - 5) < 2.1) return 'tile1';
        if (z > 8 && ax > 2.7 && ax < 5.25 && Math.abs(y) < 1.5 && z < ax + 8) return name === 'ram' ? 'wood' : trim;
        if (r > 5) return z < 3 && Math.abs(ax - 2.4) < 1.1 && Math.abs(y) < 1.5 ? trim : null;
        if (y < -2 && Math.abs(ax - 2) < 0.79 && z >= 6 && z <= 7) return 'questGold';
        return z < 4 || z === 9 ? trim : color;
      },
      true
    );
  }
  return models;
}

export const enemies = {
  'static-wisp': 'wisp',
  'archive-warden': 'warden',
  'bramble-sentinel': 'mossback',
  'tideglass-crab': 'crab',
  'starfall-ram': 'ram',
  'constellation-keeper': 'warden',
  'echo-guardian': 'wisp',
};

export const landmarks = {
  'almanac-board': 'waypost',
  'moss-dial': 'dial',
  'memory-desk': 'journal',
  'listening-post': 'brassBell',
  heliograph: 'lens',
  'mail-satchel': 'postbox',
  mailbox: 'postbox',
  sluice: 'dial',
  'river-bell': 'brassBell',
  'ribbon-tree': 'pink',
  'pollen-press': 'dial',
  telescope: 'lens',
  'star-crater': 'gem',
  'survey-tripod': 'lens',
  waystone: 'dial',
  book: 'journal',
  cache: 'crates',
  noticeboard: 'waypost',
};
