// =============================================================================
// YOUTUBE PLAYABLES SDK (ytgame v1) ADAPTER
// Safe no-op outside YouTube Playables environment.
// =============================================================================

function getSdk() {
  if (typeof window !== 'undefined' && window.ytgame) return window.ytgame;
  return null;
}

class YouTubePlayablesAdapter {
  constructor() {
    this.firstFrameSent = false;
    this.gameReadySent = false;
    this.dataLoaded = false;
    this.loadPromise = null;
    this.lastSubmittedScore = -1;
    this.pendingSave = null;
    this.saveTimer = null;
  }

  isAvailable() {
    const sdk = getSdk();
    return Boolean(sdk && sdk.game && sdk.system);
  }

  isInPlayablesEnv() {
    const sdk = getSdk();
    return Boolean(sdk && (sdk.IN_PLAYABLES_ENV === true || (sdk.game && typeof sdk.game.firstFrameReady === 'function')));
  }

  firstFrameReady() {
    if (this.firstFrameSent) return;
    this.firstFrameSent = true;
    try {
      const sdk = getSdk();
      if (sdk && sdk.game && typeof sdk.game.firstFrameReady === 'function') {
        sdk.game.firstFrameReady();
      }
    } catch (_) {}
  }

  gameReady() {
    if (this.gameReadySent) return;
    this.gameReadySent = true;
    try {
      const sdk = getSdk();
      if (sdk && sdk.game && typeof sdk.game.gameReady === 'function') {
        sdk.game.gameReady();
      }
    } catch (_) {}
  }

  isAudioEnabled() {
    try {
      const sdk = getSdk();
      if (sdk && sdk.system && typeof sdk.system.isAudioEnabled === 'function') {
        return Boolean(sdk.system.isAudioEnabled());
      }
    } catch (_) {}
    return true;
  }

  bindSystemEvents({ onPause, onResume, onAudioEnabledChange }) {
    const sdk = getSdk();
    if (sdk && sdk.system) {
      try {
        if (typeof sdk.system.onPause === 'function') {
          sdk.system.onPause(() => {
            if (typeof onPause === 'function') onPause('system');
          });
        }
        if (typeof sdk.system.onResume === 'function') {
          sdk.system.onResume(() => {
            if (typeof onResume === 'function') onResume('system');
          });
        }
        if (typeof sdk.system.onAudioEnabledChange === 'function') {
          sdk.system.onAudioEnabledChange((enabled) => {
            if (typeof onAudioEnabledChange === 'function') onAudioEnabledChange(Boolean(enabled));
          });
        }
      } catch (_) {}
    }

    // Standard browser visibility fallback for pausing audio/simulation when tab hides
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (typeof onPause === 'function') onPause('visibility');
      } else {
        if (typeof onResume === 'function') onResume('visibility');
      }
    });
  }

  async loadData() {
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = (async () => {
      const sdk = getSdk();
      if (!sdk || !sdk.game || typeof sdk.game.loadData !== 'function') {
        this.dataLoaded = true;
        return null;
      }
      try {
        // Race with a short timeout so slow networks never stall boot forever
        const raw = await Promise.race([
          sdk.game.loadData(),
          new Promise((resolve) => setTimeout(() => resolve(''), 3500))
        ]);
        this.dataLoaded = true;
        if (typeof raw === 'string' && raw.trim().length > 0) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
        return null;
      } catch (_) {
        this.dataLoaded = true;
        return null;
      }
    })();
    return this.loadPromise;
  }

  scheduleSave(payload) {
    this.pendingSave = payload;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      const data = this.pendingSave;
      this.pendingSave = null;
      if (data) this.saveData(data);
    }, 300);
  }

  async saveData(payload) {
    if (!this.dataLoaded) return false;
    const sdk = getSdk();
    if (!sdk || !sdk.game || typeof sdk.game.saveData !== 'function') return false;
    try {
      const serialized = JSON.stringify(payload);
      if (typeof serialized !== 'string' || serialized.length > 2_800_000) return false;
      if (typeof serialized.isWellFormed === 'function' && !serialized.isWellFormed()) return false;
      await sdk.game.saveData(serialized);
      return true;
    } catch (_) {
      return false;
    }
  }

  sendScore(score) {
    const val = Math.max(0, Math.floor(Number(score) || 0));
    if (val <= 0 || val === this.lastSubmittedScore) return;
    this.lastSubmittedScore = val;
    try {
      const sdk = getSdk();
      if (sdk && sdk.engagement && typeof sdk.engagement.sendScore === 'function') {
        sdk.engagement.sendScore({ value: val });
      }
    } catch (_) {}
  }

  getLanguage() {
    try {
      const sdk = getSdk();
      if (sdk && sdk.system && typeof sdk.system.getLanguage === 'function') {
        return sdk.system.getLanguage();
      }
    } catch (_) {}
    return (typeof navigator !== 'undefined' && navigator.language) || 'en';
  }
}

export const YT = new YouTubePlayablesAdapter();
