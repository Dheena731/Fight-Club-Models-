import { resolveTrackedQuest } from '../../../shared/rpg/questTracking.js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useGameDispatch, useGameState } from '../game/gameHooks';
import { COMPANIONS, ADVENTURE_REGIONS, ITEMS, MOVES, EXPLORATION_FLAG_IDS, ENCOUNTERS, terrainAt } from '../../../shared/rpg/adventureContent.js';
import { createAdventure, adventureReducer, activeCompanion, availableTraversal, nearbyInteractable, adventureObjective, valleyProgress, sideObjective, townObjective, townQuestProgress, unlockedRewardIds } from '../../../shared/rpg/adventure.js';
import { journeyStorageIdentity, readAdventure, retryGameSave, writeGameProfile, writeAdventure as saveAdventure } from '../lib/adventureStorage.js';
import { createMovementController, MOVEMENT_KEYS } from '../lib/adventureMovement.js';
import { loadCircuitRecord, saveCircuitRecord } from '../../../shared/rpg/adventureSave.js';
import { createProfile, loadProfile, syncAdventureProfile, profileSnapshot, getCosmetic } from '../../../shared/rpg/profile.js';
import AdventureScene from './AdventureScene';
import FieldIcon from './FieldIcon';
import { FieldHeader, FieldControls } from './FieldControls';
import CompanionArt from './CompanionArt';
import GameDialog from './GameDialog';
import Locker from './Locker';
import FieldMap from './FieldMap';
import { adventureRoute } from '../../../shared/rpg/adventureNavigation.js';
import SaveDataPanel from './SaveDataPanel';
import * as sfx from '../lib/sfx';
import ValleyAlmanac from './ValleyAlmanac';
import StoryJournal, { PersonalQuests } from './StoryJournal';
import { currentStory } from '../../../shared/rpg/story.js';
import { STORY_PUZZLES } from '../../../shared/rpg/storyContent.js';
import './story.css';
import './almanac.css';
import './labHud.css';
import { VALLEY_PUZZLES } from '../../../shared/rpg/valleyContent.js';

function navigateFieldMenu(event) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  const buttons = [...event.currentTarget.querySelectorAll('button:enabled, summary')];
  const current = event.target.getBoundingClientRect();
  const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
  const direction = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
  let nearest;
  let best = Infinity;
  for (const button of buttons) {
    const rect = button.getBoundingClientRect();
    const dx = (rect.left + rect.right - current.left - current.right) / 2;
    const dy = (rect.top + rect.bottom - current.top - current.bottom) / 2;
    const along = direction * (horizontal ? dx : dy);
    const across = Math.abs(horizontal ? dy : dx);
    if (along < 4 || along + across * 2 >= best) continue;
    best = along + across * 2;
    nearest = button;
  }
  event.preventDefault();
  if (nearest) {
    nearest.focus();
    sfx.tick();
  }
}

const MOVE_LIST = Array.isArray(MOVES) ? MOVES : Object.values(MOVES);

function Meter({ value, max, label, energy = false }) {
  return <span className={`journey-meter ${energy ? 'is-energy' : ''}`}><span>{label} <b>{value}/{max}</b></span><span className="journey-meter-track" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><i style={{ width: `${Math.max(0, Math.min(100, value / max * 100))}%` }} /></span></span>;
}

function PackContents({ state, dispatch }) {
  return <div className="journey-pack-items">{ITEMS.filter(item => item.heal || item.energy).map(item => {
    const quantity = state.inventory[item.id];
    return <article key={item.id}><h3>{item.name} × {quantity}</h3><p>{item.description}</p><div className="journey-inline-actions">{state.team.map(member => <button key={member.id} className="journey-button" disabled={quantity <= 0 || member.hp === 0 || (item.heal ? member.hp >= member.maxHp : member.energy >= member.maxEnergy)} onClick={() => dispatch({ type: 'USE_ITEM', itemId: item.id, companionId: member.id })}>{member.name} · {item.heal ? `${member.hp}/${member.maxHp} HP` : `${member.energy}/${member.maxEnergy} energy`}</button>)}</div></article>;
  })}<p className="journey-muted">{state.battle ? 'Using an item spends your turn. The opponent still acts.' : 'Using an item outside battle is free. Town rest restores the team without consuming items.'}</p></div>;
}

function IdentityPreview({ profile, onBack }) {
  const title = getCosmetic(profile.loadout.titleId);
  return <div className="journey-identity-preview"><p className="journey-muted">Local identity preview · no match or model calls</p>
    <div className="journey-versus-pair"><section><p>Your companion</p><CompanionArt id={profile.companionId} skinId={profile.loadout.skinId} /><h3>{profile.trainerName}</h3><p>{title?.name || 'Frontier Trainer'}</p><div className="journey-pinned-badges">{profile.loadout.badgeIds.map((id) => <span key={id}>{getCosmetic(id)?.name || id}</span>)}</div><small>Adventure Lv. {profile.level} · {profile.worldsCleared} world cleared · Local / unverified</small></section>
      <span className="journey-versus-word">VS</span><section><p>Example rival</p><CompanionArt id="duplet" /><h3>Practice Rival</h3><p>Not another online player</p><small>Your companion is your identity. In the Live Arena, the selected AI model produces the responses.</small></section></div>
    <button className="journey-button is-primary" onClick={onBack}>Back to the Locker</button>
  </div>;
}

function BattleScreen({ state, dispatch, profile, onExit }) {
  const headingRef = useRef(null);
  useEffect(() => { headingRef.current?.focus(); }, []);
  const companion = activeCompanion(state);
  const [command, setCommand] = useState('fight');
  const enemy = state.battle.enemy;
  const intent = typeof enemy.intent === 'object' ? enemy.intent.description || enemy.intent.name : enemy.intent;
  const enemyArtId = ENCOUNTERS[state.battle.encounterId]?.artId || enemy.artId || ({ 'rival-scout': 'zipcat', 'rival-scholar': 'latticewing', 'rival-keeper': 'rampart' }[enemy.id]) || enemy.id;
  const moves = companion.moves.map((entry) => typeof entry === 'string' ? MOVE_LIST.find((move) => move.id === entry) : entry).filter(Boolean);
  return <main className="journey-battle-screen">
    <header className="journey-battle-topline"><span>{state.mode === 'journey' ? ADVENTURE_REGIONS[state.locationId].name : state.mode === 'practice' ? 'PRACTICE · NO STORY REWARDS' : 'RIVAL CIRCUIT'}</span><span>Turn {state.battle.turn + 1} · Offline tactics</span></header>
    <div className={`journey-battle-scene is-${state.locationId}`}>
      <div className="journey-battle-distant" aria-hidden="true" />
      <section className="journey-combatant-info is-enemy"><div><h1 ref={headingRef} tabIndex={-1}>{enemy.name}</h1><span>{state.mode === 'circuit' ? 'Rival team' : ENCOUNTERS[state.battle.encounterId]?.story ? 'Story guardian' : ENCOUNTERS[state.battle.encounterId]?.valley ? 'Valley guardian' : 'Wild signal'}</span></div><Meter value={enemy.hp} max={enemy.maxHp} label="Opponent HP" /></section>
      <div className="journey-enemy-platform" aria-hidden="true" />
      <div key={`enemy-${state.battle.turn}`} className={`journey-enemy-art ${state.battle.turn > 0 ? 'is-hit' : ''}`}><CompanionArt id={enemyArtId} variant="front" alt={enemy.name} /></div>
      <div className="journey-ally-platform" aria-hidden="true" />
      <div key={`ally-${companion.id}-${state.battle.turn}`} className={`journey-ally-art ${state.battle.turn > 0 ? 'is-acting' : ''}`}><CompanionArt id={companion.id} variant="back" skinId={profile.loadout.skinId} /></div>
      <section className="journey-combatant-info is-ally"><div><h2>{companion.name}</h2><span>Lv. {companion.level} · {companion.affinity}</span></div><Meter value={companion.hp} max={companion.maxHp} label="Companion HP" /><Meter value={companion.energy} max={companion.maxEnergy} label="Energy" energy /></section>
      <div className="journey-battle-party" aria-label="Your team">{state.team.map((member) => <span key={member.id} className={`${member.hp > 0 ? 'is-ready' : 'is-fainted'} ${member.id === state.activeId ? 'is-active' : ''}`} title={`${member.name}: ${member.hp}/${member.maxHp} HP`}>{member.id === state.activeId ? '◆' : '◇'}</span>)}</div>
    </div>
    <section className="journey-battle-console" aria-label="Battle commands">
      <div className="journey-battle-narration"><p className="journey-intent"><strong>Next intent</strong> {intent || 'Watch the signal carefully.'}</p><p aria-live="polite" aria-atomic="true">{(Array.isArray(state.battle.log) ? state.battle.log.slice(-2).join(' ') : state.battle.log) || state.message || `What will ${companion.name} do?`}</p></div>
      <div className="journey-command-area">
        <nav className="journey-command-tabs" aria-label="Command group">{[['fight', 'Fight'], ['team', 'Team'], ['pack', 'Pack'], ['retreat', 'Retreat']].map(([id, label]) => <button key={id} className={`journey-command-tab ${command === id ? 'is-selected' : ''}`} aria-pressed={command === id} onClick={() => setCommand(id)}>{label}</button>)}</nav>
        {command === 'fight' && <div className="journey-moves">{moves.map((move) => <button key={move.id} className="journey-move" disabled={companion.energy < move.cost || companion.hp <= 0} onClick={() => dispatch({ type: 'BATTLE_MOVE', moveId: move.id })}><strong>{move.name}</strong><span>{move.description}</span><small>{move.cost ? `${move.cost} energy` : 'Free · recover energy'}</small></button>)}</div>}
        {command === 'team' && <div className="journey-battle-team">{state.team.map((member) => <button key={member.id} className="journey-button" disabled={member.id === state.activeId || member.hp <= 0} onClick={() => { dispatch({ type: 'SWITCH_COMPANION', companionId: member.id }); setCommand('fight'); }}><strong>{member.name}</strong><span>{member.hp}/{member.maxHp} HP {member.id === state.activeId ? '· Active' : member.hp === 0 ? '· Resting' : '· Switch in'}</span></button>)}<p className="journey-muted">Switching during battle spends your turn. A conscious companion can take over after a faint.</p></div>}
        {command === 'pack' && <PackContents state={state} dispatch={dispatch} />}
        {command === 'retreat' && <div className="journey-pack-command"><p>Return safely without claiming a victory. Your completed quests stay with you.</p><button className="journey-button" onClick={() => dispatch({ type: 'RETREAT' })}>Retreat from encounter</button>{state.mode !== 'journey' && <button className="journey-button" onClick={onExit}>Return to title</button>}</div>}
      </div>
    </section>
  </main>;
}

export default function Adventure() {
  const game = useGameState(); const dispatchGame = useGameDispatch();
  const [loaded] = useState(() => readAdventure());
  const [state, dispatch] = useReducer(adventureReducer, null, () => {
    const initial = game.adventure || loaded.state || createAdventure({});
    return { ...initial, circuit: { ...initial.circuit, bestWins: Math.max(initial.circuit.bestWins, loadCircuitRecord().bestWins) } };
  });
  const [journalView, setJournalView] = useState('story');
  const [panel, setPanel] = useState(null); const [profile, setProfile] = useState(() => loadProfile() || createProfile());
  const [initialProfileIdentity] = useState(() => journeyStorageIdentity());
  const profileJourney = state.mode === 'journey' ? state : state.returnJourney;
  const profileIdentity = profileJourney ? `journey:${profileJourney.runId}` : initialProfileIdentity;
  const [saveError, setSaveError] = useState(loaded.error); const [savedAt, setSavedAt] = useState('');
  useEffect(() => { if (panel) sfx.tick(); }, [panel]);
  const [trackedDestination, setTrackedDestination] = useState(null);
  const trackedQuest = resolveTrackedQuest(state, state.trackedQuest);
  const target = trackedQuest?.next || (trackedDestination?.runId === state.runId ? trackedDestination : null);
  const route = adventureRoute(state, target);
  const [showArenaConsent, setShowArenaConsent] = useState(false);
  const [muted, setMuted] = useState(sfx.isMuted);
  const [zoom, setZoom] = useState(1);
  const movementRef = useRef(null);
  if (!movementRef.current) movementRef.current = createMovementController();
  const shiftKeys = useRef(new Set()); const runToggle = useRef(false);
  const [running, setRunning] = useState(false);
  const scenePaused = Boolean(panel || state.battle || state.dialogue || state.result || state.puzzle || showArenaConsent || state.transition || (state.mode === 'circuit' && state.circuit.completed));
  const paused = scenePaused || Boolean(state.traversal);
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const stateRef = useRef(state); stateRef.current = state;
  const previousSoundState = useRef(state);
  const [fieldAudioActive, setFieldAudioActive] = useState(() => !document.hidden && document.hasFocus());
  const dialogueRef = useRef(state.dialogue); dialogueRef.current = state.dialogue;
  const companion = activeCompanion(state); const nearby = nearbyInteractable(state); const region = ADVENTURE_REGIONS[state.locationId];
  const localFieldwork = valleyProgress(state).find(project => project.regionId === (region.parentRegion || region.id) && !project.complete);
  const optionalObjective = localFieldwork ? `Almanac · ${localFieldwork.objective}` : townObjective(state) || sideObjective(state);
  const townTasks = townQuestProgress(state);
  const storyChapter = currentStory(state);
  const storyTitle = state.flags.questComplete ? storyChapter?.name || 'Stories of the valley' : 'The Lantern Signal';
  const valleyPuzzle = state.puzzle?.kind === 'valley' ? VALLEY_PUZZLES[state.puzzle.id] : null;
  const storyPuzzle = state.puzzle?.kind === 'story' ? STORY_PUZZLES[state.puzzle.id] : null;
  const fieldPuzzle = storyPuzzle || valleyPuzzle;
  function clearRoute() {
    setTrackedDestination(null);
    dispatch({ type: 'CLEAR_TRACKED_QUEST' });
  }
  function trackFromJournal(destination) {
    if (destination.questId) {
      setTrackedDestination(null);
      dispatch({ type: 'TRACK_QUEST', id: destination.questId, stageFlag: destination.stageFlag });
    } else {
      dispatch({ type: 'CLEAR_TRACKED_QUEST' });
      setTrackedDestination({ ...destination, runId: state.runId });
    }
    setPanel(null);
  }
  const district = region.districts?.find(area => state.x >= area.x && state.y >= area.y && state.x < area.x + area.w && state.y < area.y + area.h);
  const traversal = availableTraversal(state);
  const traversalLabel = { jump: 'Jump', climb: 'Climb', ledge: 'Drop' }[traversal?.kind || state.traversal?.kind] || 'Traverse';
  const finishTraversal = useCallback((id) => dispatch({ type: 'END_TRAVERSAL', id }), []);
  const updateRunning = useCallback(() => {
    const value = runToggle.current || shiftKeys.current.size > 0;
    movementRef.current.setRunning(value);
    setRunning(value);
  }, []);
  const clearInputs = useCallback(() => {
    movementRef.current.cancel();
    shiftKeys.current.clear();
    runToggle.current = false;
    setRunning(false);
  }, []);

  useEffect(() => {
    if (state.mode !== 'journey') return;
    const timer = setTimeout(() => {
      const okay = saveAdventure(state);
      setSaveError(okay ? '' : 'Progress could not be saved. Storage may be unavailable, or a different Journey was started in another tab. Your current saved Journey has not been replaced.');
      if (!okay) return; // A stale tab must not replace a restored Locker either.
      setSavedAt('Saved on this device');
      setProfile((previous) => {
        const next = syncAdventureProfile(previous, { trainerName: state.trainerName, companionId: state.activeId, level: activeCompanion(state).level, worldsCleared: state.flags.questComplete ? 1 : 0, rewardIds: unlockedRewardIds(state) });
        if (!writeGameProfile(next, `journey:${state.runId}`)) setSaveError('Your Locker could not be saved. Allow browser storage, or return to title if another tab restored a Journey.');
        return next;
      });
    }, 160);
    return () => clearTimeout(timer);
  }, [state]);
  useEffect(() => {
    if (state.mode === 'circuit' && (state.result || state.circuit.completed) && !saveCircuitRecord(state.circuit)) {
      setSaveError('Your Circuit record could not be saved. Keep this tab open and allow browser storage before leaving.');
    }
  }, [state.mode, state.result, state.circuit]);

  useEffect(() => {
    if (state.transition === 'arena') setShowArenaConsent(true);
  }, [state.transition]);
  useEffect(() => {
    if (['won', 'restored', 'festival', 'river-restored', 'stars-restored'].includes(state.result?.outcome)) sfx.bell();
  }, [state.result]);

  useEffect(() => {
    const previous = previousSoundState.current;
    previousSoundState.current = state;
    if (state.mode !== 'journey' || previous.mode !== state.mode) return;
    const surface = terrainAt(state.locationId, state.x, state.y);
    if (previous.locationId !== state.locationId) sfx.travel();
    else if (state.traversal && state.traversal.id !== previous.traversal?.id) sfx.traverse(state.traversal.kind);
    else if (previous.traversal && !state.traversal) sfx.land(surface);
    else if (!state.traversal && (state.x !== previous.x || state.y !== previous.y)) sfx.footstep(terrainAt(previous.locationId, previous.x, previous.y), running);
    if (EXPLORATION_FLAG_IDS.some(flag => state.flags[flag] && !previous.flags[flag])) sfx.discovery();
    else if (state.dialogue && state.dialogue !== previous.dialogue) sfx.interact();
  }, [state, running]);

  useEffect(() => {
    const onVisibility = () => setFieldAudioActive(!document.hidden && document.hasFocus());
    const onBlur = () => setFieldAudioActive(false);
    window.addEventListener('focus', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (muted || scenePaused || !fieldAudioActive || state.mode !== 'journey') return;
    return sfx.startAdventureAmbience(region.biome || state.locationId);
  }, [muted, scenePaused, fieldAudioActive, region.biome, state.locationId, state.mode]);

  useEffect(() => {
    if (paused) clearInputs();
  }, [paused, clearInputs]);
  useEffect(() => { clearInputs(); }, [state.locationId, state.mode, state.transition, clearInputs]);
  useEffect(() => {
    let frame;
    const step = (now) => {
      const current = stateRef.current;
      const movement = !pausedRef.current && movementRef.current.tick(now, terrainAt(current.locationId, current.x, current.y));
      if (movement) dispatch({ type: 'MOVE', dx: movement[0], dy: movement[1] });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const onVisibility = () => { if (document.hidden) clearInputs(); };
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      movementRef.current.cancel();
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [clearInputs]);
  useEffect(() => {
    const onKey = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      if (dialogueRef.current && !dialogueRef.current.choices?.length && ['KeyE', 'Space'].includes(event.code) && !event.target.closest?.('input,textarea,select,[contenteditable="true"]')) {
        event.preventDefault();
        if (!event.repeat) dispatch({ type: 'DISMISS_DIALOGUE' });
        return;
      }
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,dialog,[contenteditable="true"]')) return;
      if (event.code === 'Escape' && !event.repeat && !pausedRef.current) {
        event.preventDefault();
        clearInputs();
        setPanel('menu');
        return;
      }
      if (pausedRef.current) return;
      const movement = MOVEMENT_KEYS[event.code];
      if (movement) {
        event.preventDefault();
        if (event.repeat) return;
        if (event.target.closest?.('button')) document.querySelector('.journey-world-canvas')?.focus({ preventScroll: true });
        movementRef.current.press(event.code, movement);
        const current = stateRef.current;
        const step = movementRef.current.tick(performance.now(), terrainAt(current.locationId, current.x, current.y));
        if (step) dispatch({ type: 'MOVE', dx: step[0], dy: step[1] });
      }
      else if (['ShiftLeft', 'ShiftRight'].includes(event.code)) { shiftKeys.current.add(event.code); updateRunning(); }
      else if (event.repeat) return;
      else if (event.code === 'KeyE' || (event.code === 'Space' && !event.target.closest?.('button'))) {
        event.preventDefault();
        dispatch({ type: event.code === 'Space' && availableTraversal(stateRef.current) ? 'TRAVERSE' : 'INTERACT' });
      }
      else if (event.code === 'KeyL') { clearInputs(); setPanel('locker'); }
      else if (event.code === 'KeyJ') { clearInputs(); setPanel('journal'); }
      else if (event.code === 'KeyT') { clearInputs(); setPanel('team'); }
      else if (event.code === 'KeyI') { clearInputs(); setPanel('pack'); }
      else if (event.code === 'KeyM') { clearInputs(); setPanel('map'); }
    };
    const onKeyUp = (event) => {
      movementRef.current.release(event.code);
      if (shiftKeys.current.delete(event.code)) updateRunning();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); };
  }, [clearInputs, updateRunning]);

  function exit() {
    clearInputs();
    const journey = state.mode === 'journey' ? state : state.returnJourney ? adventureReducer(state, { type: 'EXIT_MODE' }) : null;
    if (journey && !saveAdventure(journey)) { setSaveError('Could not save. Stay here and retry before leaving.'); return; }
    dispatchGame({ type: 'RETURN_TITLE' });
  }
  function changeProfile(next) {
    if (!writeGameProfile(next, profileIdentity)) {
      setSaveError('Your Locker could not be saved. Storage may be unavailable, or another tab restored a Journey. Return to title to load the current saves.');
      return false;
    }
    setProfile(next);
    return true;
  }
  function move(dx, dy) { if (!pausedRef.current) dispatch({ type: 'MOVE', dx, dy }); }
  function hold(event, dx, dy) {
    event.preventDefault();
    if (pausedRef.current) return;
    document.querySelector('.journey-world-canvas')?.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    movementRef.current.press(`pointer:${event.pointerId}`, [dx, dy]);
    const current = stateRef.current;
    const step = movementRef.current.tick(performance.now(), terrainAt(current.locationId, current.x, current.y));
    if (step) move(...step);
  }
  const stopHold = (event) => movementRef.current.release(`pointer:${event.pointerId}`);
  function startMode(type) {
    clearInputs();
    if (state.mode === 'journey' && !saveAdventure(state)) { setSaveError('Could not save your Journey before changing modes. Please retry.'); return; }
    setPanel(null); dispatch({ type });
  }
  function retrySave() { if (retryGameSave(state, profile, undefined, profileIdentity)) setSaveError(''); }
  const saveNotice = saveError && <div className="journey-save-inline" role="alert"><p>{saveError}</p><div className="journey-inline-actions"><button className="journey-button" onClick={retrySave}>Retry save</button><button className="journey-button" onClick={() => dispatchGame({ type: 'RETURN_TITLE' })}>Leave without saving</button></div></div>;

  const recordedSites = Object.values(ADVENTURE_REGIONS).flatMap(entry => entry.objects
    .filter(object => object.discoveryFlag && state.flags[object.discoveryFlag])
    .map(object => ({ id: `${entry.id}:${object.id}`, name: object.name, region: entry.name })));

  if (state.battle && !state.result) return <><BattleScreen state={state} dispatch={dispatch} profile={profile} onExit={exit} />{saveError && <div className="journey-save-warning" role="alert">{saveError}<button onClick={retrySave}>Retry save</button><button onClick={() => dispatchGame({ type: 'RETURN_TITLE' })}>Leave without saving</button></div>}</>;

  return <main className="journey-game lab-hud" data-gamepad-context={`${state.locationId}:${state.mode}:${paused}`}>
    <FieldHeader region={region.name} open={setPanel}
      subtitle={state.mode === 'journey' ? district?.name : state.mode === 'practice' ? 'Practice · separate progress' : 'Rival Circuit · separate progress'}
      title={trackedQuest?.name || storyTitle} objective={trackedQuest?.next?.objective || adventureObjective(state)}
      route={route} clearRoute={clearRoute} />

    <section className="journey-map-stage" aria-label="Exploration"><AdventureScene state={state} motion={{ running, paused: scenePaused, zoom }} onTraversalEnd={finishTraversal} onZoom={delta => setZoom(value => Math.max(1, Math.min(3, value + delta)))} />
    </section>

    <FieldControls state={state} companion={companion} skin={profile.loadout.skinId} open={setPanel}
      nearby={nearby} traversal={traversal} traversalLabel={traversalLabel} paused={paused}
      hold={hold} release={stopHold} move={move} dispatch={dispatch} running={running}
      toggleRun={() => { runToggle.current = !runToggle.current; updateRunning(); }} />
    <span className="field-sr" role="status">{savedAt}</span>
    {state.message && !scenePaused && !nearby && !traversal && <div className="field-toast" role="status" key={state.message}>{state.message}</div>}

    {panel === 'objective' && <GameDialog notice={saveNotice} title={trackedQuest?.name || storyTitle} onClose={() => setPanel(null)} className="field-notes">
      <p>{trackedQuest?.next?.objective || adventureObjective(state)}</p>
      {route && <p><strong>To {route.name}</strong><br/>{route.blocked ? 'Route locked · check the field map' : route.arrived ? 'Destination reached' : `${route.next.name} lies ${route.direction} · column ${route.next.x}, row ${route.next.y}`}</p>}
      {!trackedQuest && optionalObjective && <p>{optionalObjective}</p>}
      {state.message && <p className="journey-muted">{state.message}</p>}
      <div className="journey-inline-actions">
        <button className="journey-button" onClick={() => setPanel('journal')}>Open journal</button>
        <button className="journey-button is-primary" onClick={() => setPanel('map')}>Field map</button>
      </div>
    </GameDialog>}
    {saveError && <div className="journey-save-warning" role="alert">{saveError}<button onClick={retrySave}>Retry save</button><button onClick={() => dispatchGame({ type: 'RETURN_TITLE' })}>Leave without saving</button></div>}

    {state.dialogue && <GameDialog notice={saveNotice} title={state.dialogue.speaker} onClose={() => dispatch({ type: 'DISMISS_DIALOGUE' })} className="journey-narrative-dialog"><p className="journey-narrative-text" aria-live="polite">{state.dialogue.text}</p>{state.dialogue.choices?.length ? <div className="journey-dialogue-choices" role="group" aria-label="Choose your reply">{state.dialogue.choices.map(choice => <button key={choice.id} className="journey-button" onClick={() => dispatch({ type: 'DIALOGUE_CHOICE', choiceId: choice.id })}>{choice.label}</button>)}</div> : <button className="journey-button is-primary" onClick={() => dispatch({ type: 'DISMISS_DIALOGUE' })}>Continue ▸</button>}{nearby?.valleyBoard && <button className="journey-button" onClick={() => { dispatch({ type: 'DISMISS_DIALOGUE' }); setJournalView('almanac'); setPanel('journal'); }}>Open Valley Almanac</button>}</GameDialog>}

    {state.puzzle && !fieldPuzzle && !state.dialogue && <GameDialog notice={saveNotice} title="Archive Relay · Recall" onClose={() => dispatch({ type: 'CANCEL_PUZZLE' })}><p>Remember the sequence in the relay notes. Which lamp comes next?</p><div className="journey-relay-lamps"><button className="journey-lamp is-amber" onClick={() => dispatch({ type: 'PUZZLE_CHOICE', lamp: 'amber' })}>Amber lamp</button><button className="journey-lamp is-cyan" onClick={() => dispatch({ type: 'PUZZLE_CHOICE', lamp: 'cyan' })}>Cyan lamp</button></div><p aria-live="polite">{state.message}</p><p className="journey-muted">Recall means applying a clue you learned earlier. No model call is needed.</p></GameDialog>}

    {fieldPuzzle && !state.dialogue && <GameDialog notice={saveNotice} title={fieldPuzzle.title} onClose={() => dispatch({ type: 'CANCEL_PUZZLE' })} className="journey-field-puzzle">
      <p>{fieldPuzzle.clue}</p>{fieldPuzzle.prompts?.[state.puzzle.step] && <p className="journey-puzzle-question">{fieldPuzzle.prompts[state.puzzle.step]}</p>}
      <ol className="journey-puzzle-sequence" style={{ gridTemplateColumns: `repeat(${fieldPuzzle.sequence.length}, minmax(0, 1fr))` }} aria-label="Mechanism progress">{fieldPuzzle.sequence.map((choice, index) => <li key={index} className={index < state.puzzle.step ? 'is-set' : ''}>{index < state.puzzle.step ? fieldPuzzle.choices.find(entry => entry.id === choice).name : <span aria-label={index === state.puzzle.step ? 'Choose this step' : 'Waiting'}>{index + 1}</span>}</li>)}</ol>
      <div className="journey-puzzle-choices">{fieldPuzzle.choices.map(choice => <button key={choice.id} className="journey-button" onClick={() => dispatch({ type: storyPuzzle ? 'STORY_CHOICE' : 'VALLEY_CHOICE', choice: choice.id })}>{choice.name}</button>)}</div>
      <p className="journey-puzzle-feedback" role="status">{state.message}</p><p className="journey-muted">A wrong choice resets the sequence. You can leave and try again without losing your progress.</p>
    </GameDialog>}

    {state.result && <GameDialog notice={saveNotice} title={state.result.heading || (state.result.outcome === 'won' ? 'A signal cleared!' : 'A moment to recover')} className="journey-result-dialog"><div className="journey-result-display"><CompanionArt id={companion.id} /><div><p className="journey-result-outcome">{['river-restored', 'stars-restored'].includes(state.result.outcome) ? 'CHAPTER COMPLETE' : state.result.outcome === 'festival' ? 'THE VALLEY LIGHTS TOGETHER' : state.result.outcome === 'restored' ? 'WELCOME HOME, LANTERN KEEPER' : state.result.outcome === 'won' ? 'VICTORY' : state.result.outcome === 'lost' ? 'RECOVER & TRY AGAIN' : 'SAFE RETURN'}</p><p>{state.result.text}</p>{state.result.rewards?.length > 0 && <ul className="journey-reward-list">{state.result.rewards.map((reward, index) => <li key={typeof reward === 'string' ? reward : index}>✦ {typeof reward === 'string' ? getCosmetic(reward)?.name || reward : reward.name || reward.id}</li>)}</ul>}<p className="journey-muted">{state.mode === 'journey' ? 'Quest rewards are granted once. Progress stays with you.' : 'This mode does not grant Journey XP or cosmetics.'}</p></div></div><div className="journey-inline-actions"><button className="journey-button is-primary" onClick={() => dispatch({ type: 'CONTINUE_RESULT' })}>{state.mode === 'practice' ? 'Practice again ▸' : state.mode === 'circuit' && !state.circuit.completed ? 'Next encounter ▸' : 'Continue ▸'}</button>{['restored', 'festival', 'river-restored', 'stars-restored'].includes(state.result.outcome) && <button className="journey-button" onClick={() => { dispatch({ type: 'CONTINUE_RESULT' }); setPanel('locker'); }}>Equip your rewards</button>}{state.mode !== 'journey' && <>{state.returnJourney && <button className="journey-button" onClick={() => dispatch({ type: 'EXIT_MODE' })}>Return to Journey</button>}<button className="journey-button" onClick={exit}>Return to title</button></>}</div></GameDialog>}

    {state.mode === 'circuit' && state.circuit.completed && !state.result && <GameDialog notice={saveNotice} title="Rival Circuit cleared"><p>You cleared all three local rivals. Your best run is {state.circuit.bestWins}/3. Journey rewards and XP are unchanged.</p><div className="journey-inline-actions">{state.returnJourney && <button className="journey-button is-primary" onClick={() => dispatch({ type: 'EXIT_MODE' })}>Return to Journey</button>}<button className="journey-button" onClick={() => dispatch({ type: 'START_CIRCUIT' })}>Run the circuit again</button><button className="journey-button" onClick={exit}>Return to title</button></div></GameDialog>}
    {panel === 'team' && <GameDialog notice={saveNotice} title="Your traveling team" icon={<FieldIcon name="team"/>} onClose={() => setPanel(null)}><div className="journey-team-list">{state.team.map((member) => <article className="journey-team-member" key={member.id}><CompanionArt id={member.id} /><div><h3>{member.name} <small>Lv. {member.level}</small></h3><p>{COMPANIONS.find((entry) => entry.id === member.id)?.role} · {member.affinity}</p><Meter value={member.hp} max={member.maxHp} label="HP" /><p className="journey-muted">{member.xp} XP · {member.energy}/{member.maxEnergy} energy</p><button className="journey-button" disabled={member.id === state.activeId || member.hp === 0} onClick={() => dispatch({ type: 'SWITCH_COMPANION', companionId: member.id })}>{member.id === state.activeId ? 'Following you' : member.hp === 0 ? 'Needs a rest' : 'Make lead companion'}</button></div></article>)}</div><p className="journey-muted">Mossback can join your starter on this chapter’s route. Adventure stats never increase live-model arena power.</p></GameDialog>}
    {panel === 'journal' && <GameDialog notice={saveNotice} title="Your field journal" icon={<FieldIcon name="journal"/>} onClose={() => setPanel(null)} className="journey-journal-dialog"><nav className="journey-journal-tabs" aria-label="Journal chapters"><button aria-pressed={journalView === 'story'} onClick={() => setJournalView('story')}>Story</button><button aria-pressed={journalView === 'almanac'} onClick={() => setJournalView('almanac')}>Valley Almanac</button><button aria-pressed={journalView === 'neighbors'} onClick={() => setJournalView('neighbors')}>Neighbors</button></nav>{journalView === 'almanac' ? <ValleyAlmanac state={state} onTrack={trackFromJournal} /> : journalView === 'neighbors' ? <PersonalQuests state={state} onTrack={trackFromJournal} townTasks={townTasks} recordedSites={recordedSites} /> : <StoryJournal state={state} onTrack={trackFromJournal} />}</GameDialog>}
    {panel === 'pack' && <GameDialog notice={saveNotice} title="The field pack" icon={<FieldIcon name="pack"/>} onClose={() => setPanel(null)}><PackContents state={state} dispatch={dispatch} />{ITEMS.some(item => !item.heal && !item.energy && state.inventory[item.id]) && <p className="journey-muted">Keepsakes: {ITEMS.filter(item => !item.heal && !item.energy && state.inventory[item.id]).map(item => item.name).join(' · ')}</p>}</GameDialog>}
    {panel === 'map' && <GameDialog notice={saveNotice} title="Your field map" icon={<FieldIcon name="map"/>} onClose={() => setPanel(null)}><FieldMap state={state} target={target} onTrack={destination => { if (destination.questId) { setTrackedDestination(null); dispatch({ type: 'TRACK_QUEST', id: destination.questId, stageFlag: destination.stageFlag }); } else { dispatch({ type: 'CLEAR_TRACKED_QUEST' }); setTrackedDestination({ ...destination, runId: state.runId }); } }} onClear={clearRoute} /></GameDialog>}
    {panel === 'locker' && <GameDialog notice={saveNotice} title="The companion Locker" icon={<FieldIcon name="locker"/>} onClose={() => setPanel(null)} className="journey-locker-dialog"><Locker profile={profile} onChange={changeProfile} onClose={() => setPanel(null)} /><button className="journey-button" onClick={() => setPanel('preview')}>Preview arena entrance</button></GameDialog>}
    {panel === 'preview' && <GameDialog notice={saveNotice} title="Your arena entrance" onClose={() => setPanel('locker')} className="journey-preview-dialog"><IdentityPreview profile={profile} onBack={() => setPanel('locker')} /></GameDialog>}
    {panel === 'save-data' && <GameDialog notice={saveNotice} title="Save Data" icon={<FieldIcon name="save"/>} onClose={() => setPanel('menu')}><SaveDataPanel adventure={state} profile={profile} /></GameDialog>}
    {panel === 'menu' && <GameDialog notice={saveNotice} title="Field menu" icon={<FieldIcon name="menu"/>} onKeyDown={navigateFieldMenu} onClose={() => setPanel(null)} className="journey-system-dialog">
      <div className="field-menu-grid">
        {[
          ['map', 'Field map', () => setPanel('map')],
          ['team', 'Team', () => setPanel('team')],
          ['journal', 'Journal', () => setPanel('journal')],
          ['locker', 'Locker', () => setPanel('locker')],
          ['pack', 'Open pack', () => setPanel('pack')],
          ['save', 'Save Data', () => setPanel('save-data')],
        ].map(([icon, label, select]) => <button key={icon} onClick={select}><FieldIcon name={icon}/>{label}</button>)}
      </div>
      <div className="field-menu-settings">
        <button className="field-sound" aria-pressed={!muted} onClick={() => setMuted(sfx.toggleMute())}>
          Sound effects <strong>{muted ? 'Off' : 'On'}</strong>
        </button>
        <div role="group" aria-label="World view">
          <button aria-label="Zoom out to see more of the world" disabled={zoom === 1} onClick={() => setZoom(zoom - 1)}>−</button>
          <span>Zoom {zoom}</span>
          <button aria-label="Zoom in for more detail" disabled={zoom === 3} onClick={() => setZoom(zoom + 1)}>+</button>
        </div>
      </div>
      <div className="field-menu-links">
        <button onClick={() => { setJournalView('almanac'); setPanel('journal'); }}><FieldIcon name="journal"/>Valley Almanac</button>
        <button onClick={() => startMode('START_PRACTICE')}><FieldIcon name="team"/>Practice battle</button>
        <button onClick={() => startMode('START_CIRCUIT')}><FieldIcon name="duel"/>Rival Circuit</button>
        <button onClick={() => {
          clearInputs();
          if (state.mode === 'journey' && !saveAdventure(state)) { setSaveError('Could not save before entering trainer duels. Please retry.'); return; }
          dispatchGame({ type: 'ENTER_PVP', adventure: state });
        }}><FieldIcon name="duel"/>Trainer duels</button>
        <button onClick={() => { setPanel(null); setShowArenaConsent(true); }}><FieldIcon name="resume"/>Visit Live Arena</button>
        <button onClick={exit}><FieldIcon name="title"/>{state.mode === 'journey' ? 'Save & return to title' : 'Return to title'}</button>
      </div>
      <details className="field-help"><summary>Controls &amp; progress</summary>
        <p>Walk with the arrows or WASD. Hold Shift to run. Press E to interact or Space to cross an obstacle.</p>
        <p>Drag to turn the camera. Double-tap to reset the angle. Use the wheel or the zoom buttons to change the view.</p>
        <p>M for Map, T for Team, J for Journal, L for Locker, I for Pack and Esc for Menu.</p>
        {state.circuit.bestWins > 0 && <p>Rival Circuit record · {state.circuit.bestWins}/3 rivals cleared.</p>}
        {savedAt && <p>{savedAt}</p>}
      </details>
    </GameDialog>}

    {showArenaConsent && <GameDialog notice={saveNotice} title="Beyond the practice ring" onClose={() => { setShowArenaConsent(false); dispatch({ type: 'CLEAR_TRANSITION' }); }}><p>The Live Arena runs actual AI models using your provider credentials. Creature levels and cosmetics do not improve a model&apos;s score.</p><p>No model call happens on entry. You will choose models, connect credentials, review the call budget and explicitly start the match inside.</p><p className="journey-muted">This is a one-browser model show, not online human matchmaking. Local badges remain unverified.</p><div className="journey-inline-actions"><button className="journey-button is-primary" onClick={() => { const next = adventureReducer(state, { type: 'CLEAR_TRANSITION' }); if (state.mode === 'journey' && !saveAdventure(next)) { setSaveError('Could not save before entering the arena. Please retry.'); return; } dispatchGame({ type: 'ENTER_ARENA', adventure: next, identity: profileSnapshot(profile) }); }}>Enter model arena</button><button className="journey-button" onClick={() => { setShowArenaConsent(false); dispatch({ type: 'CLEAR_TRANSITION' }); }}>Stay on the frontier</button></div></GameDialog>}
  </main>;
}
