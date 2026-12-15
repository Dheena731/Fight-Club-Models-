import { OPENING_STEPS, normalizeTrackedQuest, resolveTrackedQuest } from './questTracking.js';
import { STORY_CHAPTERS, STORY_PUZZLES } from './storyContent.js';
import { storyLead, activeStoryStage } from './story.js';
import { ADVENTURE_REGIONS, CHAPTER_ID, CIRCUIT_IDS, COMPANIONS, ENCOUNTERS, EXPLORATION_FLAG_IDS, FLAG_IDS, ITEMS, LAMP_CHOICES, MAP_REVISION, MAX_BATTLE_TURNS, MOVES, QUESTS, RELAY_SEQUENCE, STARTER_IDS, WORLD_PROJECTS, terrainAt } from './adventureContent.js';
import { TOWN_QUESTS } from './inhabitedContent.js';
import { VALLEY_PROJECTS, VALLEY_PUZZLES } from './valleyContent.js';

export const ADVENTURE_VERSION = 3;
export const MODES = ['journey', 'practice', 'circuit'];
export const normalizeTrainerName = name => typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 24) || 'Trainer' : 'Trainer';

export function createCompanion(id, xp = 0) {
  const content = COMPANIONS.find(entry => entry.id === id);
  if (!content || !Number.isInteger(xp) || xp < 0 || xp > 100000) throw new Error('Invalid companion or XP.');
  const level = Math.min(10, 1 + Math.floor(xp / 25));
  const maxHp = content.baseHp + (level - 1) * 4;
  return { id, name: content.name, affinity: content.affinity, level, xp, hp: maxHp, maxHp, energy: content.maxEnergy, maxEnergy: content.maxEnergy, moves: [...content.moves] };
}

export function createAdventure({ trainerName = 'Trainer', starterId = STARTER_IDS[0], mode = 'journey' } = {}) {
  if (!STARTER_IDS.includes(starterId) || !MODES.includes(mode)) throw new Error('Choose a valid starter and adventure mode.');
  const state = {
    version: ADVENTURE_VERSION, mapRevision: MAP_REVISION, runId: globalThis.crypto?.randomUUID?.() || `run-${Date.now()}-${Math.random().toString(36).slice(2)}`, chapterId: CHAPTER_ID, mode, trainerName: normalizeTrainerName(trainerName), starterId,
    team: [createCompanion(starterId)], activeId: starterId,
    locationId: 'frontier', ...ADVENTURE_REGIONS.frontier.spawn, facing: 'down',
    flags: Object.fromEntries(FLAG_IDS.map(id => [id, false])),
    inventory: { potion: 3, ether: 2, 'signal-shard': 0, 'clear-circuit': 0, 'lantern-emblem': 0, 'keeper-lens': 0 },
    discoveries: ['frontier'], battle: null, result: null, dialogue: null,
    puzzle: null, transition: null, traversal: null, circuit: { index: 0, wins: 0, completed: false, bestWins: 0 },
    returnJourney: null, trackedQuest: null, legacy: null, message: 'The valley roads are open. Mara’s lantern quest can wait.',
  };
  return mode === 'journey' ? state : beginBattle(state, mode === 'practice' ? 'practice-wisp' : CIRCUIT_IDS[0]);
}

export const activeCompanion = state => state.team.find(member => member.id === state.activeId) || null;
export const enemyIntent = (encounterId, turn) => {
  const encounter = Object.hasOwn(ENCOUNTERS, encounterId) && Number.isInteger(turn) && turn >= 0 ? ENCOUNTERS[encounterId] : null;
  return encounter ? { ...encounter.intents[turn % encounter.intents.length] } : null;
};
export const battleIntent = state => state.battle ? enemyIntent(state.battle.encounterId, state.battle.turn) : null;
export const availableMoves = state => {
  const member = activeCompanion(state);
  return member ? MOVES.filter(move => member.moves.includes(move.id)).map(move => ({ ...move, usable: Boolean(state.battle && !state.result && member.hp > 0 && member.energy >= move.cost) })) : [];
};

export function unlockedRewardIds(state) {
  if (state.mode !== 'journey') return [];
  return [
    ...(state.flags.wispDefeated ? ['badge-static-clear'] : []),
    ...(state.flags.bossDefeated ? ['badge-archive-warden'] : []),
    ...(state.flags.questComplete ? ['skin-lantern', 'badge-lantern-signal', 'title-lantern-keeper'] : []),
    ...(state.flags.riverComplete ? ['badge-river-memory', 'title-river-keeper'] : []),
    ...(state.flags.starsComplete ? ['badge-returning-stars', 'title-star-keeper'] : []),
    ...(state.flags.valleyComplete ? ['badge-valley-almanac', 'title-valley-keeper'] : []),
  ];
}

export const questProgress = state => QUESTS.filter((quest, index) => index === 0 || state.flags[quest.flag] || state.flags[QUESTS[index - 1].flag]).map(quest => ({ ...quest, complete: state.flags[quest.flag] }));
export const valleyProgress = state => {
  if (state.mode !== 'journey') return [];
  const projects = VALLEY_PROJECTS.map(project => {
    const next = project.steps.find(stage => !state.flags[stage.flag]);
    return { ...project, complete: state.flags[project.flag], started: project.steps.some(stage => state.flags[stage.flag]), regionId: project.regionId, targetRegionId: next?.regionId, objectId: next?.objectId, objective: next?.objective || 'Stamp earned.' };
  });
  const steps = OPENING_STEPS;
  const next = steps.find(stage => !state.flags[stage.flag]);
  return [...projects, { id: 'archive', name: 'Archive', description: 'Bring the Lantern Signal home.', flag: 'questComplete', steps, complete: state.flags.questComplete, started: state.flags.questStarted, regionId: 'archive', targetRegionId: next?.regionId, objectId: next?.objectId, objective: next?.objective || 'Stamp earned.' }];
};
export function adventureObjective(state) {
  if (state.mode === 'practice') return 'Practice only: read the intent, try commands, then retry or return. No Journey XP or rewards.';
  if (state.mode === 'circuit') return state.circuit.completed ? 'Rival Circuit complete. Your local record is separate from Journey.' : `Rival Circuit ${state.circuit.index + 1}/3: ${ENCOUNTERS[CIRCUIT_IDS[state.circuit.index]].name}. Recovery follows each fight.`;
  return QUESTS.find(quest => !state.flags[quest.flag])?.objective || storyLead(state)?.objective || 'All three chapters are complete. Visit your neighbors, finish the Almanac, or explore a road you remember.';
}
export const lanternStatus = state => state.flags.questComplete ? 'restored' : state.flags.bossDefeated ? 'lit' : 'dark';
export const journalEntries = state => questProgress(state).map(quest => ({ id: quest.id, text: quest.objective, complete: quest.complete }));
export const exitLocked = (state, object) => object.type === 'exit' && Boolean(object.to === 'archive' && !state.flags.wispDefeated || object.requiresFlag && !state.flags[object.requiresFlag]);
export const worldProjectProgress = state => state.mode !== 'journey' ? [] : WORLD_PROJECTS.map(project => {
  const next = project.stages.find(stage => !state.flags[stage.flag]);
  return { ...project, complete: state.flags[project.flag], started: project.stages.some(stage => state.flags[stage.flag]),
    regionId: next?.regionId, objectId: next?.objectId, objective: next?.objective || project.benefit };
});
export function townQuestProgress(state) {
  if (state.mode !== 'journey') return [];
  return TOWN_QUESTS.map(quest => ({
    id: quest.id, name: quest.name,
    started: quest.stages.some(stage => state.flags[stage.flag]),
    complete: state.flags[quest.stages.at(-1).flag],
    objective: quest.stages.find(stage => !state.flags[stage.flag])?.objective || 'Completed. Your neighbors remember your help.',
  }));
}
export function townObjective(state) {
  const quests = townQuestProgress(state);
  const active = quests.find(quest => quest.started && !quest.complete);
  if (active) return `Optional · ${active.name}: ${active.objective}`;
  const region = ADVENTURE_REGIONS[state.locationId];
  if (state.locationId !== 'frontier' && region?.parentRegion !== 'frontier') return null;
  const next = quests.find(quest => !quest.complete);
  return next ? `Around town: ${next.objective}` : quests.length ? 'You helped the kitchen, mill and garden. Visit your neighbors or follow the valley roads.' : null;
}
export function sideObjective(state) {
  if (state.mode !== 'journey') return null;
  const trails = {
    riverlands: [
      ['millWheelSeen', 'Follow the southern bridge to the watermill. Read the promise on its millstone.'],
      ['waterfallFound', 'Follow the western riverbank north. A bench overlooks the source of the Amber River.'],
      ['riverCacheFound', 'Look among the reeds west of the narrow stream. A surveyor left something for the next walker.'],
    ],
    orchard: [
      ['orchardLetterRead', 'Read the blue cottage mailbox on the lower cottage lane. News travels along this road.'],
      ['gardenFound', 'Follow the irrigation channels into the lower gardens. Look for a place to sit among the flowers.'],
      ['orchardCacheFound', 'Explore beyond the upper cottage lane. Someone has been collecting leaves and stars.'],
    ],
    highlands: [
      ['ruinsRead', 'Take the western switchback toward the old ruins. The first keepers left their promise in stone.'],
      ['observatoryFound', 'Follow the upper road to the observatory. Look through the telescope beside its eastern wall.'],
      ['highlandCacheFound', 'Walk beyond the telescope toward the far crag. The astronomer kept a record of these journeys.'],
    ],
  };
  const trail = trails[state.locationId];
  if (trail) {
    const next = trail.find(([flag]) => !state.flags[flag]);
    if (next) return `Optional · Keeper’s Trail: ${next[1]}`;
    const found = EXPLORATION_FLAG_IDS.filter(flag => state.flags[flag]).length;
    return found === EXPLORATION_FLAG_IDS.length
      ? 'Keeper’s Trail complete: nine memories connect the river, orchard and stars. They are yours to revisit in the Journal.'
      : `This part of the Keeper’s Trail is recorded (${found}/${EXPLORATION_FLAG_IDS.length} memories). Follow the road to another valley region.`;
  }
  if (state.flags.lensReturned) return state.flags.overlookFound ? null : 'Optional: follow the southern memorial road to Lantern Overlook in Sunward Pass.';
  if (state.flags.lensRecovered) return 'Optional: return the Keeper’s Lens to Sela at the western trailhead in Sunward Pass.';
  if (state.flags.windClueRead) return 'Optional: follow the northern ridge east to the old lookout and recover Sela’s lens.';
  if (state.flags.lensQuestStarted) return 'Optional: read the Wind Marker on the northern ridge of Sunward Pass.';
  if (state.locationId === 'sunward') return 'Optional: speak to Sela at the western trailhead.';
  return 'Optional: take the eastern trail from Moss Circuit to meet Sela in Sunward Pass.';
}

function visibleObject(state, object) {
  return !(object.hiddenFlag && state.flags[object.hiddenFlag]) && !(object.id === 'shard' && state.flags.shardFound) && !(object.id === 'static' && state.flags.wispDefeated) && !(object.id === 'guardian' && state.flags.bossDefeated);
}
export const regionObjects = state => (ADVENTURE_REGIONS[state.locationId]?.objects || []).filter(object => visibleObject(state, object)).map(object => object.id === 'lantern' ? { ...object, status: lanternStatus(state) } : object);
export function isAdventureWalkable(state, x, y) {
  const region = ADVENTURE_REGIONS[state.locationId];
  if (!region || !Number.isInteger(x) || !Number.isInteger(y) || x < 1 || y < 1 || x >= region.width - 1 || y >= region.height - 1) return false;
  if (terrainAt(state.locationId, x, y) === 'water') return false;
  if (region.solid.some(rect => x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h)) return false;
  return !region.objects.some(object => visibleObject(state, object) && object.x === x && object.y === y && object.type !== 'pickup' && !object.passable);
}
export function availableTraversal(state) {
  if (state.mode !== 'journey' || state.battle || state.result || state.dialogue || state.puzzle || state.transition || state.traversal) return null;
  return (ADVENTURE_REGIONS[state.locationId]?.traversals || []).find(link => link.from.x === state.x && link.from.y === state.y && link.facing === state.facing && isAdventureWalkable(state, link.to.x, link.to.y)) || null;
}
export function nearbyInteractable(state) {
  const facing = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[state.facing] || [0, 1];
  return regionObjects(state).filter(object => Math.abs(object.x - state.x) + Math.abs(object.y - state.y) <= 1)
    .sort((a, b) => Number(b.x === state.x + facing[0] && b.y === state.y + facing[1]) - Number(a.x === state.x + facing[0] && a.y === state.y + facing[1]))[0] || null;
}

const talk = (state, speaker, text) => ({ ...state, dialogue: { speaker, text }, message: text });
const recover = state => ({ ...state, team: state.team.map(member => ({ ...member, hp: member.maxHp, energy: member.maxEnergy })) });
function gainXp(state, amount) {
  return { ...state, team: state.team.map(member => {
    const next = createCompanion(member.id, Math.min(100000, member.xp + amount));
    return { ...next, hp: Math.min(next.maxHp, member.hp + next.maxHp - member.maxHp), energy: member.energy };
  }) };
}
function grantFlag(state, flag, xp = 0) {
  return state.flags[flag] ? state : gainXp({ ...state, flags: { ...state.flags, [flag]: true } }, xp);
}
export function beginBattle(state, encounterId) {
  const enemy = ENCOUNTERS[encounterId];
  return { ...state, dialogue: null, result: null, puzzle: null,
    battle: { encounterId, enemy: { id: enemy.id, name: enemy.name, hp: enemy.maxHp, maxHp: enemy.maxHp, intent: enemyIntent(encounterId, 0) }, turn: 0, log: [`${enemy.name}. Read the next intent before choosing.`] }, message: 'A deterministic local encounter begins.' };
}
export function adventureResult(state, outcome, encounterId = null) {
  const enemy = ENCOUNTERS[encounterId];
  const headings = { 'river-restored': 'The River Remembers', 'stars-restored': 'The Night of Returning Stars', won: 'Victory!', lost: 'A safe return', retreated: 'Retreated safely', restored: 'The Lantern Signal returns', festival: 'The Valley Festival' };
  return { outcome, encounterId, heading: headings[outcome],
    text: outcome === 'river-restored' ? 'Mara rings the bell. Toma and Bela promise to warn each other before the gates move again. You earned the River Memory badge and River Keeper title.' : outcome === 'stars-restored' ? 'Mara sets another place by the lantern. Across the valley, the beacons answer one another. You earned the Returning Stars badge and Star Keeper title.' : outcome === 'festival' ? 'The festival lantern shines. Your team recovered and gained 25 XP; you earned the Valley Almanac badge and Valley Keeper title. Open the Locker to equip them. Local / unverified.'
      : outcome === 'restored' ? 'Mara lights the town lantern. You earned the Lantern identity set. Open the Locker to equip it. Local / unverified.'
      : outcome === 'won' ? `${enemy.name}: encounter cleared.${state.mode === 'journey' ? ' Check the save indicator before leaving your Journey.' : ' No Journey XP or rewards were granted.'}`
        : 'Your quest progress is safe. The team has recovered. Retry when ready; no completion was granted.',
    rewards: state.mode !== 'journey' ? [] : outcome === 'river-restored' ? ['badge-river-memory', 'title-river-keeper'] : outcome === 'stars-restored' ? ['badge-returning-stars', 'title-star-keeper'] : outcome === 'festival' ? ['badge-valley-almanac', 'title-valley-keeper'] : outcome === 'restored' ? ['skin-lantern', 'badge-lantern-signal', 'title-lantern-keeper'] : outcome === 'won' ? [...enemy.rewardIds] : [],
  };
}
function finishBattle(state, outcome) {
  const encounterId = state.battle.encounterId;
  const enemy = ENCOUNTERS[encounterId];
  let next = { ...state, battle: null };
  if (outcome === 'won' && state.mode === 'journey' && enemy.flag && !state.flags[enemy.flag]) {
    next = grantFlag(next, enemy.flag, enemy.xp);
    if (encounterId === 'static-wisp') next.inventory = { ...next.inventory, 'clear-circuit': 1 };
  }
  if (outcome === 'won' && state.mode === 'circuit') {
    const wins = state.circuit.index + 1;
    next.circuit = { ...state.circuit, wins, completed: wins === 3, bestWins: Math.max(wins, state.circuit.bestWins) };
  }
  if (outcome !== 'won' || state.mode !== 'journey') next = recover(next);
  if (outcome !== 'won' && state.mode === 'journey') next = { ...next, locationId: 'frontier', ...ADVENTURE_REGIONS.frontier.spawn };
  if (!activeCompanion(next)?.hp) next.activeId = next.team.find(member => member.hp > 0).id;
  return { ...next, result: adventureResult(next, outcome, encounterId), message: outcome === 'won' ? 'Victory! Continue when ready.' : 'The team is safe. Quest progress was preserved.' };
}

function enemyTurn(state, log, guard = 0) {
  const battle = state.battle;
  const member = activeCompanion(state);
  const damage = Math.max(0, battle.enemy.intent.damage - guard);
  const team = state.team.map(entry => entry.id === member.id ? { ...entry, hp: Math.max(0, entry.hp - damage) } : entry);
  const turn = battle.turn + 1;
  const next = { ...state, team, battle: { ...battle, turn, enemy: { ...battle.enemy, intent: enemyIntent(battle.encounterId, turn) }, log: [...battle.log, log, `${battle.enemy.intent.name}: ${damage} damage to ${member.name}.`].slice(-8) } };
  if (team.every(entry => entry.hp === 0) || turn >= MAX_BATTLE_TURNS) return finishBattle(next, 'lost');
  if (!activeCompanion(next).hp) {
    next.activeId = team.find(entry => entry.hp > 0).id;
    next.battle.log.push(`${activeCompanion(next).name} takes the lead.`);
  }
  return next;
}

function startMode(state, mode) {
  const journey = state.mode === 'journey' ? { ...state, dialogue: null, puzzle: null } : state.returnJourney;
  const next = createAdventure({ trainerName: state.trainerName, starterId: state.starterId, mode });
  return { ...next, circuit: mode === 'circuit' ? { ...next.circuit, bestWins: state.circuit.bestWins } : { ...state.circuit }, returnJourney: journey };
}
function residentTopics(state, object) {
  const f = state.flags;
  const topics = {
    guide: f.questComplete && [
      ['lantern', 'Ask about the lantern', f.starsComplete ? 'The lantern looks small beside the stars, but it brings our neighbors to the same table.' : 'I light it each evening so anyone on the road can find their way home.'],
      ['family', 'Ask about Lio', 'My brother worries when I stay out late. He leaves a chair by the kitchen window for me.'],
    ],
    miller: [
      ['wheel', 'Ask about the wheel', f.riverComplete ? (f.riverPublic ? 'The warning is in the public ledger now. Everyone can add what they remember.' : 'I spoke to Bela and the families myself. Trust takes time.') : 'The wheel turns the river’s work into flour for the crossing.'],
      ['anji', 'Ask about Anji', 'Anji notices the small changes I miss. The mill is safer because she asks questions.'],
    ],
    'orchard-keeper': [
      ['trees', 'Ask about the orchard', f.riverComplete ? 'The bell tells us when the gates move. Toma and I listen for it together.' : 'The old trees shelter the lower gardens from the wind.'],
      ['pip', 'Ask about Pip', f.ribbonsComplete ? 'Pip’s ribbons make the tree look like a celebration. I saved one for my door.' : 'Pip visits when the blossoms open and asks the best questions.'],
    ],
    'star-keeper': [
      ['sky', 'Ask about the stars', f.starsComplete ? 'The missing light returned. Veya has already marked it on a fresh chart.' : 'Clouds make us patient. A chart is a promise to look again tomorrow.'],
      ['veya', 'Ask about Veya', 'She keeps the records I would otherwise leave scattered under cups of tea.'],
    ],
    'inn-traveler': [
      ['maps', 'Ask about maps', f.mapComplete ? 'Your sketches gave the map its meeting places. People have begun adding their own notes.' : 'A road is useful, but a map should also show where someone might find a friend.'],
      ['journey', 'Ask about traveling', 'The inn keeps a warm corner for travelers. I trade maps for stories over supper.'],
    ],
    'weaver-child': [
      ['ribbons', 'Ask about ribbons', f.ribbonsComplete ? 'The orchard tree wears my ribbons now. I made another for Bela!' : 'I save the bright scraps from weaving. They make good ribbons.'],
      ['home', 'Ask about home', 'When the loom is quiet, I listen for people coming down the lane.'],
    ],
    'observatory-assistant': [
      ['reply', 'Ask about the sky', f.starsComplete ? (f.starsSela ? 'Sela saw her name in the reply. I am glad she knows we heard.' : 'Every household had a place in the reply. I can see it from here.') : 'Orrin watches the sky; I write down what he sees before the clouds return.'],
      ['letter', 'Ask about Mara', f.letterComplete ? 'My letter is on its way. I will visit Mara myself when these charts are finished.' : 'I keep meaning to write to Mara. The charts always seem to need one more line.'],
    ],
    'keeper-relative': [
      ['mara', 'Ask about Mara', 'She checks the lantern every evening. I keep her chair ready when she comes home.'],
      ['home', 'Ask about the crossing', f.riverComplete ? 'The river bell reaches our kitchen now. It is a reassuring sound.' : 'This kitchen is where our neighbors bring news and share a meal.'],
    ],
  };
  return topics[object.id] || null;
}

function interact(state) {
  const object = nearbyInteractable(state);
  if (!object) return state;
  if (object.type === 'exit') {
    if (object.to === 'archive' && !state.flags.wispDefeated) return talk(state, object.name, 'Clear the Static Wisp in Moss Circuit before entering the Archive.');
    if (exitLocked(state, object)) return talk(state, object.name, object.lockedText);
    return { ...state, locationId: object.to, ...object.entry, discoveries: [...new Set([...state.discoveries, object.to])], message: `Entered ${ADVENTURE_REGIONS[object.to].name}.` };
  }
  const stage = activeStoryStage(state, object);
  if (stage) {
    if (stage.kind === 'choice') return { ...state, dialogue: { speaker: object.name, text: stage.text, conversation: { id: stage.flag, stepId: stage.id, regionId: stage.regionId, objectId: stage.objectId }, choices: stage.choices.map(({id,label})=>({id,label})) }, message: stage.text };
    if (stage.kind === 'puzzle') return { ...state, puzzle: { kind:'story', id:stage.puzzle, step:0 }, message: STORY_PUZZLES[stage.puzzle].clue };
    if (stage.kind === 'battle') return beginBattle(state, object.encounterId);
    const sideReward = ['mapComplete', 'ribbonsComplete', 'letterComplete'].includes(stage.flag);
    let next = grantFlag(state, stage.flag, stage.kind === 'finale' ? 25 : sideReward ? 10 : 0);
    if (sideReward) next = { ...next, inventory: { ...next.inventory, potion: Math.min(99, next.inventory.potion + 1) } };
    if (stage.kind === 'finale') return { ...recover(next), result: adventureResult(next, stage.flag === 'riverComplete' ? 'river-restored' : 'stars-restored'), message: stage.text };
    return talk(next, object.name, stage.text);
  }
  if (object.encounterId && ENCOUNTERS[object.encounterId]?.story) return talk(state, object.name, 'The echo is quiet. Follow the current story to wake it.');
  const topics = residentTopics(state, object);
  if (topics) return { ...state, dialogue: { speaker: object.name, text: 'What would you like to ask?', conversation: { type:'topic', regionId:state.locationId, objectId:object.id }, choices: topics.map(([id,label])=>({id,label})) }, message: 'Choose a topic.' };
  if (object.service === 'heal') return talk(recover(state), object.name, object.text || 'Rest here. Your whole team has recovered its HP and energy.');
  if (object.valleyBoard) return talk(state, object.name, 'The Valley Almanac commissions five independent fieldworks and the Archive homecoming. Collect all six stamps, then light the festival lantern here.');
  if (object.valleyFinale) {
    if (state.flags.valleyComplete) return talk(state, object.name, 'The festival lantern shines for every keeper of the valley.');
    if (!state.flags.questComplete || VALLEY_PROJECTS.some(project => !state.flags[project.flag])) return talk(state, object.name, 'Gather all six Almanac stamps before lighting the festival lantern.');
    const next = recover(grantFlag(state, 'valleyComplete', 25));
    return { ...next, result: adventureResult(next, 'festival'), message: 'The festival lantern shines. Open the Locker for your Valley rewards.' };
  }
  if (object.valleyHive) {
    if (state.flags.orchardStamp) return talk(state, object.name, 'The hive hums and the orchard blooms.');
    if (!state.flags.pollinatorRequest) return talk(grantFlag(state, 'pollinatorRequest'), object.name, 'The pollinators need pollen from the blossom bed. Bring some back to the hive.');
    if (!state.flags.pollenCollected) return talk(state, object.name, 'Gather pollen at the blossom bed and return here.');
    return talk(grantFlag(state, 'orchardStamp', 20), object.name, 'The hive hums again. The orchard is restored, its stamp is yours, and your team gains 20 XP.');
  }
  if (object.valleyPuzzle) {
    const puzzle = VALLEY_PUZZLES[object.valleyPuzzle];
    if (state.flags[puzzle.flag]) return talk(state, object.name, puzzle.text);
    if (puzzle.requires.some(flag => !state.flags[flag])) return talk(state, object.name, 'Find and read the nearby clue first.');
    return { ...state, puzzle: { kind: 'valley', id: puzzle.id, step: 0 }, message: puzzle.clue };
  }
  if (object.encounterId && object.requires) return object.requires.every(flag => state.flags[flag]) ? beginBattle(state, object.encounterId) : talk(state, object.name, 'Complete the fieldwork steps first.');
  if (object.task) {
    const task = object.task;
    if (state.flags[task.flag]) return talk(state, object.name, task.completedText || task.text);
    if (task.requires.some(flag => !state.flags[flag])) return talk(state, object.name, task.blockedText);
    const next = grantFlag(state, task.flag);
    const inventory = { ...next.inventory };
    for (const item of ['potion', 'ether']) if (task.reward?.[item]) inventory[item] = Math.min(99, inventory[item] + task.reward[item]);
    return talk({ ...next, inventory }, object.name, task.text);
  }
  switch (object.id) {
    case 'guide': {
      if (!state.flags.questStarted) return talk(grantFlag(state, 'questStarted'), object.name, 'The lantern has gone dark. Follow the east road, recover the shard, and quiet the Static Wisp. Return when the Archive is safe.');
      if (state.flags.bossDefeated && !state.flags.questComplete) {
        const next = grantFlag(state, 'questComplete', 25);
        return { ...next, inventory: { ...next.inventory, 'lantern-emblem': 1 }, result: adventureResult(next, 'restored'), message: 'The town lantern shines again. Open the Locker for your Lantern rewards.' };
      }
      return talk(state, object.name, state.flags.questComplete ? 'Welcome home, Lantern Keeper. The whole crossing can see your signal.' : adventureObjective(state));
    }
    case 'shard': {
      if (!state.flags.questStarted) return talk(state, object.name, 'Ask Mara about this lost light first.');
      const next = grantFlag(state, 'shardFound', 5);
      return talk({ ...next, inventory: { ...next.inventory, 'signal-shard': 1 } }, object.name, 'A warm signal pulses inside. Clear the nearby Wisp before taking it to the Archive.');
    }
    case 'static':
      return state.flags.shardFound ? beginBattle(state, 'static-wisp') : talk(state, object.name, 'Recover the Signal Shard first; its light will make the Wisp visible.');
    case 'ranger': {
      if (state.flags.wispDefeated && !state.flags.recruited) {
        const next = grantFlag(state, 'recruited');
        return talk({ ...next, team: [...next.team, createCompanion('mossback', next.team[0].xp)] }, object.name, 'You read the Wisp’s intent. Mossback would like to join! Team can switch the lead; switching in battle spends a turn.');
      }
      return talk(state, object.name, state.flags.recruited ? 'Mossback is traveling with you. The Archive lies south of town. For an optional detour, follow this road east: Sela keeps watch over Sunward Pass.' : 'A gathering signal leaves an opening. Ward against its following surge. After the Wisp, come back to meet Mossback.');
    }
    case 'routekeeper': {
      if (!state.flags.lensQuestStarted) return talk(grantFlag(state, 'lensQuestStarted'), object.name, 'The beacon guides the lift operator between Market Street and the ridge. I kept it lit while Mara watched the town. The last surge tore its lens away. The Wind Marker on the northern ridge records where it fell. Bring it back and I can watch the road again. You can help now, or return another day.');
      if (state.flags.lensRecovered && !state.flags.lensReturned) {
        const next = grantFlag(state, 'lensReturned');
        return talk({ ...next, inventory: { ...next.inventory, 'keeper-lens': 0, potion: Math.min(99, next.inventory.potion + 2), ether: Math.min(99, next.inventory.ether + 1) } }, object.name, 'The lens is home. Take two Field Tonics and a Signal Tea for the road. The beacon lift is running again! Its upper platform is beside Lantern Overlook; the lower platform is at the east end of Market Street. The southern memorial road leads to an overlook, if you want to see what we are keeping safe.');
      }
      return talk(state, object.name, state.flags.lensReturned ? 'The ridge has its keeper again. The Beacon Lift connects the overlook to Market Street. Thank you. The southern road remembers the keepers before us; Mara is waiting back in the crossing.' : sideObjective(state));
    }
    case 'ridge-sign': return talk(state, object.name, 'North: Wind Marker and the old lookout. East, then south: Keepers’ Memorial and Lantern Overlook. West: Sela and Moss Circuit. Both roads meet at the eastern ridge.');
    case 'wind-marker':
      return state.flags.lensQuestStarted ? talk(grantFlag(state, 'windClueRead'), object.name, 'Sela’s field note: “The lens caught the morning light beyond this marker. Follow the ridge east, then turn north at the far fork. It lies below the old lookout.”') : talk(state, object.name, 'A routekeeper’s field note is pinned here. Sela at the western trailhead can explain the missing lens.');
    case 'keeper-lens': {
      if (!state.flags.windClueRead) return talk(state, object.name, 'Something glints beneath the lookout. Read Sela’s Wind Marker note before taking the beacon’s lens.');
      const next = grantFlag(state, 'lensRecovered');
      return talk({ ...next, inventory: { ...next.inventory, 'keeper-lens': 1 } }, object.name, 'The Keeper’s Lens still holds a little dawn. Return to Sela at the western trailhead; this belongs to the ridge beacon.');
    }
    case 'pass-memorial': return talk(state, object.name, '“A light is a promise someone will come home.” Names of keepers cover the stone. A narrow road continues east to Lantern Overlook.');
    case 'sunward-overlook': return talk(grantFlag(state, 'overlookFound'), object.name, state.flags.questComplete ? 'Below, Mara’s lantern shines beside the tiny roofs of Frontier Crossing. Sela’s road and the Archive are parts of the same promise. You found the hidden overlook.' : 'Below, Frontier Crossing is a cluster of tiny roofs. Its dark lantern explains why Mara never leaves her post. You found the hidden overlook; bring the signal home when you are ready.');
    case 'archive-note':
      return talk(grantFlag(state, 'noteRead'), object.name, 'Remember this sequence: amber first, cyan second. Apply the clue at the relay. Gathering enemies also leave an opening for Recall.');
    case 'relay':
      if (state.flags.relayRestored) return talk(state, object.name, 'The relay is awake. The Archive Warden waits to the north.');
      if (!state.flags.shardFound || !state.flags.wispDefeated || !state.flags.noteRead) return talk(state, object.name, 'Bring the shard, quiet the Wisp, and read the nearby notes first.');
      return { ...state, puzzle: { step: 0 }, message: 'Choose the lamps in the order you read. A wrong choice resets the sequence.' };
    case 'guardian':
      return state.flags.relayRestored ? beginBattle(state, 'archive-warden') : talk(state, object.name, 'Restore the relay using the Archive clue before this final watch.');
    case 'scholar': return talk(state, object.name, 'The notes are west of me. Recall their order at the relay, then meet the Warden beyond it.');
    case 'rest': return { ...recover(state), message: 'The team rests. HP and energy restored; items are not replenished.' };
    case 'arena': return { ...state, transition: 'arena', message: 'Live Arena is separate from Journey. Provider calls require explicit consent.' };
    case 'practice-board': return startMode(state, 'practice');
    case 'circuit-board': return startMode(state, 'circuit');
    case 'signpost': return talk(state, object.name, 'Market Street continues east beyond the Moss Circuit gateway: inn, clinic and provisions. South through the open streets: Hearth Row homes, Makers’ Yard and the canal. Southeast: Amber Riverlands. Keeper’s Rest is beside the old square. Stand beside an open doorstep and Interact to enter.');
    case 'lantern': return talk(state, object.name, state.flags.questComplete ? 'Amber light reaches every roof. The crossing is restored.' : 'The relay lantern is waiting for its signal.');
    default: return typeof object.text === 'string' ? talk(object.discoveryFlag ? grantFlag(state, object.discoveryFlag) : state, object.name, object.text) : state;
  }
}

function reduceAdventure(state, action) {
  if (!action || typeof action.type !== 'string') return state;
  if (state.traversal && action.type !== 'END_TRAVERSAL') return state;
  switch (action.type) {
    case 'TRACK_QUEST': {
      if (state.mode !== 'journey' || state.battle || state.result || state.dialogue || state.puzzle || state.transition) return state;
      const pin = normalizeTrackedQuest(state, { id: action.id, ...(action.stageFlag === undefined ? {} : { stageFlag: action.stageFlag }) });
      return pin && (!action.stageFlag || resolveTrackedQuest(state, pin).leads.some(lead => lead.flag === action.stageFlag)) ? { ...state, trackedQuest: pin } : state;
    }
    case 'CLEAR_TRACKED_QUEST': return state.mode === 'journey' && state.trackedQuest ? { ...state, trackedQuest: null } : state;
    case 'TRAVERSE': {
      const link = availableTraversal(state);
      if (!link || action.id !== undefined && action.id !== link.id) return state;
      return { ...state, ...link.to, traversal: { id: link.id, kind: link.kind, from: { ...link.from }, to: { ...link.to } }, message: link.label || '' };
    }
    case 'END_TRAVERSAL': return state.traversal && action.id === state.traversal.id ? { ...state, traversal: null } : state;
    case 'DISMISS_DIALOGUE': return state.dialogue ? { ...state, dialogue: null } : state;
    case 'CLEAR_TRANSITION': return state.transition ? { ...state, transition: null } : state;
    case 'EXIT_MODE': {
      if (state.mode === 'journey') return state;
      const journey = state.returnJourney || createAdventure({ trainerName: state.trainerName, starterId: state.starterId });
      return { ...journey, circuit: { ...state.circuit } };
    }
    case 'START_PRACTICE':
    case 'START_CIRCUIT':
      return state.battle || state.puzzle || state.transition ? state : startMode(state, action.type === 'START_PRACTICE' ? 'practice' : 'circuit');
    case 'MOVE': {
      if (state.mode !== 'journey' || state.battle || state.result || state.dialogue || state.puzzle || state.transition) return state;
      const { dx, dy } = action;
      if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) + Math.abs(dy) !== 1) return state;
      const facing = dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up';
      if (!isAdventureWalkable(state, state.x + dx, state.y + dy)) return facing === state.facing ? state : { ...state, facing };
      return { ...state, x: state.x + dx, y: state.y + dy, facing, message: '' };
    }
    case 'INTERACT': return state.mode !== 'journey' || state.battle || state.result || state.dialogue || state.puzzle || state.transition ? state : interact(state);
    case 'DIALOGUE_CHOICE': {
      const conversation = state.dialogue?.conversation;
      if (!conversation || state.mode !== 'journey' || state.battle || state.result || state.puzzle || state.transition || conversation.regionId !== state.locationId) return state;
      const object = nearbyInteractable(state);
      const stage = object && activeStoryStage(state, object);
      if (conversation.type === 'topic') {
        if (!object || object.id !== conversation.objectId || stage) return state;
        const topic = residentTopics(state, object)?.find(([id]) => id === action.choiceId);
        return topic ? talk(state, object.name, topic[2]) : state;
      }
      if (!stage || stage.kind !== 'choice' || stage.flag !== conversation.id || stage.id !== conversation.stepId || object.id !== conversation.objectId) return state;
      const choice = stage.choices.find(entry=>entry.id === action.choiceId);
      if (!choice) return state;
      return talk({ ...state, flags: { ...state.flags, [stage.flag]:true, [choice.flag]:true } }, object.name, choice.text);
    }
    case 'STORY_CHOICE': {
      const puzzle = state.puzzle?.kind === 'story' && STORY_PUZZLES[state.puzzle.id];
      const object = nearbyInteractable(state);
      const stage = object && activeStoryStage(state, object);
      if (!puzzle || !stage || stage.kind !== 'puzzle' || stage.puzzle !== puzzle.id || state.mode !== 'journey' || puzzle.requires.some(flag=>!state.flags[flag]) || !Number.isInteger(state.puzzle.step) || state.puzzle.step < 0 || state.puzzle.step >= puzzle.sequence.length || !puzzle.choices.some(choice=>choice.id===action.choice)) return state;
      if (action.choice !== puzzle.sequence[state.puzzle.step]) return { ...state, puzzle:{...state.puzzle,step:0}, message:'The pattern resets. Read the clue and try again.' };
      if (state.puzzle.step + 1 < puzzle.sequence.length) return {...state,puzzle:{...state.puzzle,step:state.puzzle.step+1},message:'The pattern responds.'};
      return talk({...grantFlag(state,puzzle.flag),puzzle:null},puzzle.title,puzzle.text);
    }
    case 'PUZZLE_CHOICE': {
      if (!state.puzzle || state.puzzle.kind || !LAMP_CHOICES.some(lamp => lamp.id === action.lamp)) return state;
      if (action.lamp !== RELAY_SEQUENCE[state.puzzle.step]) return { ...state, puzzle: { step: 0 }, message: 'The lamps reset. Recall the order in the notes.' };
      if (state.puzzle.step === 0) return { ...state, puzzle: { step: 1 }, message: 'Amber hums. Choose the second lamp.' };
      return talk({ ...grantFlag(state, 'relayRestored', 20), puzzle: null }, 'Archive Relay', 'Both lamps shine. The Warden waits to the north; then bring the signal home to Mara.');
    }
    case 'VALLEY_CHOICE': {
      const puzzle = state.puzzle?.kind === 'valley' && Object.hasOwn(VALLEY_PUZZLES, state.puzzle.id) && VALLEY_PUZZLES[state.puzzle.id];
      if (!puzzle || state.mode !== 'journey' || state.flags[puzzle.flag] || puzzle.requires.some(flag => !state.flags[flag]) || !Number.isInteger(state.puzzle.step) || state.puzzle.step < 0 || state.puzzle.step >= puzzle.sequence.length || !puzzle.choices.some(choice => choice.id === action.choice)) return state;
      if (action.choice !== puzzle.sequence[state.puzzle.step]) return { ...state, puzzle: { ...state.puzzle, step: 0 }, message: 'The sequence resets. Read the clue and try again.' };
      if (state.puzzle.step + 1 < puzzle.sequence.length) return { ...state, puzzle: { ...state.puzzle, step: state.puzzle.step + 1 }, message: 'The pattern responds. Choose the next mark.' };
      return talk({ ...grantFlag(state, puzzle.flag, puzzle.flag === 'sunwardStamp' ? 20 : 0), puzzle: null }, puzzle.title, puzzle.text);
    }
    case 'CANCEL_PUZZLE': return state.puzzle ? { ...state, puzzle: null } : state;
    case 'BATTLE_MOVE': {
      const member = activeCompanion(state);
      const move = MOVES.find(entry => entry.id === action.moveId);
      if (!state.battle || state.result || !member?.hp || !move || !member.moves.includes(move.id) || member.energy < move.cost) return state;
      const bonus = state.battle.enemy.intent.id === 'gather' && (move.id === 'fork' || move.id === 'recall' && state.flags.noteRead) ? 5 : 0;
      const damage = move.damage + member.level - 1 + bonus;
      const hp = Math.max(0, state.battle.enemy.hp - damage);
      const next = { ...state, team: state.team.map(entry => entry.id === member.id ? { ...entry, energy: Math.min(entry.maxEnergy, entry.energy - move.cost + move.restore) } : entry), battle: { ...state.battle, enemy: { ...state.battle.enemy, hp } } };
      if (!hp) return finishBattle(next, 'won');
      return enemyTurn(next, `${member.name}: ${move.name} dealt ${damage}.`, move.guard);
    }
    case 'SWITCH_COMPANION': {
      if (state.result || state.dialogue || state.puzzle || state.transition || state.activeId === action.companionId || !state.team.some(member => member.id === action.companionId && member.hp > 0)) return state;
      const next = { ...state, activeId: action.companionId };
      return state.battle ? enemyTurn(next, `${activeCompanion(next).name} takes the lead.`) : next;
    }
    case 'USE_ITEM': {
      if (state.result || state.dialogue || state.puzzle || state.transition) return state;
      const item = ITEMS.find(entry => entry.id === action.itemId);
      const member = state.team.find(entry => entry.id === (action.companionId === undefined ? state.activeId : action.companionId));
      const quantity = state.inventory[action.itemId];
      if (!item || !member?.hp || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 || !item.heal && !item.energy || item.heal && member.hp === member.maxHp || item.energy && member.energy === member.maxEnergy) return state;
      const next = { ...state, inventory: { ...state.inventory, [item.id]: quantity - 1 }, team: state.team.map(entry => entry.id === member.id ? { ...entry, hp: Math.min(entry.maxHp, entry.hp + (item.heal || 0)), energy: Math.min(entry.maxEnergy, entry.energy + (item.energy || 0)) } : entry) };
      return state.battle ? enemyTurn(next, `${member.name} used ${item.name}.`) : { ...next, message: `${item.name} used.` };
    }
    case 'RETREAT': return state.battle ? finishBattle(state, 'retreated') : state;
    case 'REST': return !state.battle && !state.result && !state.dialogue && !state.puzzle && !state.transition && state.mode === 'journey' && state.locationId === 'frontier' && nearbyInteractable(state)?.id === 'rest' ? { ...recover(state), message: 'The team rests. HP and energy restored.' } : state;
    case 'RETRY_BATTLE': return !state.battle && state.result && state.mode !== 'journey' && (state.mode === 'practice' || state.result.outcome !== 'won') ? beginBattle(recover(state), state.mode === 'practice' ? 'practice-wisp' : CIRCUIT_IDS[state.circuit.index]) : state;
    case 'CONTINUE_RESULT': {
      if (!state.result) return state;
      if (state.mode === 'practice') return beginBattle(recover(state), 'practice-wisp');
      if (state.mode === 'circuit') {
        if (state.circuit.completed) return { ...state, result: null, message: 'Three rivals cleared. Return to Journey or start a new circuit.' };
        const index = state.result.outcome === 'won' ? state.circuit.index + 1 : state.circuit.index;
        return beginBattle(recover({ ...state, circuit: { ...state.circuit, index } }), CIRCUIT_IDS[index]);
      }
      return { ...state, result: null };
    }
    default: return state;
  }
}

export function adventureReducer(state, action) {
  const next = reduceAdventure(state, action);
  return next.mode === 'journey' && next.trackedQuest && normalizeTrackedQuest(next, next.trackedQuest) === null ? { ...next, trackedQuest: null } : next;
}
