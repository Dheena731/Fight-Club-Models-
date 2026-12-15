const model = (name, w, h, layers, fn, smoothZ = false) => ({ name: `cogProp${name}`, w, h, layers, fn, smoothZ });
const abs = Math.abs;
const box = (x, y, hx, hy) => abs(x) < hx && abs(y) < hy;
const boards = (x, bright = 'wood', dark = 'wood2') => (Math.floor((x + 50) / 1.6) % 4 ? bright : dark);

function mill() {
  return model('Mill', 24, 18, 18, (x, y, z) => {
    const ax = abs(x),
      ay = abs(y);
    if (z > 8 && box(x - 5, y - 1, 1.45, 1.35)) return z === 17 ? 'stoneD' : 'stone3';
    if (z < 2 && box(x, y, 8.2, 5.2)) return boards(x + y, 'stone2', 'stone3');
    if (z < 9 && box(x, y, 7.8, 4.8)) {
      if (y < -4 && ax < 1.25 && z < 6) return ax < 0.25 ? 'propTeal' : 'propTealDark';
      if (y < -4 && abs(ax - 4.5) < 1.4 && z > 3 && z < 7) return z === 5 ? 'timber' : 'window';
      if (ax > 7.1 || z === 8 || z === 2) return 'timber';
      return boards(x, 'plaster', 'plaster2');
    }
    const eave = 5.9 - (z - 9) * 0.91;
    if (z < 9 || ax > 8.8 || ay > eave) return null;
    return ay > eave - 1.1 || z > 13 ? boards(x + z, 'tile1', 'tile2') : 'plaster2';
  });
}

function observatory() {
  return model(
    'Observatory',
    26,
    26,
    24,
    (x, y, z) => {
      const r = Math.hypot(x, y);
      if ((z < 1 && box(x, y + 8, 3.2, 3.3)) || (z < 2 && box(x, y + 7, 2.8, 2.8))) return 'stone2';
      if (z < 2 && r < 9.15) return 'stone3';
      if (z < 10.5 && r < 8.4) {
        if (y < -6 && abs(x) < 1.8 && z < 6.5) return abs(x) < 0.25 || z > 5.7 ? 'propBrass' : 'propTealDark';
        if (r > 7 && z > 4.1 && z < 7.5 && (abs(abs(x) - 5.8) < 1 || abs(y - 1) < 0.8)) return 'window';
        return z > 9.6 || z < 2.5 ? 'tile2' : boards(Math.atan2(y, x) * 7 + Math.floor(z / 2), 'plaster', 'plaster2');
      }
      const lens = Math.hypot(y, z - (16.2 + x * 0.65));
      if (x > 0.2 && x < 9 && lens < (x > 7.5 ? 1.25 : 0.95))
        return x > 8.2 && lens < 0.75 ? 'propGlass' : x > 7.5 || x < 2 ? 'propBrass' : 'timber';
      if (z >= 10.5 && Math.hypot(x, y, (z - 10.5) * 1.28) < 8.5) {
        if (x > 0 && abs(y) < 0.75) return 'iron';
        return abs(z - 11.2) < 0.45 || abs(Math.sin(Math.atan2(y, x) * 4)) < 0.17 ? 'propCopper' : 'propTeal';
      }
      return null;
    },
    true
  );
}

function smithy(name, siding = 'stone3') {
  return model(name, 24, 18, 20, (x, y, z) => {
    const ax = abs(x),
      ay = abs(y);
    if (box(x - 5.4, y - 1.5, z === 18 ? 1.8 : 1.45, 1.45) && z >= 6 && z < 19)
      return z === 18 ? 'stoneD' : boards(x + z, 'stone2', 'stone3');
    if (z < 7 && box(x, y, 8.8, 5.8)) {
      if (y < -4 && Math.hypot((x + 3) * 0.84, Math.max(0, z - 2.5)) < 2.1)
        return z < 2 ? boards(x, 'fire', 'fire2') : 'iron';
      if (y < -4 && abs(x - 2.5) < 1.6 && z > 2 && z < 5) return 'window';
      if (z === 0 || z === 6 || abs(ax - 8) < 0.65) return 'timber';
      return boards(x + y + Math.floor(z / 2), siding, 'stone2');
    }
    if (z < 7 || ax > 9.8 || ay > 6.5 - (z - 7) * 1.37) return null;
    return boards(x + Math.floor(z / 2), 'propSlate', 'iron');
  });
}

function barn(name, roof, wall) {
  return model(name, 24, 19, 17, (x, y, z) => {
    const ax = abs(x),
      ay = abs(y);
    if (z < 9 && box(x, y, 8, 6.2)) {
      if (y < -5 && ax < 2.9 && z < 7.7) {
        if (abs(ax - (z + 0.5) * 0.35) < 0.45 || z === 0 || z === 6) return 'plaster2';
        return ax < 0.37 ? 'iron' : boards(x, 'timber', 'wood2');
      }
      if (ax > 7.3 || z === 8 || z === 0) return 'plaster2';
      return boards(x + y, wall, 'wood2');
    }
    const eave = 7.2 - (z - 9) * 1.1;
    if (z < 9 || ax > 9 || ay > eave) return null;
    return ay < eave - 1.3 && ay > 0.4 ? wall : boards(x + z, roof, 'propSlate');
  });
}

function greenhouse() {
  return model('Greenhouse', 20, 17, 14, (x, y, z) => {
    const ax = abs(x),
      ay = abs(y);
    if ((z < 6 && !box(x, y, 8.7, 5.7)) || (z >= 6 && (ax > 9 || ay > 6.3 - (z - 6) * 0.94))) return null;
    if (z < 2) return 'stone2';
    if (z < 6 && y < -4.5 && ax < 1.3) return ax < 0.3 || z === 5 ? 'wood2' : 'propTeal';
    if (z === 5 || z >= 12 || ax > 8 || abs(((x + 9) % 4.5) - 2.25) < 0.37) return 'timber';
    if (z < 6 && ax < 7.1 && ay < 4.8) return null;
    if (z >= 6 && ay < 5.1 - (z - 6) * 0.94) return null;
    return boards(x + y, 'propGlass', 'propTeal');
  });
}

function stall(name, cloth, goods) {
  return model(name, 18, 12, 14, (x, y, z) => {
    const ax = abs(x),
      ay = abs(y);
    if (z >= 9 && z <= 12 && Math.floor(12 - ay * 0.55) === z) return Math.floor((x + 15) / 2) % 2 ? 'canvas' : cloth;
    if (ax > 7.6 || ay > 4.5) return null;
    if (z < 11 && ax > 6.7 && ay > 3.5) return 'timber';
    if (z < 4 && y < -1) return z === 3 ? 'wood' : 'wood2';
    if (z === 4 && y < -1 && y > -4) return goods[Math.floor((x + 8) / 2) % goods.length];
    return null;
  });
}

const wheel = model(
  'Wheel',
  5,
  20,
  20,
  (x, y, z) => {
    if (abs(x) > 1.2) return null;
    const r = Math.hypot(y, z - 10),
      t = Math.atan2(y, z - 10);
    if (r < 1.35) return 'iron';
    if (r > 9.4) return null;
    return r > 7.7 ? boards(x + Math.floor(t * 5), 'wood2', 'timber') : abs(Math.sin(5 * t)) < 0.13 ? 'wood' : null;
  },
  true
);

const awning = model('Awning', 18, 6, 9, (x, y, z) => {
  const ax = abs(x);
  if (ax > 7.6) return null;
  if (ax > 7 && y < -1.4 && z < 6) return 'timber';
  return z === Math.floor(7 + y * 0.45) ? (Math.floor(x / 1.6) % 2 ? 'canvas' : 'tile1') : null;
});

const clinicSign = model('ClinicSign', 6, 3, 7, (x, y, z) => {
  if (abs(y) > 0.76) return null;
  if (abs(x) > 2.4 || z === 0 || z === 6) return 'timber';
  return (abs(x) < 0.6 && z > 1 && z < 5) || (z === 3 && abs(x) < 1.8) ? 'canvas' : 'propTeal';
});

const fountain = model(
  'Fountain',
  23,
  23,
  15,
  (x, y, z) => {
    const r = Math.hypot(x, y);
    if (r < 10 && z < 2.3) return r > 8.3 ? 'stone1' : z < 1 ? 'stone3' : 'water';
    if (r < 1 && z < 13) return z > 11.5 ? 'propGlass' : 'water';
    if (r < 2.1 && z < 10) return 'stone2';
    if (r < 5.1 && z > 6 && z < 8) return z > 7 && r < 4 ? 'water2' : 'stone1';
    return null;
  },
  true
);

const well = model('Well', 16, 14, 16, (x, y, z) => {
  const r = Math.hypot(x, y);
  if (z < 4 && r < (z === 3 ? 4.85 : 4.5))
    return z > 1 && r < 3.1 ? null : r < 2.8 ? 'water2' : boards(x + y + z, 'stone2', 'stone3');
  if (z < 13 && box(abs(x) - 4.1, y, 0.67, 0.65)) return 'wood2';
  if (z === 7 && abs(x) < 5.2 && abs(y) < 0.65) return abs(x) > 4.1 ? 'iron' : 'wood';
  if (z >= 4 && z < 7 && r < 0.45) return 'sand';
  return z >= 11 && abs(x) < 6.4 && abs(y) < 4.7 - (z - 11) * 1.05 ? boards(x + z, 'tile1', 'tile2') : null;
});

const bench = model('Bench', 11, 6, 5, (x, y, z) => {
  if (!box(x, y, 4.8, 2.05)) return null;
  if (z === 2 || (z > 2 && y > 1)) return boards(y + z, 'wood', 'wood2');
  return z < 2 && abs(x) > 3.2 && abs(y) < 1.35 ? 'wood2' : null;
});

const chair = model('Chair', 6, 6, 7, (x, y, z) => {
  if (!box(x, y, 2.4, 2.25)) return null;
  if (z === 2) return 'wood';
  if (z < 2) return abs(x) > 1.5 && abs(y) > 1.4 ? 'timber' : null;
  return y > 1.3 && (abs(x) > 1.5 || z === 5 || z === 6) ? 'wood2' : null;
});

const bed = model('Bed', 12, 19, 8, (x, y, z) => {
  if (!box(x, y, 5.4, 8.7)) return null;
  if (y > 7.6 || (y < -7.6 && z < 4)) return z > 6 ? 'wood2' : 'timber';
  if (z < 2) return abs(x) > 4.25 && abs(y) > 6.6 ? 'timber' : null;
  if (z === 2) return 'wood';
  if (abs(x) > 4.95 || z > 5) return null;
  if (y > 3 || z === 3) return z < 5 || box(x, y - 5, 3.6, 1.7) ? 'canvas' : null;
  return (Math.floor((x + 5) / 2.2) + Math.floor((y + 9) / 2.5)) % 2 ? 'propTeal' : 'propQuilt';
});

function table(name, width, depth) {
  return model(name, width + 2, depth + 2, 9, (x, y, z) => {
    if (!box(x, y, width / 2, depth / 2)) return null;
    if (z === 6 || z === 5) return boards(x, 'wood', 'wood2');
    if (z < 5) return abs(x) > width / 2 - 1.7 && abs(y) > depth / 2 - 1.7 ? 'timber' : null;
    if (box(x, y, 1.4, 1) && z === 7) return 'canvas';
    if (box(x + 2, y + 0.5, 0.65, 0.65) && z < 9) return 'propCopper';
    return box(x - 2, y - 0.5, 0.68, 0.68) && z < 8 ? 'propTealDark' : null;
  });
}

const bookColors = ['propTeal', 'propCopper', 'canvas', 'propSlate', 'propRug', 'wheat2'];
const shelf = model('Shelf', 9, 6, 13, (x, y, z) => {
  if (!box(x, y, 4.15, 2.45)) return null;
  if (z % 4 === 0 || abs(x) > 3.55 || y > 1.55) return boards(x, 'wood', 'timber');
  const b = Math.floor((x + 4) / 0.94),
    row = Math.floor(z / 4);
  if (y < -1.75 || b === 1 + row * 2 || (z % 4 === 3 && b % 4 === row)) return null;
  return bookColors[(b + row * 3) % bookColors.length];
});

const counter = model('Counter', 11, 7, 9, (x, y, z) => {
  if (z > 6) return box(x + 1.8, y, 1.5, 1.1) && z === 7 ? 'propBrass' : null;
  if (!box(x, y, 4.8, 2.8)) return null;
  if (z === 6 || z === 0) return 'timber';
  if (z === 5 && y < -2.15 && abs(x) < 2.9) return 'propBrass';
  return boards(x, 'wood', 'wood2');
});

const stove = model('Stove', 15, 13, 16, (x, y, z) => {
  const ax = abs(x),
    ay = abs(y);
  if (z > 9) return box(x, y - 1, z === 15 ? 2.45 : 1.9, 2) ? 'stone3' : null;
  if (z < 2 && box(x, y + 0.8, 6, 5.35)) return 'stone2';
  if (!box(x, y, z > 7 ? 5.65 : 5.25, z > 7 ? 4.4 : 4.1)) return null;
  if (y < 0 && z > 1 && Math.hypot(ax, Math.max(0, z - 4)) < 2.45)
    return z < 4 && (z === 2 || ax < 1.4) ? boards(x, 'fire', 'fire2') : 'iron';
  return z === 8 || (ax > 4.4 && ay < 3) ? 'stone3' : boards(x + y + Math.floor(z / 2), 'stone1', 'stone2');
});

const loom = model(
  'Loom',
  22,
  15,
  13,
  (x, y, z) => {
    const ax = abs(x),
      ay = abs(y);
    if (!box(x, y, 9.75, 6.35)) return null;
    if (ax > 8 && ay > 4.65) return 'timber';
    if (ay > 4.7 && (z === 4 || z === 11)) return 'wood';
    if (ax <= 8 && abs(z - (7.1 + y * 0.54)) < 0.68) return boards(x, 'propQuilt', 'propTeal');
    return ax > 7.2 && z === 8 ? 'wood2' : null;
  },
  true
);

function rug(name, depth) {
  return model(name, 51, depth + 2, 1, (x, y) => {
    if (!box(x, y, 24.9, depth / 2)) return null;
    const edge = Math.min(24.9 - abs(x), depth / 2 - abs(y));
    if (abs(x) > 23.75) return Math.floor(y + 20) % 2 ? 'canvas' : null;
    if (edge < 1 || (edge > 2 && edge < 2.6)) return 'wheat3';
    const r = abs(((x + 28) % 9) - 4.5) + abs(y);
    return r < 2.6 ? 'canvas' : r < 4.1 ? 'propCopper' : 'propRug';
  });
}

const workbench = model('Workbench', 16, 9, 10, (x, y, z) => {
  if (!box(x, y, 7.4, 4.1)) return null;
  if (z > 6) {
    if (box(x + 4.5, y + 0.8, 1.9, 1.5)) return z === 8 ? 'iron' : 'iron2';
    return z === 7 && box(x - 3, y - 1.5, 1.6, 0.85) ? 'propBrass' : null;
  }
  if (z > 4 || (z === 2 && y > 0.5)) return boards(x, 'wood', 'wood2');
  return abs(x) > 5.8 && abs(y) > 2.7 ? 'timber' : null;
});

const telescope = model(
  'Telescope',
  12,
  12,
  14,
  (x, y, z) => {
    if (z < 7) {
      const u = (7 - z) * 0.48;
      if (box(x + u, abs(y) - u, 0.58, 0.58) || box(x - u, y, 0.62, 0.62)) return 'timber';
    }
    const r = Math.hypot(y, z - (8.6 + x * 0.63));
    if (abs(x) < 4.35 && r < (x > 3.5 ? 1.3 : 0.96))
      return x > 3.9 && r < 0.67 ? 'propGlass' : x > 3.5 || x < -3.55 ? 'propBrass' : 'propCopper';
    return null;
  },
  true
);

const clock = model(
  'Clock',
  5,
  4,
  9,
  (x, y, z) => {
    if (abs(y) > 1.35 || abs(x) > 1.7 || (z > 7 && Math.hypot(x, z - 7) > 1.75)) return null;
    if (y < -0.45 && Math.hypot(x, z - 6.35) < 1.15)
      return (abs(x) < 0.31 && z > 6.1) || (abs(z - 6) < 0.3 && x > 0) ? 'timber' : 'canvas';
    if (y < -0.45 && z > 1.5 && z < 4.8 && abs(x) < 0.82)
      return abs(x) < 0.35 || abs(z - 2) < 0.45 ? 'propBrass' : 'iron';
    return 'wood2';
  },
  true
);

const book = model('Book', 7, 5, 3, (x, y, z) => {
  if (!box(x, y, 2.75, 1.85) || (z === 0 && abs(x) > 2.6)) return null;
  return z === 0 || (z === 2 && abs(x) < 0.22) ? 'propRug' : 'canvas';
});

const barrel = model('Barrel', 7, 7, 7, (x, y, z) => {
  const r = Math.hypot(x, y);
  if (r > 2.7 - abs(z - 3) * 0.17) return null;
  if ((z === 1 || z === 5) && r > 1.7) return 'iron';
  return boards(Math.atan2(y, x) * 2, 'wood', 'wood2');
});

function pot(name, wide = false) {
  const hx = wide ? 5.1 : 2.55;
  return model(
    name,
    wide ? 12 : 7,
    7,
    7,
    (x, y, z) => {
      const r = Math.hypot(wide ? Math.max(0, abs(x) - hx + 2.55) : x, y);
      if (z < 3 && r < 2 + z * 0.2) return z > 2 && r < 1.75 ? 'earth' : z < 1 ? 'tile2' : 'tile1';
      const stem = Math.hypot(wide ? ((x + 7.5) % 3) - 1.5 : x, y);
      if (z > 2 && abs(x) < hx && stem < 2.05 - abs(z - 4) * 0.48) {
        return z > 4.7 ? (x < 0 ? 'flowerW' : 'flowerP') : boards(y, 'leaf1', 'leaf3');
      }
      return null;
    },
    true
  );
}

const basket = model(
  'Basket',
  7,
  6,
  5,
  (x, y, z) => {
    const r = Math.hypot(x, y * 1.2);
    if (z < 2.6 && r < 2.5 + z * 0.2) return z > 1.35 && r < 1.85 ? 'flowerY' : boards((x + y) * 2, 'wood', 'dirt');
    return z < 4.5 && abs(x) < 0.48 && abs(Math.hypot(y, z - 2.4) - 1.85) < 0.43 ? 'wood2' : null;
  },
  true
);

const mailbox = model('Mailbox', 6, 6, 9, (x, y, z) => {
  if (z < 5) return box(x, y, 0.58, 0.68) ? 'timber' : null;
  if (!box(x, y, z > 7 ? 1.7 : 2.05, 2.2)) return null;
  if ((x > 1.4 && y > 0.6 && z === 6) || (y < -1.3 && abs(x) < 0.85 && z === 6)) return 'propBrass';
  return z === 8 ? 'propTeal' : 'propTealDark';
});

const anvil = model('Anvil', 10, 7, 7, (x, y, z) => {
  if (z < 2) return box(x, y, 2.45, 2.4) ? 'wood2' : null;
  if (z < 4) return box(x, y, z === 2 ? 2.05 : 1.5, z === 2 ? 1.55 : 1) ? 'iron' : null;
  if (x < -1) return x > -4.7 && abs(y) < (x + 5) * 0.41 && z === 5 ? 'iron2' : null;
  return box(x - 0.6, y, 2.45, 1.55) && z < 6 ? (z === 5 ? 'iron2' : 'iron') : null;
});

const logs = model(
  'Logs',
  12,
  7,
  6,
  (x, y, z) => {
    for (const [cx, cy, cz, length] of [
      [0, -1.7, 1, 4.75],
      [0.55, 0.9, 1, 4.7],
      [-0.55, 0, 2.9, 4.15],
    ]) {
      const r = Math.hypot(y - cy, z - cz);
      if (abs(x - cx) < length && r < 1.45)
        return abs(x - cx) < length - 0.65 || r > 1.25 ? 'timber' : r < 0.62 ? 'wood' : 'dirt';
    }
    return null;
  },
  true
);

const hay = model(
  'Hay',
  12,
  8,
  6,
  (x, y, z) => {
    if (!box(x, y, 4.9 - abs(z - 2) * 0.23, 3 - abs(z - 2) * 0.25)) return null;
    return abs(abs(x) - 2.7) < 0.42 ? 'wood' : boards(y * 2 + z + x, 'wheat2', 'wheat1');
  },
  true
);

const fence = model('Fence', 8, 3, 6, (x, y, z) => {
  if (box(x + 3.3, y, 0.68, 0.9) && z < 6) return z === 5 ? 'wood' : 'wood2';
  return abs(y) < 0.58 && (z === 2 || z === 4) ? 'wood' : null;
});

const crop = model('Crop', 8, 8, 4, (x, y, z) => {
  if (abs(y) > 2.9) return null;
  if (z === 0) return boards(y, 'earth', 'wood2');
  const u = ((x + 4) % 2.7) - 1.35,
    v = abs(y) - 1.4;
  if (Math.hypot(u, v) > (z === 1 ? 1 : z === 2 ? 1.23 : 0.56)) return null;
  return z === 1 ? 'leaf2' : u > 0 ? 'leaf1' : 'leaf3';
});

const clothesline = model('Clothesline', 22, 4, 12, (x, y, z) => {
  if (!box(x, y, 10, 0.8)) return null;
  if (abs(x) > 9.15) return z === 11 ? 'wood' : 'timber';
  const top = 9 + Math.floor(abs(x) * 0.23);
  if (z === top) return abs(y) < 0.43 ? 'sand' : null;
  if (z < 5 || z >= top || abs(y) > 0.38) return null;
  if (abs(x - 4.4) < 2.2) return z === 5 ? 'plaster2' : 'canvas';
  if (abs(x + 4.5) < (z > 7 ? 2.7 : 1.6)) return z === 6 ? 'propTealDark' : 'propQuilt';
  return null;
});

const boat = model('Boat', 22, 11, 5, (x, y, z) => {
  const r = (x / (8.2 + z * 0.52)) ** 2 + (y / (2.1 + z * 0.42)) ** 2;
  if (r > 1) return null;
  if (r > 0.63 || z < 1) return z === 4 ? 'wood' : boards(x, 'wood2', 'timber');
  if (z === 2 && abs(abs(x) - 3.9) < 1.05) return 'wood';
  return z === 3 && abs(y - x * 0.51) < 0.42 && x > -3.5 && x < 5.2 ? 'wood' : null;
});

const cart = model(
  'Cart',
  19,
  12,
  9,
  (x, y, z) => {
    const r = Math.hypot(x + 1.3, z - 2.65);
    if (abs(abs(y) - 4.5) < 0.65 && r < 2.85 && (r > 1.95 || r < 0.7 || abs(x + 1.3) < 0.37 || abs(z - 2.65) < 0.35))
      return r > 2.35 ? 'iron' : 'wood2';
    if (z >= 2 && z < 4 && abs(abs(y) - 2.85) < 0.42 && x > -5 && x < 8.6) return 'timber';
    if (z < 3 || !box(x + 0.9, y, 5.45, 3.6)) return null;
    if (z < 6 && (z === 3 || abs(y) > 2.95 || abs(x + 0.9) > 4.85)) return boards(x, 'wood', 'wood2');
    if (z >= 4 && Math.hypot(x + 3.5, y, (z - 4.4) * 1.45) < 2.4) return 'canvas';
    return z >= 4 && Math.hypot(x - 1.45, y, z - 4.65) < 1.7 ? 'leafO1' : null;
  },
  true
);

const dock = model('Dock', 8, 8, 4, (x, y, z) => {
  if (z === 1 || z === 2) return boards(x, 'wood', 'wood2');
  return z === 0 && box(x, y, 0.9, 0.9) ? 'timber' : null;
});

export function propModels(pal, fine, house, crates) {
  const paints = {
    propTeal: '#277477',
    propTealDark: '#245351',
    propQuilt: '#7bb6b8',
    propGlass: '#a5d8d1',
    propCopper: '#c34431',
    propBrass: '#deaa53',
    propRug: '#903944',
    propSlate: '#596675',
    propBarn: '#99564e',
    propThatch: '#d7a44c',
    propLilac: '#837288',
    propWallBlue: '#c5d8d4',
  };
  for (const [name, color] of Object.entries(paints)) pal.add(name, color);
  return [
    house('cogPropInn', 'propCopper', 'tile2'),
    house('cogPropClinic', 'propTeal', 'propTealDark'),
    house('cogPropShop', 'tile1', 'tile2'),
    house('cogPropKeeper', 'tile2', 'timber'),
    house('cogPropWeaver', 'propSlate', 'propTealDark'),
    house('cogPropCottage', 'tile1', 'tile2'),
    house('cogPropKitchen', 'propThatch', 'wood'),
    house('cogPropWash', 'propQuilt', 'propTeal'),
    house('cogPropArchive', 'propLilac', 'propSlate'),
    smithy('Forge'),
    smithy('Lodge', 'propWallBlue'),
    smithy('Kiln', 'propBarn'),
    barn('Barn', 'propTeal', 'propBarn'),
    barn('Boathouse', 'propSlate', 'propTeal'),
    greenhouse(),
    mill(),
    observatory(),
    wheel,
    awning,
    clinicSign,
    stall('StallRed', 'propCopper', ['propGlass', 'leaf1', 'canvas']),
    stall('StallTeal', 'propTeal', ['leaf3', 'flowerY', 'tile1']),
    fountain,
    well,
    bench,
    chair,
    bed,
    table('Table', 14, 9),
    table('LongTable', 22, 11),
    shelf,
    counter,
    stove,
    loom,
    rug('Rug', 21),
    rug('Runner', 14),
    workbench,
    telescope,
    clock,
    book,
    barrel,
    pot('Pot'),
    pot('Planter', true),
    basket,
    mailbox,
    anvil,
    logs,
    hay,
    fence,
    crop,
    clothesline,
    boat,
    cart,
    dock,
    { ...crates(), name: 'cogPropCrate' },
  ].map(def => fine(def, 2));
}

const storefronts = {
  '1 Market Street · Copper Kettle Inn': ['Inn', 3.02],
  '2 Market Street · Field Clinic': ['Clinic', 2.85],
  '3 Market Street · Miri’s Provisions': ['Shop', 2.85],
  'Old Keeper Hall': ['Keeper'],
  'Crossing Arena Lodge': ['Lodge'],
  '1 Hearth Row · Weaver’s House': ['Weaver'],
  'Blue Cottage · Bela’s Family': ['Weaver'],
  '1 Riverside Lane · Riverside Kitchen': ['Kitchen'],
  '2 South Lane · Wash House': ['Wash'],
  '3 South Lane · Clay & Kiln': ['Kiln'],
  '4 South Lane · Canal Boathouse': ['Boathouse'],
};
const buildings = {
  inn: 'Inn',
  townhouse: 'Weaver',
  shop: 'Shop',
  cottage: 'Cottage',
  greenhouse: 'Greenhouse',
  smithy: 'Forge',
  barn: 'Barn',
  house: 'Cottage',
  mill: 'Mill',
  observatory: 'Observatory',
  'archive-building': 'Archive',
};
const smallProps = {
  bench: ['Bench', 0.87],
  chair: ['Chair', 1.15],
  bed: ['Bed', 1.15],
  basket: ['Basket', 0.8],
  mailbox: ['Mailbox', 1.12],
  pot: ['Pot', 1.03],
  clock: ['Clock', 0.9],
  book: ['Book', 0.78],
  telescope: ['Telescope', 1.14],
  crate: ['Crate', 0.92],
  fountain: ['Fountain', 1.04],
  well: ['Well', 1.1],
};

export function placeProp(rect, place) {
  const { x, y, w = 1, h = 1, kind } = rect;
  const art = rect.art || kind;
  // Integer coordinates identify tile centers, while width and height count occupied tiles.
  const cx = x + (w - 1) / 2,
    cy = y + (h - 1) / 2;
  const add = (name, tx, ty, ...args) => place(`cogProp${name}`, tx, ty, ...args);
  if (kind === 'building' || ['house', 'mill', 'observatory', 'archive-building'].includes(kind)) {
    const [name, marketScale] = storefronts[rect.name] || [buildings[art]];
    if (!name) return false;
    const bodyWidth = ['Mill', 'Forge', 'Lodge', 'Kiln', 'Barn', 'Boathouse', 'Greenhouse'].includes(name) ? 18 : 15.5;
    const bodyDepth = name === 'Observatory' ? 18 : ['Barn', 'Boathouse'].includes(name) ? 13 : 11;
    const scale = marketScale || Math.min((w * 7.55) / bodyWidth, (h * 7.6) / bodyDepth, 3.25);
    const ty = cy + (marketScale ? 0.65 : name === 'Mill' ? 0 : 0.2);
    add(name, cx, ty, scale);
    if (name === 'Shop') add('Awning', cx, ty + scale * 0.74, scale * 0.78);
    if (name === 'Clinic') add('ClinicSign', cx + 1.88, ty + scale * 0.6, 1.32);
    if (name === 'Inn') add('Crate', cx - scale * 0.62, ty + 2, 1.2);
    if (name === 'Mill') {
      add('Wheel', cx - scale * 0.99, cy, 1.36);
      add('Crate', cx - scale * 0.71, cy + 2.65, 1.05, 0.37);
    }
    return true;
  }
  if (Object.hasOwn(smallProps, art)) {
    const [name, scale] = smallProps[art];
    add(name, cx, cy, scale);
    return true;
  }
  switch (art) {
    case 'stall':
      add(cx < 45 ? 'StallRed' : 'StallTeal', cx, cy, 1.18);
      break;
    case 'rug':
      add(h < 3 ? 'Runner' : 'Rug', cx, cy, w * 0.147, 0, 3.04);
      break;
    case 'stove':
      add('Stove', cx, cy, Math.min(w, h) * 0.63);
      break;
    case 'anvil':
      add('Anvil', cx, cy, w > 1 ? 1.19 : 0.82);
      break;
    case 'table':
      add(w > 3 ? 'LongTable' : 'Table', cx, cy, w > 3 ? 1.35 : 1.36);
      break;
    case 'loom':
      add('Loom', cx, cy, 1.26);
      break;
    case 'shelf': {
      const vertical = h > w;
      const length = vertical ? h : w;
      for (let i = 0; i < length; i++)
        add('Shelf', vertical ? cx : x + i, vertical ? y + i : cy, 1, vertical ? Math.PI / 2 : 0);
      break;
    }
    case 'counter': {
      const count = Math.ceil(w / 1.25);
      for (let i = 0; i < count; i++) add('Counter', x - 0.5 + ((i + 0.5) * w) / count, cy, (0.8 * w) / count);
      break;
    }
    case 'workbench': {
      const count = Math.ceil(w / 2.1);
      for (let i = 0; i < count; i++) add('Workbench', x - 0.5 + ((i + 0.5) * w) / count, cy, (w * 0.54) / count);
      break;
    }
    case 'barrel':
      add('Barrel', cx - (w > 1 ? 0.35 : 0), cy + (h > 1 ? 0.18 : 0), 1.17);
      if (w > 1) add('Barrel', cx + 0.35, cy - 0.25, 1.01);
      break;
    case 'logs':
    case 'planter':
    case 'hay': {
      const name = { logs: 'Logs', planter: 'Planter', hay: 'Hay' }[art];
      const count = Math.ceil(w / 2);
      for (let i = 0; i < count; i++) add(name, x - 0.5 + ((i + 0.5) * w) / count, cy, 1.08);
      break;
    }
    case 'clothesline': {
      const count = Math.ceil(w / 3);
      for (let i = 0; i < count; i++) add('Clothesline', x - 0.5 + ((i + 0.5) * w) / count, cy, (w * 0.39) / count);
      break;
    }
    case 'cart':
      add('Cart', cx, cy, w >= 3 ? 1.04 : 0.82);
      break;
    case 'boat':
      add('Boat', cx, cy, 1.03, h > w ? Math.PI / 2 : 0.1, 2.05);
      break;
    case 'dock':
    case 'fence':
    case 'crop': {
      const name = { dock: 'Dock', fence: 'Fence', crop: 'Crop' }[art];
      for (let dy = 0; dy < h; dy++)
        for (let dx = 0; dx < w; dx++) {
          add(name, x + dx, y + dy, 1, h > w && art === 'fence' ? Math.PI / 2 : 0, art === 'dock' ? 2.5 : 3);
        }
      break;
    }
    default:
      return false;
  }
  return true;
}
