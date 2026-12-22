// =============================================================================
// CHARACTER REGISTRY
// To add a new playable character later:
//   1. Duplicate ace.js into js/characters/my_hero.js (change id, name, stats, palette)
//   2. Import it below and add it to CHARACTERS array!
// =============================================================================
import ace from './ace.js';
import blaze from './blaze.js';
import aegis from './aegis.js';
import phantom from './phantom.js';

export const CHARACTERS = [ace, blaze, aegis, phantom];

export function registerCharacter(charDef) {
  if (!charDef || !charDef.id) return;
  CHARACTERS.push(charDef);
}

export function getCharacterById(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}
