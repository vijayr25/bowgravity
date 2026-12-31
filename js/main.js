// =============================================================================
// APPLICATION BOOTSTRAP (YouTube Playables, Web, Mobile & Android PWA Ready)
// =============================================================================
import {
  CONFIG, DEFAULT_CONFIG, SETTINGS, DIFFICULTIES, GAME_STATE,
  loadSettings, loadClearedLevels, applySaveData
} from './config.js';
import { SFX } from './audio.js';
import { YT } from './platform/ytgameAdapter.js';
import { getMapById } from './maps/index.js';
import { getCharacterById } from './characters/index.js';
import { DuelGameManager } from './engine/DuelGameManager.js';
import { initSettingsModal } from './ui/SettingsModal.js';

function hydrateConfig() {
  GAME_STATE.currentMap = getMapById(SETTINGS.selectedMapId);
  GAME_STATE.obstacles = GAME_STATE.currentMap.obstacles;
  GAME_STATE.currentLevel = SETTINGS.selectedLevel || 1;
  GAME_STATE.currentDiff = DIFFICULTIES[SETTINGS.difficultyId] || DIFFICULTIES.normal;
  CONFIG.gravity = Math.round(DEFAULT_CONFIG.gravity * GAME_STATE.currentMap.gravityScale);
}

// 1. Load local fallback state immediately so the first frame looks right
loadSettings();
loadClearedLevels();
hydrateConfig();

// 2. Respect YouTube Playables initial global audio state immediately
SFX.setSystemAudioEnabled(YT.isAudioEnabled());

const dom = {
  canvasWrap: document.getElementById('canvasWrap'),
  scoreP1: document.getElementById('scoreP1'),
  scoreAI: document.getElementById('scoreAI'),
  hudScoreVal: document.getElementById('hudScoreVal'),
  hudBestVal: document.getElementById('hudBestVal'),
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
  btnPause: document.getElementById('btnPause'),
  btnRestartTop: document.getElementById('btnRestartTop'),
  btnRestartOverlay: document.getElementById('btnRestartOverlay'),
  btnNextLevelOverlay: document.getElementById('btnNextLevelOverlay'),
  btnOpenMapsOverlay: document.getElementById('btnOpenMapsOverlay'),
  btnCloseModal: document.getElementById('btnCloseModal'),
  titleOverlay: document.getElementById('titleOverlay'),
  titleBestScore: document.getElementById('titleBestScore'),
  titleClearedCount: document.getElementById('titleClearedCount'),
  titleCurrentTag: document.getElementById('titleCurrentTag'),
  btnPlayStart: document.getElementById('btnPlayStart'),
  btnTitleMaps: document.getElementById('btnTitleMaps'),
  btnTitleChars: document.getElementById('btnTitleChars'),
  btnTitleSettings: document.getElementById('btnTitleSettings'),
  pauseOverlay: document.getElementById('pauseOverlay'),
  pauseStats: document.getElementById('pauseStats'),
  btnResumePause: document.getElementById('btnResumePause'),
  btnRestartPause: document.getElementById('btnRestartPause'),
  btnSettingsPause: document.getElementById('btnSettingsPause'),
  btnTitlePause: document.getElementById('btnTitlePause'),
  endOverlay: document.getElementById('endOverlay'),
  endBadge: document.getElementById('endBadge'),
  endTitle: document.getElementById('endTitle'),
  endStats: document.getElementById('endStats'),
  modalOverlay: document.getElementById('modalOverlay'),
  modalBody: document.getElementById('modalBody')
};

const game = new DuelGameManager(document.getElementById('gameCanvas'), dom, {
  startOnTitle: true,
  onFirstFrame: () => {
    YT.firstFrameReady();
  },
  onPauseChange: (_paused, reasons) => {
    const showUserPause = reasons.has('user') && !reasons.has('title') && !reasons.has('modal');
    if (dom.pauseOverlay) {
      dom.pauseOverlay.classList.toggle('hidden', !showUserPause);
      if (showUserPause && dom.pauseStats) {
        dom.pauseStats.textContent = `${GAME_STATE.currentMap.name} · L${GAME_STATE.currentLevel} · Score: ${GAME_STATE.totalScore} · Best: ${GAME_STATE.bestScore}`;
      }
    }
    if (dom.btnPause) {
      dom.btnPause.textContent = reasons.has('user') ? 'Resume' : 'Pause';
    }
  }
});

const modalApi = initSettingsModal(game, dom);

// 3. Bind YouTube Playables system pause/resume/audio callbacks + tab visibility fallback
YT.bindSystemEvents({
  onPause: (reason) => {
    game.setPaused(true, reason);
  },
  onResume: (reason) => {
    game.setPaused(false, reason);
  },
  onAudioEnabledChange: (enabled) => {
    SFX.setSystemAudioEnabled(enabled);
  }
});

// 4. Await YouTube cloud save BEFORE enabling saveData or calling gameReady()
(async () => {
  const cloudData = await YT.loadData();
  if (cloudData) {
    applySaveData(cloudData);
    hydrateConfig();
    game.player.applyCharacterDef(getCharacterById(SETTINGS.selectedCharacterId));
    game.playerBow.cooldownDuration = getCharacterById(SETTINGS.selectedCharacterId).stats.cooldown;
    game.restartDuel(false);
    SFX.setVolume(SETTINGS.volume);
    modalApi.updateBadges();
  }
  YT.gameReady();
})();

// Register offline Service Worker for Android / Mobile PWA install
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
