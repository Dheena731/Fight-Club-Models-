import test from 'node:test';
import assert from 'node:assert/strict';
import { adventureReducer, createAdventure, isAdventureWalkable } from '../../../../shared/rpg/adventure.js';
import { ADVENTURE_REGIONS, TRAVERSAL_DURATION_MS } from '../../../../shared/rpg/adventureContent.js';
import { RUN_STEP_MS, WALK_STEP_MS } from '../../lib/adventureMovement.js';
import { actorModels } from './actors.js';
import { landmarkModels } from './landmarks.js';
import { landscapeModels, pal, fine, house, crates } from './landscape.js';
import { scenery, populate } from './layout.js';
import { propModels } from './props.js';
import { advance, startTrail } from './travel.js';

const tile = ({ x, y }) => ({ x, y });

test('trainer turns on the path and companion follows through the same corner', () => {
  const state = createAdventure();
  const trail = startTrail(state);
  const east = adventureReducer(state, { type: 'MOVE', dx: 1, dy: 0 });
  advance(trail, east, WALK_STEP_MS / 2, false, false);
  assert.equal(trail.player.x, state.x + 0.5);
  const south = adventureReducer(east, { type: 'MOVE', dx: 0, dy: 1 });
  advance(trail, south, RUN_STEP_MS / 3, true, false);
  assert.deepEqual(tile(trail.player), tile(east));
  advance(trail, south, RUN_STEP_MS, true, false);
  assert.deepEqual(tile(trail.player), tile(south));
  assert.deepEqual(tile(trail.follower), tile(east));
  assert.equal(trail.player.facing, 'down');
  assert.equal(trail.moving, false);
});

test('reduced motion and a new location skip interpolation', () => {
  const state = createAdventure();
  const trail = startTrail(state);
  const next = adventureReducer(state, { type: 'MOVE', dx: 1, dy: 0 });
  advance(trail, next, 1, false, true);
  assert.deepEqual(tile(trail.player), tile(next));
  const room = { ...next, locationId: 'crossing-inn', ...ADVENTURE_REGIONS['crossing-inn'].spawn };
  advance(trail, room, 1, false, false);
  assert.deepEqual(tile(trail.player), tile(room));
  assert.ok(isAdventureWalkable(room, trail.follower.x, trail.follower.y));
});

for (const region of Object.values(ADVENTURE_REGIONS)) {
  for (const link of region.traversals ?? []) {
    test(`${link.id} lands both actors and releases movement exactly once`, () => {
      const state = { ...createAdventure(), locationId: region.id, ...link.from, facing: link.facing };
      const next = adventureReducer(state, { type: 'TRAVERSE' });
      const duration = TRAVERSAL_DURATION_MS[link.kind];
      for (const reduced of [true, false]) {
        const trail = startTrail(state);
        if (!reduced) {
          assert.equal(advance(trail, next, duration / 2, false, false), undefined);
          assert.ok(trail.player.lift > 0);
          assert.notDeepEqual(tile(trail.player), tile(trail.follower));
        }
        const id = advance(trail, next, reduced ? 0 : duration + 210, false, reduced);
        assert.equal(id, link.id);
        assert.equal(advance(trail, next, 20, false, reduced), undefined);
        const arrived = adventureReducer(next, { type: 'END_TRAVERSAL', id });
        assert.equal(arrived.traversal, null);
        assert.deepEqual(tile(trail.player), tile(arrived));
        assert.ok(isAdventureWalkable(arrived, trail.follower.x, trail.follower.y));
        assert.notDeepEqual(tile(trail.player), tile(trail.follower));
      }
    });
  }
}

test('all locations resolve scenery, residents and encounters to models across milestones', () => {
  const models = [
    ...landscapeModels(),
    ...landmarkModels(),
    ...actorModels(pal, fine),
    ...propModels(pal, fine, house, crates),
  ];
  const names = new Set(models.map(model => model.name));
  const state = createAdventure();
  const finished = Object.fromEntries(Object.keys(state.flags).map(key => [key, true]));
  for (const region of Object.values(ADVENTURE_REGIONS)) {
    const place = (name, x, y, scale = 1, rotation = 0, z = 3) => {
      assert.ok(names.has(name), `${region.id} needs model ${name}`);
      assert.ok([x, y, scale, rotation, z].every(Number.isFinite), name);
      return {};
    };
    scenery(region, place);
    for (const flags of [state.flags, finished]) populate({ ...state, locationId: region.id, flags }, place);
  }
});

test('field markers follow actual story flags and hide defeated encounters', () => {
  const state = createAdventure();
  const objects = (locationId, flags) => {
    const result = [];
    populate({ ...state, locationId, flags: { ...state.flags, ...flags } }, (name, x, y) => {
      result.push({ name, x, y });
      return {};
    });
    return result;
  };
  const before = objects('frontier', {});
  for (const station of ['practice', 'circuit', 'arena']) {
    assert.ok(before.some(item => item.name === station));
  }
  const lantern = ADVENTURE_REGIONS.frontier.objects.find(o => o.id === 'lantern');
  const light = item => item.x === lantern.x && item.y === lantern.y;
  assert.equal(before.find(light).name, 'unlitLamp');
  assert.equal(objects('frontier', { bossDefeated: true }).find(light).name, 'lamp');
  assert.ok(objects('grove', {}).some(item => item.name === 'wisp'));
  assert.ok(!objects('grove', { wispDefeated: true }).some(item => item.name === 'wisp'));
});
