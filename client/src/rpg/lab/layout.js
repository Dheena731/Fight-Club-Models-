import { Art } from '../../../vendor/sprite-stack-engine/art.js';
import { exitLocked, regionObjects } from '../../../../shared/rpg/adventure.js';
import { resolveTrackedQuest } from '../../../../shared/rpg/questTracking.js';
import { activeStoryStage } from '../../../../shared/rpg/story.js';
import { enemies, landmarks } from './landmarks.js';
import { placeProp } from './props.js';

const { hash } = Art;
const half = Math.PI / 2;

function tiles({ x, y, w = 1, h = 1 }, visit, step = 1) {
  for (let ty = y; ty < y + h; ty += step) for (let tx = x; tx < x + w; tx += step) visit(tx, ty);
}

export function scenery(region, place) {
  const room = region.outdoor === false;
  const ridge = ['highlands', 'sunward'].includes(region.id);
  const { width, height } = region;
  const tree = (x, y, size = 1) => {
    const n = hash(x, y, 17);
    const kind = ridge || n < 0.18 ? 'pine' : n < 0.65 ? 'green' : n < 0.83 ? 'orange' : 'pink';
    place(kind, x, y, size * (0.78 + 0.4 * hash(x, y, 22)), n * 6);
  };
  function edge(x, y, side) {
    if (room) {
      const wall = place('roomWall', x, y, 1, side ? half : 0);
      if (y === height - 1) wall.zs = 0.25;
    } else if (ridge) place('rock', x, y, 1.65, hash(x, y, 19) * 5);
    else tree(x, y);
  }
  const spacing = room ? 1 : 2;
  for (let x = 0; x < width; x += spacing) {
    edge(x, 0, false);
    edge(x, height - 1, false);
  }
  for (let y = spacing; y < height - 1; y += spacing) {
    edge(0, y, true);
    edge(width - 1, y, true);
  }
  const climbs = (region.traversals || []).filter(l => l.kind === 'climb');
  for (const r of region.solid) {
    if (r.art === 'wall') tiles(r, (x, y) => place('roomWall', x, y, 1, r.h > r.w ? half : 0));
    else if (r.kind === 'trees' || (!r.kind && region.id === 'grove')) {
      tiles(r, (x, y) => tree(x + 0.4, y + 0.4), 2);
    } else if (r.kind === 'rock' || r.kind === 'ruins' || (!r.kind && ridge)) {
      tiles(
        r,
        (x, y) => {
          if (
            climbs.some(
              l => Math.abs(x - l.from.x) < 1.2 && y >= Math.min(l.from.y, l.to.y) && y <= Math.max(l.from.y, l.to.y)
            )
          )
            return;
          const stone = place('rock', x, y, 1.28, hash(x, y, 13) * 6);
          stone.zs = 1.25 + hash(x, y, 37);
        },
        1.45
      );
    } else {
      placeProp(r.kind ? r : { ...r, kind: 'archive-building' }, place);
    }
  }
  for (const r of region.decorations || []) {
    if (placeProp(r, place)) continue;
    if (r.kind === 'waterfall') tiles(r, (x, y) => place('stream', x, y, 1, 0, 2.05));
    else if (r.kind === 'stump') place('crates', r.x, r.y, 0.7);
    else
      tiles(r, (x, y) => place(r.kind === 'pebble' ? 'rock' : 'flowers', x, y, r.kind === 'pebble' ? 0.31 : 0.72), 1.5);
  }
  for (const r of region.terrain || []) {
    if (r.kind !== 'bridge') continue;
    tiles(r, (x, y) => place('span', x, y, 1, 0, 1.2));
    for (let x = r.x; x < r.x + r.w; x++) {
      for (const y of [r.y - 0.45, r.y + r.h - 0.55]) place('rail', x, y, 1, 0, 3.15);
    }
  }
  for (const l of region.traversals || []) {
    if (l.kind === 'climb' && l.from.y < l.to.y) {
      for (let y = l.from.y; y <= l.to.y; y++) place('ladder', l.from.x, y);
    } else if (l.kind !== 'climb')
      place('threshold', l.from.x, l.from.y, 1, Math.atan2(l.from.x - l.to.x, l.from.y - l.to.y));
  }
  // Frame Market Street without planting on walkable paths.
  if (region.id === 'frontier') {
    for (const [x, y] of [
      [34, 4],
      [41, 4],
      [45, 4],
      [51, 4],
      [54, 4],
      [60, 4],
    ])
      tree(x, y, 1.24);
    for (const [x, y] of [
      [35, 8],
      [39, 8],
      [46, 7],
      [50, 7],
      [55, 8],
      [59, 8],
    ])
      place('bush', x, y);
  }
}

export function populate(state, place) {
  const lead = resolveTrackedQuest(state, state.trackedQuest)?.next;
  for (const o of regionObjects(state)) {
    const { x, y, appearance, type } = o;
    const done = state.flags[o.discoveryFlag] || state.flags[o.task?.flag];
    const quest = (lead?.regionId === state.locationId && lead.objectId === o.id) || activeStoryStage(state, o);
    let height = 13;
    if (type === 'exit') {
      if (appearance === 'door') {
        place('threshold', x, y, 1, 0, 3.15);
        height = 4;
      } else {
        place('portal', x, y);
        if (exitLocked(state, o)) place('barrier', x, y, 1, 0, 6);
        if (o.transport === 'lift') {
          place('span', x, y, 1, 0, 1.3);
          place('dial', x, y, 0.55, 0, 15);
        }
        if (o.transport === 'ferry' && o.berth) {
          const b = o.berth;
          place('boatb', b.x + (b.w - 1) / 2, b.y + (b.h - 1) / 2, 1.15, 0, 2);
        }
        height = 19;
      }
    } else if (type === 'enemy' || o.encounterId) {
      place(enemies[o.encounterId] || 'wisp', x, y, 1.12);
      height = 16;
    } else if (type === 'npc') {
      place(
        'npc' + (o.tint === '#b9d9ae' ? 3 : (o.npcFrame ?? (o.id === 'guide' ? 0 : o.id === 'ranger' ? 1 : 2))),
        x,
        y,
        1,
        -half
      );
      height = 15;
    } else if (type === 'pickup') {
      place('gem', x, y, 0.85, 0, 4);
    } else if (['practice', 'arena', 'circuit'].includes(type)) {
      place(type, x, y);
    } else if (appearance === 'beehive') {
      place(o.valleyHive ? 'beehive' : 'flowers', x, y);
    } else if (appearance === 'festival-lantern' || appearance === 'sky-beacon') {
      const lit = o.valleyFinale ? state.flags.valleyComplete : state.flags.starsBeacon;
      place(lit ? 'lamp' : 'unlitLamp', x, y);
      height = 17;
    } else if (appearance && landmarks[appearance]) {
      place(landmarks[appearance], x, y, appearance === 'ribbon-tree' ? 0.8 : 1);
    } else if (type === 'landmark' || type === 'puzzle') {
      const dark = o.status === 'dark' || (o.id === 'relay' && !state.flags.relayRestored);
      place(dark ? 'unlitLamp' : 'lamp', x, y);
      height = 17;
    } else if (
      !placeProp({ kind: 'furniture', art: appearance || (type === 'rest' ? 'bench' : ''), x, y, w: 1, h: 1 }, place)
    ) {
      place('waypost', x, y, 0.85);
    }
    if (quest || (!done && !appearance && ['enemy', 'npc', 'landmark', 'puzzle'].includes(type))) {
      place('quest', x, y, quest ? 0.91 : 0.54, 0, 3 + height);
    }
  }
  if (state.locationId === 'frontier' && (state.flags.starsComplete || state.flags.valleyComplete)) {
    for (let x = 11; x < 20; x++) place('pennant', x, 12, 1, 0, 17);
  }
  if (state.locationId === 'orchard' && state.flags.orchardStamp) {
    for (const [x, y] of [
      [13, 18],
      [16, 20],
      [27, 18],
      [29, 21],
    ])
      place('flowers', x, y);
  }
  if (state.locationId === 'sunward' && state.flags.sunwardStamp) {
    for (const [x, y] of [
      [25, 11],
      [28, 15],
    ])
      place('lens', x, y, 0.65);
  }
  if (state.locationId === 'highlands' && state.flags.constellation) {
    for (const [x, y] of [
      [38, 32],
      [39, 31],
      [40, 32],
      [41, 31],
      [42, 32],
    ])
      place('quest', x, y, 0.38);
  }
}
