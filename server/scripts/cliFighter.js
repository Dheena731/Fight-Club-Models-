import { FIGHTERS } from '../../shared/fighters.js';

// Only the terminal scripts may use the operator's keys for fighters.
export function cliFighter(id) {
  const fighter = FIGHTERS[id];
  if (!fighter) throw new Error(`Unknown fighter: ${id}`);
  const key = { anthropic: 'ANTHROPIC_API_KEY', google: 'GEMINI_API_KEY', openai: 'OPENAI_API_KEY' }[fighter.provider];
  return { id, apiKey: process.env[key] };
}
