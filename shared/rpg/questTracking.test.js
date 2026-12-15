import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdventure, adventureReducer } from './adventure.js';
import { fromAdventureSave, toAdventureSave } from './adventureSave.js';
import { resolveTrackedQuest } from './questTracking.js';

const track = (state, id, stageFlag) => adventureReducer(state, { type: 'TRACK_QUEST', id, stageFlag });

test('personal guidance follows progress, preserves a preferred sketch and returns to Edda', () => {
  let state = createAdventure();
  state.flags.mapStart = true;
  state = track(state, 'map', 'mapHighlands');
  assert.equal(resolveTrackedQuest(state, state.trackedQuest).next.flag, 'mapHighlands');
  state.flags.mapRiver = true;
  assert.equal(resolveTrackedQuest(state, state.trackedQuest).next.flag, 'mapHighlands');
  state.flags.mapHighlands = true;
  assert.equal(resolveTrackedQuest(state, state.trackedQuest).next.flag, 'mapOrchard');
  state.flags.mapOrchard = true;
  assert.equal(resolveTrackedQuest(state, state.trackedQuest).next.flag, 'mapComplete');
  state.flags.mapComplete = true;
  state = adventureReducer(state, { type: 'CLEAR_TRANSITION' });
  assert.equal(state.trackedQuest, null);
  let pip = track(createAdventure(), 'ribbons');
  pip.flags.ribbonsStart = pip.flags.ribbonsTied = true;
  assert.equal(resolveTrackedQuest(pip, pip.trackedQuest).next.flag, 'ribbonsComplete');
});

test('save validates pins, migrates missing pins and retains nested Journey', () => {
  const start = createAdventure();
  assert.equal(track(start, 'stars'), start);
  assert.equal(track(start, 'unknown'), start);
  const pinned = track(start, 'ribbons');
  const snapshot = toAdventureSave(pinned);
  assert.deepEqual(fromAdventureSave(snapshot).trackedQuest, { id: 'ribbons' });
  delete snapshot.trackedQuest;
  assert.equal(fromAdventureSave(snapshot).trackedQuest, null);
  for (const bad of [{ id: 'unknown' }, { id: 'stars' }, { id: 'ribbons', stageFlag: 'bad' }, { id: 'ribbons', extra: true }, []]) {
    assert.equal(fromAdventureSave({ ...snapshot, trackedQuest: bad }), null);
  }
  for (const type of ['START_PRACTICE', 'START_CIRCUIT']) {
    const mode = adventureReducer(pinned, { type });
    const restored = fromAdventureSave(toAdventureSave(mode));
    assert.deepEqual(restored.returnJourney.trackedQuest, { id: 'ribbons' });
    assert.deepEqual(adventureReducer(restored, { type: 'EXIT_MODE' }).trackedQuest, { id: 'ribbons' });
  }
});
import { ADVENTURE_REGIONS } from './adventureContent.js';
import { createCompanion, isAdventureWalkable } from './adventure.js';

test('a pinned letter can be completed at Veya before the unrelated Stars choice', () => {
  let state = createAdventure();
  Object.assign(state.flags, { questStarted: true, shardFound: true, wispDefeated: true, noteRead: true, relayRestored: true, bossDefeated: true, questComplete: true, riverIntro: true, riverWheel: true, riverWarning: true, riverMark: true, riverTestimony: true, riverRoots: true, riverDecision: true, riverPublic: true, riverRouted: true, echoDefeated: true, riverComplete: true, starsIntro: true, starsWeather: true, starsRequest: true, starsRecord: true, starsClue: true, letterStart: true, letterSent: true });
  Object.assign(state.inventory, { 'signal-shard': 1, 'clear-circuit': 1, 'lantern-emblem': 1 });
  state.team = [createCompanion(state.starterId, 90)];
  const region = ADVENTURE_REGIONS['starfall-study'];
  const object = region.objects.find(entry => entry.id === 'observatory-assistant');
  state.locationId = region.id;
  state.discoveries = ['frontier', region.parentRegion, region.id];
  const point = [[0, 1, 'up'], [0, -1, 'down'], [1, 0, 'left'], [-1, 0, 'right']].find(([dx, dy]) => isAdventureWalkable(state, object.x + dx, object.y + dy));
  Object.assign(state, { x: object.x + point[0], y: object.y + point[1], facing: point[2] });
  state = fromAdventureSave(toAdventureSave(state));
  assert.ok(state, 'fixture must be a valid saved Journey');
  const unpinned = adventureReducer(state, { type: 'INTERACT' });
  assert.equal(unpinned.dialogue?.conversation?.id, 'starsReply');
  state = track(state, 'letter');
  state = adventureReducer(state, { type: 'INTERACT' });
  assert.equal(state.flags.letterComplete, true);
  assert.equal(state.flags.starsReply, false);
  assert.equal(state.trackedQuest, null);
  state = adventureReducer(state, { type: 'DISMISS_DIALOGUE' });
  state = adventureReducer(state, { type: 'INTERACT' });
  assert.equal(state.dialogue?.conversation?.id, 'starsReply');
});
