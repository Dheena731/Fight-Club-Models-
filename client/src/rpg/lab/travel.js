import { followerTile, sampleTrail } from '../../lib/adventureAnimation.js';
import { crossingTimeline, traversalPose, WORLD_TILE } from '../../lib/adventureEnvironment.js';
import { stepDuration } from '../../lib/adventureMovement.js';
import { isAdventureWalkable } from '../../../../shared/rpg/adventure.js';
import { terrainAt, TRAVERSAL_DURATION_MS } from '../../../../shared/rpg/adventureContent.js';

const landing = (state, point) =>
  followerTile(point.x, point.y, state.facing, (x, y) => isAdventureWalkable(state, x, y));

// The reducer owns the occupied tile. Keep the display trail in tile units so
// changes of camera, scene props or active companion cannot move either actor.
export function startTrail(state, end = state, behind = landing(state, end)) {
  const distance = Math.abs(end.x - behind.x) + Math.abs(end.y - behind.y);
  return {
    location: state.locationId,
    travel: distance,
    distance,
    start: distance,
    progress: 1,
    trail: [
      { ...behind, distance: 0 },
      { x: end.x, y: end.y, distance },
    ],
    player: { x: end.x, y: end.y, facing: state.facing, lift: 0 },
    follower: { ...behind, facing: state.facing, lift: 0 },
    crossing: null,
    completed: null,
    moving: false,
  };
}

function cross(actor, link, fraction) {
  traversalPose(link, fraction, actor);
  actor.x = actor.x / WORLD_TILE - 0.5;
  actor.y = actor.y / WORLD_TILE - 0.95;
  actor.lift /= 3;
}

function approach(actor, to, t) {
  actor.x += (to.x - actor.x) * t;
  actor.y += (to.y - actor.y) * t;
}

export function advance(trail, state, dt, running, reduced) {
  const link = state.traversal;
  if (link) {
    if (link === trail.completed) return;
    const crossing = (trail.crossing ??= {
      elapsed: 0,
      behind: { ...trail.follower },
      landing: landing(state, link.to),
    });
    crossing.elapsed += dt;
    const t = crossingTimeline(crossing.elapsed, TRAVERSAL_DURATION_MS[link.kind], reduced);
    cross(trail.player, link, t.player);
    cross(trail.follower, link, t.follower);
    if (t.approach < 1) approach(trail.follower, crossing.behind, 1 - t.approach);
    if (t.settle) approach(trail.follower, crossing.landing, t.settle);
    trail.moving = true;
    trail.travel += dt / 160;
    if (t.done) {
      Object.assign(trail, startTrail(state, link.to, crossing.landing), { completed: link });
      return link.id;
    }
    return;
  }
  const last = trail.trail.at(-1);
  const step = Math.abs(state.x - last.x) + Math.abs(state.y - last.y);
  if (step > 1 || state.locationId !== trail.location || trail.crossing) {
    Object.assign(trail, startTrail(state));
    return;
  }
  if (step) {
    trail.start = trail.travel;
    trail.duration = stepDuration(running, terrainAt(state.locationId, last.x, last.y));
    trail.progress = 0;
    trail.trail.push({ x: state.x, y: state.y, distance: ++trail.distance });
  }
  if (trail.progress < 1) {
    trail.progress = reduced ? 1 : Math.min(1, trail.progress + dt / trail.duration);
    trail.travel = trail.start + (trail.distance - trail.start) * trail.progress;
    sampleTrail(trail.trail, trail.travel, trail.player);
    sampleTrail(trail.trail, Math.max(0, trail.travel - 1), trail.follower);
    while (trail.trail.length > 2 && trail.trail[1].distance < trail.travel - 1) trail.trail.shift();
  }
  trail.moving = trail.progress < 1;
  if (!trail.moving) trail.player.facing = state.facing;
}
