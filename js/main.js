// =============================================================================
// APPLICATION BOOTSTRAP (Web, Mobile & Android PWA Ready)
// =============================================================================
import {
  CONFIG, DEFAULT_CONFIG, SETTINGS, DIFFICULTIES, GAME_STATE,
  loadSettings, loadClearedLevels
} from './config.js';
import { getMapById } from './maps/index.js';
import { DuelGameManager } from './engine/DuelGameManager.js';
import { initSettingsModal } from './ui/SettingsModal.js';

loadSettings();
loadClearedLevels();

// Hydrate initial map, level, difficulty, and gravity
GAME_STATE.currentMap = getMapById(SETTINGS.selectedMapId);
GAME_STATE.obstacles = GAME_STATE.currentMap.obstacles;
GAME_STATE.currentLevel = SETTINGS.selectedLevel || 1;
GAME_STATE.currentDiff = DIFFICULTIES[SETTINGS.difficultyId] || DIFFICULTIES.normal;
CONFIG.gravity = Math.round(DEFAULT_CONFIG.gravity * GAME_STATE.currentMap.gravityScale);

const dom = {
  canvasWrap: document.getElementById('canvasWrap'),
  scoreP1: document.getElementById('scoreP1'),
  scoreAI: document.getElementById('scoreAI'),
  stateP1: document.getElementById('stateP1'),
  hudLevelPill: document.getElementById('hudLevelPill'),
  hudEnemyCount: document.getElementById('hudEnemyCount'),
  hudMapTag: document.getElementById('hudMapTag'),
  hudDiffTag: document.getElementById('hudDiffTag'),
  bossBarWrap: document.getElementById('bossBarWrap'),
  bossHpText: document.getElementById('bossHpText'),
  bossHpFill: document.getElementById('bossHpFill'),
  dragHint: document.getElementById('dragHint'),
  joyBase: document.getElementById('joyBase'),
  joyKnob: document.getElementById('joyKnob'),
  mapDot: document.getElementById('mapDot'),
  mapBtnLabel: document.getElementById('mapBtnLabel'),
  btnMaps: document.getElementById('btnMaps'),
  btnChars: document.getElementById('btnChars'),
  btnSettings: document.getElementById('btnSettings'),
  btnAudio: document.getElementById('btnAudio'),
  btnRestartTop: document.getElementById('btnRestartTop'),
  btnRestartOverlay: document.getElementById('btnRestartOverlay'),
  btnNextLevelOverlay: document.getElementById('btnNextLevelOverlay'),
  btnOpenMapsOverlay: document.getElementById('btnOpenMapsOverlay'),
  btnCloseModal: document.getElementById('btnCloseModal'),
  endOverlay: document.getElementById('endOverlay'),
  endBadge: document.getElementById('endBadge'),
  endTitle: document.getElementById('endTitle'),
  endStats: document.getElementById('endStats'),
  modalOverlay: document.getElementById('modalOverlay'),
  modalBody: document.getElementById('modalBody')
};

const game = new DuelGameManager(document.getElementById('gameCanvas'), dom);
initSettingsModal(game, dom);

// Register offline Service Worker for Android / Mobile PWA install
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
