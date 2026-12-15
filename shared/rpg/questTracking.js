import { QUESTS, WORLD_PROJECTS } from './adventureContent.js';
import { VALLEY_PROJECTS } from './valleyContent.js';
import { storyProgress, sideStoryProgress } from './story.js';

const locations = [['frontier', 'guide'], ['grove', 'shard'], ['grove', 'static'], ['archive', 'archive-note'], ['archive', 'relay'], ['archive', 'guardian'], ['frontier', 'guide']];
export const OPENING_STEPS = QUESTS.map((quest, index) => ({ flag: quest.flag, objective: quest.objective, regionId: locations[index][0], objectId: locations[index][1] }));

export function resolveTrackedQuest(state, pin) {
  if (state.mode !== 'journey' || !pin || typeof pin.id !== 'string') return null;
  const simple = [
    { id: 'lantern-signal', name: 'The Lantern Signal', flag: 'questComplete', steps: OPENING_STEPS },
    ...VALLEY_PROJECTS.map(q => ({ ...q, id: `almanac:${q.id}` })),
    ...WORLD_PROJECTS.map(q => ({ ...q, id: `project:${q.id}`, steps: q.stages })),
  ];
  const quest = [...simple, ...storyProgress(state), ...sideStoryProgress(state)].find(q => q.id === pin.id);
  if (!quest) return null;
  const complete = Boolean(state.flags[quest.flag]);
  const available = quest.available !== false && !quest.locked;
  const leads = complete || !available ? [] : quest.leads || [quest.steps.find(step => !state.flags[step.flag])].filter(Boolean);
  return { ...quest, complete, available, leads, next: leads.find(lead => lead.flag === pin.stageFlag) || leads[0] || null };
}

// undefined distinguishes invalid input from a completed or absent pin.
export function normalizeTrackedQuest(state, pin) {
  if (pin === null) return null;
  if (!pin || typeof pin !== 'object' || Array.isArray(pin) || Object.keys(pin).some(key => !['id', 'stageFlag'].includes(key)) || typeof pin.id !== 'string' || ('stageFlag' in pin && typeof pin.stageFlag !== 'string')) return undefined;
  const quest = resolveTrackedQuest(state, pin);
  if (!quest || !quest.available || ('stageFlag' in pin && !quest.steps.some(step => step.flag === pin.stageFlag))) return undefined;
  if (quest.complete) return null;
  return pin.stageFlag ? { id: pin.id, stageFlag: pin.stageFlag } : { id: pin.id };
}
