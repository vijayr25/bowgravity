// =============================================================================
// 5-LEVEL WAVE TEMPLATES & ENEMY FACTORY (Used across all 4+ maps)
// =============================================================================
import { LAYER, ARROW_TYPES, GAME_STATE } from './config.js';
import { CharacterRigController } from './engine/CharacterRigController.js';
import { BowController } from './engine/BowController.js';
import { DuelAIController, ZombieAIController } from './engine/AIControllers.js';

export const LEVEL_TEMPLATES = [
  { level: 1, name: '1v1 Archer',   short: 'L1', badge: '1 Archer',  desc: 'Classic duel vs 1 archer' },
  { level: 2, name: 'Twin Archers', short: 'L2', badge: '2 Archers', desc: '2 archers, staggered arcs' },
  { level: 3, name: 'Zombie Horde', short: 'L3', badge: '4 Zombies', desc: '4 unarmed zombies rush you' },
  { level: 4, name: 'Ambush Squad', short: 'L4', badge: '2A + 2Z',   desc: '2 archers + 2 zombies' },
  { level: 5, name: 'Giant Boss',   short: 'L5', badge: 'GIANT',     desc: 'Big armored giant boss' }
];

export function spawnLevelEnemies(player) {
  const enemies = [];
  const diff = GAME_STATE.currentDiff;
  const lvl = GAME_STATE.currentLevel;

  const makeArcher = (id, name, spawnX, baseHp, delay) => {
    const c = new CharacterRigController({
      id, name, layer: LAYER.ENEMY, team: 1, facing: -1, spawnX,
      maxHealth: Math.round(baseHp * diff.hpMult),
      hasBow: true,
      damageMult: diff.dmgMult,
      headStyle: 'crest',
      palette: {
        helmet: '#be123c', helmetLight: '#fb7185', visor: '#0f172a',
        vest: '#881337', vestTrim: '#fda4af', limb: '#1e293b',
        accent: '#fbbf24', bow: '#fb7185', scarf: '#f59e0b'
      }
    });
    const bow = new BowController(c, ARROW_TYPES.StandardArrow);
    const ai = new DuelAIController(c, bow, player, delay);
    return { char: c, bow, ai };
  };

  const makeZombie = (id, name, spawnX, baseHp, baseSpeed) => {
    const c = new CharacterRigController({
      id, name, layer: LAYER.ENEMY, team: 1, facing: -1, spawnX,
      maxHealth: Math.round(baseHp * diff.hpMult),
      hasBow: false,
      isZombie: true,
      allowObstacleCross: true,
      walkSpeed: baseSpeed * diff.zSpeedMult,
      damageMult: diff.dmgMult,
      palette: {
        helmet: '#4d7c0f', helmetLight: '#84cc16', visor: '#1a2e05',
        vest: '#3f3f46', vestTrim: '#a3e635', limb: '#365314',
        accent: '#4ade80', bow: '#4ade80', scarf: '#166534'
      }
    });
    const ai = new ZombieAIController(c, player);
    return { char: c, bow: null, ai };
  };

  const makeGiant = () => {
    const c = new CharacterRigController({
      id: 'giant', name: 'TITAN GIANT', layer: LAYER.ENEMY, team: 1, facing: -1, spawnX: 1030,
      scale: 1.66,
      maxHealth: Math.round(280 * diff.hpMult),
      hasBow: true,
      isGiant: true,
      knockbackResist: 0.36,
      damageMult: diff.dmgMult,
      palette: {
        helmet: '#450a0a', helmetLight: '#ef4444', visor: '#0f172a',
        vest: '#7f1d1d', vestTrim: '#f59e0b', limb: '#1c1917',
        accent: '#fbbf24', bow: '#f59e0b', scarf: '#dc2626'
      }
    });
    const bow = new BowController(c, ARROW_TYPES.GiantArrow);
    bow.cooldownDuration = 0.65;
    const ai = new DuelAIController(c, bow, player, 1.15);
    return { char: c, bow, ai };
  };

  if (lvl === 1) {
    enemies.push(makeArcher('a1', 'VIPER', 1050, 100, 1.0));
  } else if (lvl === 2) {
    enemies.push(makeArcher('a1', 'VIPER-1', 960, 78, 0.85));
    enemies.push(makeArcher('a2', 'VIPER-2', 1110, 78, 1.75));
  } else if (lvl === 3) {
    enemies.push(makeZombie('z1', 'ZOMBIE', 875, 52, 68));
    enemies.push(makeZombie('z2', 'ZOMBIE', 960, 52, 78));
    enemies.push(makeZombie('z3', 'ZOMBIE', 1045, 52, 62));
    enemies.push(makeZombie('z4', 'ZOMBIE', 1135, 52, 86));
  } else if (lvl === 4) {
    enemies.push(makeZombie('z1', 'ZOMBIE', 885, 50, 70));
    enemies.push(makeZombie('z2', 'ZOMBIE', 965, 50, 82));
    enemies.push(makeArcher('a1', 'VIPER-1', 1055, 68, 1.1));
    enemies.push(makeArcher('a2', 'VIPER-2', 1145, 68, 2.0));
  } else {
    enemies.push(makeGiant());
  }
  return enemies;
}
