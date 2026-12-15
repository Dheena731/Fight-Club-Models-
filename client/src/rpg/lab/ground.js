import { Art } from '../../../vendor/sprite-stack-engine/art.js';
import { environmentGrid } from '../../lib/adventureEnvironment.js';

const { hash, noise } = Art;
export const GRID = 8;
const TILE = 32;
const PAD = 16;
export const worldX = x => PAD + (x + 0.5) * GRID;
export const worldY = (region, y) => PAD + (region.height - y - 0.5) * GRID;

// Precompute material and height once per art pixel. The art sampler also
// reads neighboring chunks to smooth the lighting across their seams.
export function terrain(region) {
  const cells = environmentGrid(region);
  const w = Math.ceil((region.width * GRID + 2 * PAD) / TILE) * TILE;
  const h = Math.ceil((region.height * GRID + 2 * PAD) / TILE) * TILE;
  const floor = new Uint8Array(w * h);
  const colors = Array(w * h);
  const room = region.outdoor === false;
  const ridge = ['highlands', 'sunward'].includes(region.id);
  const moss = region.id === 'grove';
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const tx = Math.floor((x - PAD) / GRID),
        ty = region.height - 1 - Math.floor((y - PAD) / GRID);
      const k = cells[ty]?.[tx];
      const r = hash(x, y, 7),
        n = noise(x / 9, y / 9, 7);
      const f = hash(x, y, 6);
      floor[i] = 3;
      if (!k && room) {
        colors[i] = 'void';
        floor[i] = 1;
      } else if (!k) {
        const coast = Math.min(x - PAD, y - PAD, PAD + region.width * GRID - x, PAD + region.height * GRID - y) + n * 5;
        floor[i] = coast > 0 ? 3 : coast > -6 ? 2 : 1;
        colors[i] = coast > 0 ? 'sand' : coast > -6 ? 'water2' : n < 0.5 ? 'sea' : 'sea2';
      } else if (k === 'water' || k === 'bridge') {
        floor[i] = 2;
        colors[i] = noise(x / 5, y / 5, 4) < 0.5 ? 'water' : 'water2';
      } else if (k === 'sand') colors[i] = 'sand';
      else if (k === 'wood') {
        const plank = Math.floor(y / 3);
        colors[i] =
          (x + plank * 5) % 18 === 0
            ? 'wood2'
            : hash(Math.floor((x + plank * 5) / 18), plank, 5) < 0.5
              ? 'oak'
              : 'oak2';
      } else if (k === 'stone' || (k === 'dirt' && region.id === 'archive')) {
        const row = Math.floor(y / 3);
        const v = hash(Math.floor((x + 2 * (row & 1)) / 5), row, 2);
        colors[i] = r < 0.035 ? 'pebble' : v < 0.17 ? 'pave2' : v < 0.72 ? 'pave1' : 'pave3';
      } else if (k === 'mud') colors[i] = r < 0.45 ? 'earth' : 'dirt2';
      else if (k === 'dirt') colors[i] = r < 0.08 ? 'pebble' : r < 0.55 ? 'dirt' : 'dirt2';
      else if (region.id === 'archive') colors[i] = n < 0.5 ? 'ruin' : 'ruin2';
      else if (ridge) colors[i] = n < 0.4 ? 'heath' : n < 0.7 ? 'heath2' : f < 0.06 ? 'stone2' : 'heath3';
      else
        colors[i] =
          f < 0.012
            ? 'flowerW'
            : f < 0.024
              ? 'flowerY'
              : f < 0.034
                ? 'flowerP'
                : n < 0.4
                  ? moss
                    ? 'moss'
                    : 'grass2'
                  : n < 0.7
                    ? 'grass1'
                    : moss
                      ? 'grass2'
                      : 'grass3';
    }
  const chunks = [];
  for (let cy = TILE / 2; cy < h; cy += TILE)
    for (let cx = TILE / 2; cx < w; cx += TILE) {
      chunks.push({
        cx,
        cy,
        w: TILE,
        h: TILE,
        layers: 3,
        ground: true,
        pad: 6,
        fn(x, y, z) {
          const gx = Math.floor(cx + x),
            gy = Math.floor(cy + y);
          if (gx < 0 || gy < 0 || gx >= w || gy >= h) return null;
          const i = gy * w + gx;
          return z >= floor[i] ? null : z < floor[i] - 1 ? 'earth' : colors[i];
        },
      });
    }
  return { chunks, floor, w, h };
}

export function shadowMap({ floor, w, h }, items) {
  const map = floor.map(height => 2 * height);
  for (const it of items) {
    const st = it.stack;
    if (st.def.noShadow || st.def.ground) continue;
    const cos = Math.cos(it.rot),
      sin = Math.sin(it.rot),
      unit = it.scale * st.k;
    for (let y = 0; y < st.h; y++)
      for (let x = 0; x < st.w; x++) {
        let z = st.n - 1;
        while (z >= 0 && !st.vox[(z * st.h + y) * st.w + x]) z--;
        if (z < 0) continue;
        const dx = (x + 0.5 - st.w / 2) * unit,
          dy = (y + 0.5 - st.h / 2) * unit;
        const gx = Math.floor(it.x + dx * cos - dy * sin),
          gy = Math.floor(it.y + dx * sin + dy * cos);
        const top = Math.min(255, Math.round((it.z + (z + 1) * unit * st.kz * (it.zs ?? 1)) * 2));
        const reach = unit >= 0.8 ? 1 : 0;
        for (let a = gx - reach; a <= gx + reach; a++)
          for (let b = gy - reach; b <= gy + reach; b++) {
            if (a >= 0 && a < w && b >= 0 && b < h) map[b * w + a] = Math.max(map[b * w + a], top);
          }
      }
  }
  return map;
}
