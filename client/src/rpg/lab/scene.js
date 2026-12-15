import { Group, Scene, Vector3 } from 'three';
import { Art } from '../../../vendor/sprite-stack-engine/art.js';
import { Engine } from '../../../vendor/sprite-stack-engine/engine.js';
import { isAdventureWalkable } from '../../../../shared/rpg/adventure.js';
import { ADVENTURE_REGIONS } from '../../../../shared/rpg/adventureContent.js';
import { landscapeModels, pal, fine, house, crates } from './landscape.js';
import { actorModels, poseActor } from './actors.js';
import { propModels } from './props.js';
import { landmarkModels } from './landmarks.js';
import { worldX, worldY, terrain, shadowMap } from './ground.js';
import { scenery, populate } from './layout.js';
import { fieldCamera } from './camera.js';
import { startTrail, advance } from './travel.js';

const el = (38 * Math.PI) / 180,
  az = (-40 * Math.PI) / 180;
const daylight = {
  sun: [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)],
  sunCol: [1.38, 1.24, 1],
  skyCol: [0.4, 0.49, 0.64],
  bounceCol: [0.32, 0.27, 0.16],
  hazeCol: [0.8, 0.9, 0.98],
  hazeK: 0.25,
  glow: 0.3,
  exposure: 1,
  outer: [0.17, 0.56, 0.78],
  cloud: 0.5,
};
const interior = {
  ...daylight,
  outer: [0.09, 0.08, 0.14],
  cloud: 0,
  skyCol: [0.61, 0.54, 0.51],
  sunCol: [1.1, 0.92, 0.7],
};
const film = {
  dof: [0, 1e6, 0.5, 0.85],
  vignette: 0.3,
  grain: 0.006,
  exposure: 0.92,
  bloom: 0.25,
  knee: 1.3,
  grade: [0.45, 0.03, 1.4, 0.6],
};
const direction = { left: Math.PI, right: 0, up: Math.PI / 2, down: -Math.PI / 2 };
const models = [
  ...landscapeModels(),
  ...landmarkModels(),
  ...actorModels(pal, fine),
  ...propModels(pal, fine, house, crates),
];

export function createField(canvas, changeZoom) {
  const renderer = Engine.create(canvas);
  const gl = renderer.gl;
  const atlas = new Art.Atlas(4096);
  const stacks = Object.fromEntries(models.map(d => [d.name, Art.buildStack(d, pal, atlas, 3)]));
  renderer.setPalette(pal.bytes(), 1);
  // Only the final rows belong to terrain. Reuse the character and prop slices across region loads.
  const firstRow = atlas.y + atlas.rowH + 1;
  const view = fieldCamera(canvas, changeZoom);
  const scene = new Scene();
  const trainer = new Group(),
    companion = new Group();
  scene.add(trainer, companion, view.camera);
  const focus = new Vector3();
  const actorPosition = new Vector3();
  let shoulder = 0;
  const list = [],
    actors = Engine.itemPool();
  const ground = [],
    fixed = [],
    dynamic = [],
    smoke = [];
  let texture,
    region,
    trail,
    milestones,
    time = 0;
  const software = /swiftshader|llvmpipe/i.test(renderer.renderer);

  function placeIn(items) {
    return (name, x, y, scale = 1, rot = 0, z = 3) => {
      if (!stacks[name]) throw new Error('Unknown field model: ' + name);
      const item = Engine.item(stacks[name], worldX(x), worldY(region, y), z, rot, scale);
      items.push(item);
      return item;
    };
  }

  function enter(state) {
    region = ADVENTURE_REGIONS[state.locationId];
    trail = startTrail(state);
    shoulder = 0;
    ground.length = fixed.length = smoke.length = 0;
    const land = terrain(region);
    Object.assign(atlas, { x: 1, y: firstRow, rowH: 0 });
    for (const chunk of land.chunks) {
      const stack = Art.buildStack(chunk, pal, atlas, 3);
      ground.push(Engine.item(stack, chunk.cx, chunk.cy, 0, 0, 1));
    }
    if (!texture) texture = renderer.makeAtlas(atlas.data, atlas.size);
    else {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        firstRow,
        atlas.size,
        atlas.y + atlas.rowH - firstRow,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        atlas.data,
        firstRow * atlas.size * 4
      );
    }
    scenery(region, placeIn(fixed));
    for (const it of fixed) {
      const name = it.stack.name;
      if (/^cogProp(Inn|Mill|Clinic|Shop|Forge|Lodge|Kiln|Cottage|Weaver|Keeper)$/.test(name)) {
        const [dx, dy, dz] =
          name === 'cogPropMill' ? [5, 1, 18] : /Forge|Lodge|Kiln/.test(name) ? [5.4, 1.5, 19] : [4, 1.5, 16];
        smoke.push({ x: it.x + dx * it.scale, y: it.y + dy * it.scale, z: it.z + dz * it.scale });
      }
    }
    renderer.setHeightMap(shadowMap(land, fixed), land.w, land.h);
    milestones = null;
  }

  const add = (name, x, y, z, rot, scale) => actors.add(stacks[name], x, y, z, rot, scale);
  function position(node, point) {
    node.position.set(worldX(point.x), worldY(region, point.y), 3.25 + point.lift);
    node.rotation.z = direction[point.facing];
  }
  function draw(state, motion, dt, reduced) {
    if (region?.id !== state.locationId) enter(state);
    const key = JSON.stringify([state.flags, state.trackedQuest]);
    if (key !== milestones) {
      dynamic.length = 0;
      populate(state, placeIn(dynamic));
      milestones = key;
    }
    const completed = advance(trail, state, dt, motion.running, reduced);
    position(trainer, trail.player);
    position(companion, trail.follower);
    focus.copy(trainer.position);
    focus.z = 9;
    const projection = view.aim(focus, region, motion.zoom ?? 1, dt, reduced);
    const { r, u } = projection.matrices;
    // A one-tile trail can project directly behind the trainer. Let the
    // companion take the open shoulder without cutting across a blocked tile.
    const deltaX = companion.position.x - trainer.position.x;
    const deltaY = companion.position.y - trainer.position.y;
    const separation = deltaX * r[0] + deltaY * r[1];
    const space = Math.max(0, 7.3 - Math.abs(separation));
    let offset = 0;
    if (space > 0 && !state.traversal) {
      const x = Math.round(trail.follower.x),
        y = Math.round(trail.follower.y);
      const preferred = separation > 0 ? 1 : -1;
      for (const sign of [preferred, -preferred]) {
        if (isAdventureWalkable(state, x + sign, y)) {
          offset = sign * Math.min(5, space / r[0]);
          break;
        }
      }
    }
    shoulder = reduced || !dt ? offset : shoulder + (offset - shoulder) * (1 - Math.exp(-dt / 65));
    companion.position.x += shoulder;
    scene.updateMatrixWorld();
    if (!reduced) time += dt * 0.001;
    const t = reduced ? 0 : time;
    list.length = 0;
    list.push(...ground);
    for (const it of fixed) {
      const stack = it.stack;
      const height = stack.n * stack.k * it.scale * it.zs;
      if (height > 7) {
        // Dither only scenery between the camera and the trainer. Tall roofs and
        // tree crowns otherwise obscure the player on the far side of a building.
        const dx = it.x - focus.x,
          dy = it.y - focus.y;
        const across = Math.abs(dx * r[0] + dy * r[1]);
        const above = dx * u[0] + dy * u[1];
        const radius = Math.max(stack.w, stack.h) * stack.k * it.scale * 0.49;
        it.fade = above < -0.7 && across < radius + 2 && above + height * u[2] + radius * 0.45 > 3 ? 0.82 : 0;
      }
      if (stack.def.sway) {
        const phase = t * 1.5 - it.x * 0.045 - it.y * 0.026;
        it.shx = reduced ? 0 : 0.028 * (0.35 + Math.sin(phase) + 0.4 * Math.sin(phase * 2.3 + it.x));
        it.shy = it.shx * 0.75;
      }
      list.push(it);
    }
    actors.begin(list);
    let resident;
    for (const it of dynamic) {
      const name = it.stack.name;
      if (name.startsWith('npc')) {
        // Turn to the visitor and step to the visible side of the resident's own tile.
        const dx = trainer.position.x - it.x,
          dy = trainer.position.y - it.y;
        const near = Math.hypot(dx, dy) < 11;
        const side = -Math.sign(dy * r[1] || dy);
        const target = near && Math.abs(dx) < 4 ? side * Math.min(3.8, Math.max(0, 7 - Math.abs(dy * r[1])) / r[0]) : 0;
        it.step = reduced || it.step === undefined ? target : it.step + (target - it.step) * (1 - Math.exp(-dt / 80));
        const turn = near ? Math.atan2(dy, dx - it.step) : it.rot;
        poseActor(
          add,
          name,
          it.x + it.step,
          it.y,
          it.z,
          turn,
          t * 12,
          Math.abs(target - it.step) > 0.3,
          false,
          reduced
        );
        resident = it;
      } else if (name === 'mossback') {
        poseActor(add, name, it.x, it.y, it.z, it.rot, 0, false, false, reduced);
      } else if (name === 'quest') {
        const shift = resident?.x === it.x && resident.y === it.y ? resident.step : 0;
        add(name, it.x + shift, it.y, it.z, t * 1.6, it.scale);
      } else {
        // Several authored lore tiles are walkable, including the festival lantern.
        it.fade = Math.hypot(it.x - trainer.position.x, it.y - trainer.position.y) < 4 ? 0.82 : 0;
        list.push(it);
      }
    }
    if (!reduced)
      for (const s of smoke)
        for (let i = 0; i < 4; i++) {
          const f = (t * 0.36 + i / 4) % 1;
          add('steam', s.x + f * 8, s.y + f * 2, s.z + f * 18, 0, 1.4 * (1 - f));
        }
    const blobs = [];
    for (const node of [trainer, companion]) {
      const { x, y, z } = actorPosition.setFromMatrixPosition(node.matrixWorld);
      const player = node === trainer;
      poseActor(
        add,
        player ? 'trainer' : state.activeId,
        x,
        y,
        z,
        node.rotation.z,
        (trail.travel - (player ? 0 : 1)) * Math.PI,
        trail.moving,
        motion.running,
        reduced
      );
      blobs.push([x, y, z + (player ? 13 : 9), 3.5, z]);
    }
    renderer.render({
      ...projection,
      list,
      atlas: texture,
      hsr: true,
      fill: true,
      guard: true,
      lod: true,
      split: true,
      scale: 1,
      shadows: true,
      ao: true,
      bloom: true,
      light: region.outdoor === false ? interior : daylight,
      blobs,
      water: pal.names.water,
      ground: 3,
      time: t,
      post: film,
      quality: software ? { aoDirs: 4, shadow: 0.65 } : undefined,
    });
    return completed;
  }
  return {
    draw,
    software,
    dispose() {
      view.dispose();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
