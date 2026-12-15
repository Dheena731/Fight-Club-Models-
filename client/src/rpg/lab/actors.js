const COLORS = {
  plum: '#2b172b',
  hair: '#422232',
  skin: '#f2c9a0',
  umber: '#a77358',
  honey: '#d4a476',
  red: '#c63834',
  cap: '#e94736',
  scarf: '#ffe089',
  brick: '#8a2f23',
  pack: '#6b4a2e',
  slate: '#3c4250',
  canvas: '#f4ecd6',
  coral: '#e66b6b',
  rust: '#d9623b',
  sun: '#ffd23f',
  teal: '#277477',
  aqua: '#31999b',
  indigo: '#554d88',
  iris: '#786fa6',
  moss: '#537d42',
  olive: '#82934a',
  mint: '#a8dcb7',
  grove: '#4f866d',
  pine: '#326353',
  amber: '#eaa53d',
  tide: '#554ac4',
  tideLight: '#9787e5',
  fin: '#8be8f6',
  gold: '#f0bb55',
  rose: '#da6799',
  cherry: '#a94372',
  petal: '#f9a8bb',
  copper: '#a85e3d',
  orange: '#ef9439',
  ginger: '#bd5a38',
  apricot: '#ffc26e',
  steel: '#586980',
  armor: '#8798a6',
  hoof: '#34334b',
  ivory: '#f1dbaf',
  bee: '#ffc150',
  stripe: '#66414f',
  wing: '#aeddbd',
  wingVein: '#fff2bc',
  lilac: '#b078b3',
  lavender: '#d6a7d5',
  grape: '#6b427f',
  leaf: '#7ca844',
  violet: '#a866b8',
  panel: '#d698da',
  cyan: '#76eff1',
  screen: '#372044',
};

// Models face +x. All coordinates and pose offsets are in world units.
const ellipsoid = (x, y, z, rx, ry, rz) => (x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2 < 1;
const model = (name, w, h, layers, fn) => ({ name, w, h, layers, smoothZ: true, noShadow: true, fn });

const HUMANS = {
  trainer: { cap: 'cap', jacket: 'red', cuff: 'brick', trim: 'scarf', skin: 'skin', hair: 'hair', scale: 1.12 },
  npc0: { cap: 'aqua', jacket: 'teal', cuff: 'pine', trim: 'canvas', skin: 'honey', hair: 'hair', scale: 0.82 },
  npc1: { cap: 'rust', jacket: 'red', cuff: 'brick', trim: 'ivory', skin: 'skin', hair: 'hair', scale: 0.85 },
  npc2: { cap: 'iris', jacket: 'indigo', cuff: 'grape', trim: 'mint', skin: 'umber', hair: 'plum', scale: 0.79 },
  npc3: { cap: 'olive', jacket: 'moss', cuff: 'pine', trim: 'gold', skin: 'honey', hair: 'copper', scale: 0.88 },
};

function human(name, clothes) {
  return model(name, 10, 10, 16, (x, y, z) => {
    const side = Math.abs(y);
    if (z >= 3 && z < 8 && Math.hypot(x * 1.23, y) < 2.9) {
      return z > 7 ? clothes.trim : x < -1 && name === 'trainer' ? 'pack' : clothes.jacket;
    }
    if (name !== 'trainer' && z > 4.1 && z < 7.2 && Math.abs(x) < 1.2 && side > 1 && side < 3.4) {
      return z < 5 ? clothes.skin : clothes.cuff;
    }
    if (z > 11.4 && z < 12.3 && x > 0 && Math.hypot(x - 1.6, y) < 3.2) return clothes.cap;
    if (Math.hypot(x, y, z - 10.6) > 3.55) return null;
    if (z >= 11.6) return z < 12.5 ? clothes.trim : clothes.cap;
    if (x < 0.4 || side > 2.65 || z > 11) return clothes.hair;
    return z > 9.15 && z < 10.5 && Math.abs(side - 1.13) < 0.45 ? 'plum' : clothes.skin;
  });
}

function humanLeg(step, shoe) {
  return model(`lab-${shoe}-leg${step}`, 8, 3, 4, (x, y, z) => {
    const stride = (step - 2) * 0.67 * Math.max(0, 1 - z / 3.4);
    if (z < 3.5 && Math.abs(y) < 0.95 && Math.abs(x - stride) < 1.35) return z < 1.5 ? shoe : 'slate';
    return null;
  });
}

function trainerArm(step) {
  return model(`lab-trainer-arm${step}`, 6, 3, 4, (x, y, z) => {
    const swing = (step - 2) * 0.43 * Math.max(0, 1 - z / 3);
    if (z > 0.1 && z < 3.2 && Math.abs(x - swing) < 1.2 && Math.abs(y) < 0.95) return z < 1 ? 'skin' : 'brick';
    return null;
  });
}

const PETS = {
  emberquill: {
    feet: [
      [0, 1.23],
      [0, -1.23],
    ],
    paw: 'slate',
    shin: 'slate',
    length: 2,
  },
  kitewhisk: {
    feet: [
      [1.9, 1.15],
      [1.9, -1.15],
      [-2.05, 1.15],
      [-2.05, -1.15],
    ],
    paw: 'canvas',
    shin: 'grove',
    length: 2.7,
  },
  duplet: {
    feet: [
      [1.5, 1.26],
      [1.5, -1.26],
      [-1.75, 1.2],
      [-1.75, -1.2],
    ],
    paw: 'ivory',
    shin: 'tide',
    length: 2.4,
  },
  crosswake: {},
  zipcat: {
    feet: [
      [1.75, 1.05],
      [1.75, -1.05],
      [-1.83, 1.05],
      [-1.83, -1.05],
    ],
    paw: 'canvas',
    shin: 'orange',
    length: 2.7,
  },
  rampart: {
    feet: [
      [1.8, 1.3],
      [1.8, -1.3],
      [-2.15, 1.32],
      [-2.15, -1.32],
    ],
    paw: 'hoof',
    shin: 'steel',
    length: 3,
  },
  latticewing: {},
  mossback: {
    feet: [
      [1.4, 1.07],
      [1.4, -1.07],
      [-1.9, 1.02],
      [-1.9, -1.02],
    ],
    paw: 'hoof',
    shin: 'lilac',
    length: 3.4,
  },
  patchbyte: {
    feet: [
      [0, 1.12],
      [0, -1.12],
    ],
    paw: 'panel',
    shin: 'grape',
    length: 3.2,
  },
};

function petLeg(name, { paw, shin, length }) {
  return model(`lab-${name}-leg`, 4, 3, 4, (x, y, z) => {
    if (name === 'emberquill') return z < 2 && Math.abs(x) < 1 && Math.abs(y) < 0.575 ? paw : null;
    if (z > length || !ellipsoid(x - (z < 0.9 ? 0.27 : 0), y, 0, z < 0.9 ? 1.03 : 0.75, 0.72, 1)) return null;
    return z < 0.9 ? paw : shin;
  });
}

const emberquill = model('emberquill', 14, 11, 12, (x, y, z) => {
  const side = Math.abs(y);
  if (z > 2 && x < -2 && Math.hypot(y, z - 2 + x * 0.68) < 1.48) return x < -4 ? 'sun' : 'cap';
  if (Math.hypot(x, y, z - 4) < 3.05) return side > 1.7 ? 'coral' : x > 1 ? 'canvas' : 'rust';
  if (z > 8 && z < 11 && Math.abs(x - 0.4) < 1 && Math.abs(side - 2) < 0.68) return 'rust';
  if (x > 3.3 && x < 5.1 && z > 5.5 && z < 6.65 && side < 0.9) return 'sun';
  if (Math.hypot(x - 1, y, z - 6.7) < 3.35) {
    return x > 2.4 && Math.abs(side - 1.33) < 0.55 && z > 6.3 && z < 7.7
      ? 'plum'
      : x > 2.1 && z < 7.5
        ? 'canvas'
        : 'cap';
  }
  return null;
});

const kitewhisk = model('kitewhisk', 16, 10, 12, (x, y, z) => {
  const side = Math.abs(y);
  const fan = (z - 4.6) / 6.3;
  if (fan > 0 && fan < 1 && x < -2.55) {
    const mid = -2.8 - fan * 4.2;
    if (Math.abs(x - mid) < 1.22 * (1 - fan) + 0.2 && side < 0.64 + Math.sin(fan * Math.PI) * 2.2) {
      if (side < 0.3 || Math.abs(side - fan * 2.45) < 0.29) return 'scarf';
      if (fan < 0.29 || side > 1.65 + fan * 0.6) return 'grove';
      return x < mid ? 'amber' : 'gold';
    }
  }
  const ear = (z - 7.3) / 3.25;
  if (
    ear > 0 &&
    ear < 1 &&
    ellipsoid(x - 1.94 + ear * 0.44, side - 1.17 - ear * 0.84, 0, 0.9 * (1 - ear) + 0.16, 0.77 * (1 - ear) + 0.15, 1)
  ) {
    return x > 2 - ear * 0.44 ? 'mint' : 'pine';
  }
  if (ellipsoid(x - 3.47, y, z - 5.96, 1.04, 1.24, 0.72)) return x > 4.2 && side < 0.49 ? 'plum' : 'canvas';
  if (ellipsoid(x - 2.04, y, z - 6.65, 2.04, 2.07, 1.86)) {
    if (x > 2.95 && z > 6.38 && z < 7.43 && Math.abs(side - 1.15) < 0.46) return side < 1.14 ? 'sun' : 'plum';
    return z < 6.27 && x > 1.9 ? 'canvas' : z > 7.59 && x > 1.82 ? 'mint' : 'grove';
  }
  if (ellipsoid(x - 1.62, y, z - 4.97, 1.17, 1.83, 1.01)) return 'rust';
  if (ellipsoid(x + 0.43, y, z - 3.65, 3.13, 1.82, 1.84))
    return z < 3.34 ? 'canvas' : side > 1.25 && x < -1.2 ? 'mint' : 'grove';
  return null;
});

const duplet = model('duplet', 16, 10, 12, (x, y, z) => {
  const low = y > 0;
  const n = z - (low ? 7.0 : 8.55);
  const a = Math.abs(y - (low ? 1.29 : -1.35));
  const f = x - (low ? 2.42 : 1.52);
  if (n > 0.15 && n < 2.15 && f < 0.02 && f > -1.48 && a > 0.57 && a < 1.52 - n * 0.24) return n > 1.6 ? 'gold' : 'fin';
  if (ellipsoid(f, a, n, 1.83, 1.26, 1.25)) {
    if (f > 0.76 && a > 0.45 && a < 0.86 && n > -0.23 && n < 0.56) return 'plum';
    return n < -0.28 && f > 0 ? 'ivory' : n > 0.81 && f > 0.2 && a < 0.35 ? 'gold' : 'tide';
  }
  if (z > 3.5 && n < 0.23 && ellipsoid(f + 0.45 + n * 0.16, a, 0, 0.97, 0.88, 1)) return f > -0.14 ? 'ivory' : 'tide';
  if (
    x < -2.38 &&
    x > -6.8 &&
    ellipsoid(
      0,
      y + Math.sin((-x - 2.38) * 0.63) * 1.8,
      z - 2.45,
      1,
      1.15 - (-x - 2.38) * 0.17,
      0.95 - (-x - 2.38) * 0.13
    )
  ) {
    return x < -5.45 ? 'fin' : 'tide';
  }
  if (ellipsoid(x + 0.35, y, z - 2.95, 3.31, 2.03, 1.54))
    return z < 2.62 ? 'ivory' : z > 3.5 && (x < -0.9 || Math.abs(y) < 0.52) ? 'tideLight' : 'tide';
  return null;
});

const crosswake = model('crosswake', 12, 12, 11, (x, y, z) => {
  const side = Math.abs(y);
  if (ellipsoid(x - 2.98, y + 1.21, z - 3.62, 0.81, 1.23, 1.19)) {
    return x > 3.3 && ellipsoid(0, y + 1.21, z - 3.62, 1, 0.78, 0.76) ? 'fin' : 'gold';
  }
  if (ellipsoid(x, y, z - 5.85, 2.8, 2.86, 3.15)) {
    if (x > 1.7 && z > 4.54 && z < 6.26) {
      if (Math.abs(side - 1.15) < 0.45) return z > 5.79 && side < 1.17 ? 'canvas' : 'plum';
      if (Math.abs(side - 1.79) < 0.36 && z < 5.05) return 'petal';
    }
    return z > 7.2 && x > -0.55 ? 'petal' : 'rose';
  }
  const r = Math.hypot(x, y);
  const t = Math.atan2(y, x) + r * 0.18;
  if (
    r < 4.5 &&
    z < 2.9 - r * 0.42 &&
    z > Math.max(0.5 - r * 0.12, r - 4.2) &&
    (r < 1.65 || Math.cos(t * 8) > 0.2 - (4.5 - r) * 0.17)
  ) {
    return z > 1.2 ? 'rose' : Math.floor(r * 3) % 3 === 0 ? 'petal' : 'cherry';
  }
  if (ellipsoid(x - 2.55, y + 1.23, z - 2.2, 1.37, 0.7, 1.35)) return 'rose';
  return null;
});

const zipcat = model('zipcat', 16, 9, 11, (x, y, z) => {
  const side = Math.abs(y);
  if (x < -2.28 && x > -6.45) {
    const d = -x - 2.28;
    if (Math.hypot(y - Math.sin(d * 0.87) * 1.15, z - 4.1 - d * 0.95) < 0.72)
      return d > 3.48 ? 'sun' : Math.floor(d * 1.28) % 2 ? 'ginger' : 'orange';
  }
  const ear = (z - 6.92) / 2.72;
  if (
    ear > 0 &&
    ear < 1 &&
    ellipsoid(x - 1.53, side - 1.1 - ear * 0.61, 0, 1.03 * (1 - ear) + 0.21, 0.85 * (1 - ear) + 0.14, 1)
  ) {
    return x > 1.62 ? 'coral' : 'orange';
  }
  if (ellipsoid(x - 3.4, y, z - 5.74, 0.98, 1.18, 0.71)) return x > 4.06 && side < 0.42 ? 'plum' : 'canvas';
  if (ellipsoid(x - 2, y, z - 6.24, 1.96, 1.9, 1.65)) {
    if (x > 2.78 && z > 6.08 && z < 6.96 && Math.abs(side - 1.06) < 0.49) return 'plum';
    return z < 5.97 && x > 2 ? 'canvas' : z > 6.79 && Math.floor(y * 1.8 + 0.5) % 2 === 0 ? 'apricot' : 'orange';
  }
  if (ellipsoid(x - 1.37, y, z - 4.93, 0.97, 1.74, 0.82)) return 'teal';
  if (ellipsoid(x + 0.27, y, z - 3.42, 2.98, 1.63, 1.62))
    return z < 3.13 ? 'canvas' : Math.floor((x + z * 0.38) * 1.3) % 3 === 0 ? 'ginger' : 'orange';
  return null;
});

const rampart = model('rampart', 14, 12, 12, (x, y, z) => {
  const side = Math.abs(y);
  if (
    side > 1.28 &&
    side < 4.26 &&
    Math.hypot(x - 2.76 + side * 0.29, z - 7.2 - (side - 1.62) ** 2 * 0.48) < 1.04 - (side - 1.2) * 0.27
  )
    return 'ivory';
  if (ellipsoid(x - 3.57, y, z - 5.25, 1.09, 1.65, 1.02))
    return x > 3.99 && Math.abs(side - 0.85) < 0.37 && z > 5.4 ? 'hoof' : 'ivory';
  if (ellipsoid(x - 2.24, y, z - 6.09, 1.96, 2.03, 2)) {
    if (x > 2.85 && z > 5.8 && z < 6.69 && Math.abs(side - 1.36) < 0.56) return 'plum';
    return z > 6.88 && side < 1.07 ? 'armor' : 'steel';
  }
  if (ellipsoid(x + 0.65, y, z - 4.06, 3.47, 2.18, 2.58)) {
    if (z > 4.52 && x < 1.24)
      return Math.abs(x + 1.8) < 0.32 || Math.abs(x - 0.45) < 0.23 ? 'copper' : z > 6 ? 'armor' : 'steel';
    return 'steel';
  }
  if (ellipsoid(x + 4.05, y + 0.52, z - 3.54, 1.66, 0.47, 0.56)) return x < -4.8 ? 'hoof' : 'steel';
  return null;
});

const latticewing = model('latticewing', 12, 8, 12, (x, y, z) => {
  const side = Math.abs(y);
  if (ellipsoid(x - 0.6, side - 1.21, z - 9.88, 0.62, 0.57, 0.65)) return 'sun';
  if (z > 7.1 && z < 10.1 && Math.hypot(x - 0.6, side - 0.72 - (z - 7.3) * 0.19) < 0.24) return 'stripe';
  if (ellipsoid(x - 0.82, y, z - 6.83, 1.87, 1.91, 1.75)) {
    if (x > 1.62 && z > 6.1 && z < 7.22) {
      if (Math.abs(side - 0.97) < 0.46) return 'plum';
      return 'ivory';
    }
    return 'bee';
  }
  if (ellipsoid(x + 0.38, y, z - 4.49, 2.95, 1.83, 1.88))
    return x > 0.24 && z > 4.92 ? 'grape' : Math.floor((x + z * 0.33) * 1.28 + 10) % 2 ? 'bee' : 'stripe';
  if (z > 1.9 && z < 3.7 && Math.abs(x - 0.58 - (z - 2) * 0.47) < 0.44 && Math.abs(side - 1.15) < 0.53)
    return z < 2.65 ? 'stripe' : 'bee';
  return null;
});

const beeWing = model('lab-bee-wing', 8, 14, 11, (x, y, z) => {
  const side = Math.abs(y);
  const u = (side - 2.78) / 2.66;
  const v = z - 5.65 - side * 0.52;
  if (side < 0.75 || side > 5.48 || Math.abs(x + side * 0.38) > 0.58 || u * u + (v / 1.62) ** 2 > 1) return null;
  return Math.abs(v) < 0.24 || Math.abs(side - 3.75) < 0.24 || u * u + (v / 1.62) ** 2 > 0.71 ? 'wingVein' : 'wing';
});

const mossback = model('mossback', 13, 10, 13, (x, y, z) => {
  const side = Math.abs(y);
  if (z > 8.7 && ellipsoid(x - 1.47, side - 0.91 - (z - 9) * 0.23, z - 9.82, 0.63, 0.48, 1.59))
    return x > 1.54 ? 'lavender' : 'lilac';
  if (ellipsoid(x - 2.9, y, z - 7.42, 0.81, 0.94, 0.73)) return x > 3.42 && side < 0.36 ? 'plum' : 'canvas';
  if (ellipsoid(x - 2, y, z - 7.98, 1.61, 1.47, 1.4)) {
    if (x > 2.56 && z > 7.49 && z < 8.42 && Math.abs(side - 0.93) < 0.38) return 'plum';
    return z > 8.34 ? 'lavender' : 'lilac';
  }
  if (ellipsoid(x + 1.84, y, z - 6.43, 1.73, 1.66, 0.9)) return z > 6.26 ? 'leaf' : 'copper';
  if (
    ellipsoid(x + 1.47, y - 0.57, z - 7.31, 0.84, 0.69, 0.53) ||
    ellipsoid(x + 2.48, y + 0.52, z - 7.14, 0.72, 0.68, 0.57)
  )
    return 'mint';
  if (ellipsoid(x - 1.42, y, z - 5.65, 1.13, 1.22, 2.35)) return z < 5.56 ? 'grape' : x > 1.59 ? 'canvas' : 'lilac';
  if (ellipsoid(x + 0.76, y, z - 4.22, 2.98, 1.87, 1.83)) return x > 1.15 ? 'grape' : z < 3.89 ? 'lilac' : 'lavender';
  if (ellipsoid(x + 3.75, y, z - 5.16, 1, 0.82, 1.04)) return 'lavender';
  return null;
});

const patchbyte = model('patchbyte', 10, 10, 12, (x, y, z) => {
  const side = Math.abs(y);
  if (ellipsoid(x + 0.7, y - 0.95, z - 10.65, 0.59, 0.6, 0.62)) return 'cyan';
  if (z > 8.75 && z < 10.5 && Math.hypot(x + 0.7, y - 0.95) < 0.26) return 'gold';
  if (side > 2.19 && side < 2.75 && Math.hypot(x + 0.25, z - 7.34) < 0.96) return side > 2.53 ? 'gold' : 'grape';
  if ((x / 2.05) ** 4 + (y / 2.36) ** 4 + ((z - 7.35) / 1.78) ** 4 < 1) {
    if (x > 1.45 && side < 1.84 && z > 6.25 && z < 8.34) {
      return Math.abs(side - 0.87) < 0.47 && z > 6.65 && z < 7.77 ? 'cyan' : 'screen';
    }
    return z > 8.19 && x > 0.72 && side > 1.12 ? 'copper' : z > 7.85 ? 'panel' : 'violet';
  }
  if (ellipsoid(x, side - 1.83, z - 4.04, 0.68, 0.72, 1.38)) return z < 3.26 ? 'ivory' : z > 4.25 ? 'violet' : 'gold';
  if (ellipsoid(x, y, z - 3.98, 1.62, 1.57, 1.63)) {
    if (z > 5 && x > -0.66) return 'rust';
    if (x > 1.09 && side + Math.abs(z - 4.15) < 0.98) return side + Math.abs(z - 4.15) < 0.61 ? 'cyan' : 'gold';
    return 'violet';
  }
  return null;
});

export function actorModels(pal, fine) {
  for (const [name, color] of Object.entries(COLORS)) pal.add(`actor-${name}`, color);
  const actors = Object.entries(HUMANS).map(([name, clothes]) => human(name, clothes));
  const legs = Object.entries(PETS)
    .filter(([, pet]) => pet.feet)
    .map(([name, pet]) => petLeg(name, pet));
  const parts = [];
  for (let step = 0; step < 5; step++) parts.push(humanLeg(step, 'plum'), humanLeg(step, 'slate'), trainerArm(step));
  const definitions = [
    ...actors,
    emberquill,
    kitewhisk,
    duplet,
    crosswake,
    zipcat,
    rampart,
    latticewing,
    mossback,
    patchbyte,
    beeWing,
    ...legs,
    ...parts,
  ];
  return definitions.map(def =>
    fine(
      {
        ...def,
        fn(x, y, z) {
          const color = def.fn(x, y, z);
          return color && `actor-${color}`;
        },
      },
      def.name === 'trainer' ||
        def.name === 'emberquill' ||
        def.name.startsWith('lab-trainer-') ||
        def.name.startsWith('lab-plum-')
        ? 3
        : 2
    )
  );
}

export function poseActor(add, kind, x, y, z, rot, phase, moving, running, reduced) {
  const animated = moving && !reduced;
  const stride = animated ? Math.sin(phase) : 0;
  const lift = animated ? Math.sin(phase * 2) * Math.sign(stride) : 0;
  const pace = running ? 1 : 0.72;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const human = Object.hasOwn(HUMANS, kind) ? HUMANS[kind] : null;
  const scale = human?.scale ?? 1;
  const place = (name, forward = 0, side = 0, up = 0) => {
    add(
      name,
      x + (forward * cos - side * sin) * scale,
      y + (forward * sin + side * cos) * scale,
      z + up * scale,
      rot,
      scale
    );
  };

  if (human) {
    const trainer = kind === 'trainer';
    const step = Math.round(stride * pace * 2);
    const bob = Math.abs(stride) * 0.22;
    const shoe = trainer ? 'plum' : 'slate';
    place(kind, 0, 0, bob);
    for (const side of [-1, 1]) {
      place(`lab-${shoe}-leg${2 + step * side}`, 0, side * 1.35, Math.max(0, lift * side) * 0.52 * pace);
      if (trainer) place(`lab-trainer-arm${2 - step * side}`, 0, side * 2.44, 4 + bob);
    }
    return;
  }

  const species = Object.hasOwn(PETS, kind) ? kind : 'emberquill';
  const pet = PETS[species];
  const bob = species === 'latticewing' ? stride * 0.55 : Math.abs(stride) * 0.32;
  place(species, 0, 0, bob);
  if (species === 'latticewing') place('lab-bee-wing', 0, 0, bob + lift * 0.65);
  pet.feet?.forEach(([forward, side], index) => {
    const sign = index === 0 || index === 3 ? 1 : -1;
    place(`lab-${species}-leg`, forward + stride * sign * 0.69 * pace, side, Math.max(0, lift * sign) * 0.42 * pace);
  });
}
