// =============================================================================
// MAP REGISTRY (Add new map files inside js/maps/ and register them here!)
// =============================================================================
import stadium from './stadium.js';
import desert from './desert.js';
import zombie from './zombie.js';
import space from './space.js';
import { GROUND_Y, WALL_LEFT, WALL_RIGHT, GAME_STATE } from '../config.js';

export const MAPS = [stadium, desert, zombie, space];

export function registerMap(mapDef) {
  if (!mapDef || !mapDef.id) return;
  MAPS.push(mapDef);
  if (!GAME_STATE.clearedLevels[mapDef.id]) {
    GAME_STATE.clearedLevels[mapDef.id] = new Set();
  }
}

export function getMapById(id) {
  return MAPS.find((m) => m.id === id) || MAPS[0];
}

export function getRandomMapId(excludeId) {
  const others = MAPS.filter((m) => m.id !== excludeId);
  const pool = others.length ? others : MAPS;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function getTeamMoveBounds(team, extraPad = 42) {
  let leftMax = 562;
  let rightMin = 718;
  for (const ob of GAME_STATE.obstacles) {
    if (ob.y + ob.h > GROUND_Y - 120) {
      leftMax = Math.min(leftMax, ob.x - extraPad);
      rightMin = Math.max(rightMin, ob.x + ob.w + extraPad);
    }
  }
  return team === 0
    ? { minX: WALL_LEFT + 44, maxX: Math.max(WALL_LEFT + 80, leftMax) }
    : { minX: Math.min(WALL_RIGHT - 80, rightMin), maxX: WALL_RIGHT - 44 };
}
