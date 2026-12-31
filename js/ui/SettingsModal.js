// =============================================================================
// PROFESSIONAL TABBED MOBILE / ANDROID / WEB GAME SETTINGS MODAL
// Tabs: Maps & Levels | Characters | Settings | Physics
// =============================================================================
import {
  WORLD_W, WORLD_H, GROUND_Y, CONFIG, DEFAULT_CONFIG, SETTINGS, DIFFICULTIES,
  GAME_STATE, clamp, saveSettings, saveClearedLevels, getTotalClearedCount
} from '../config.js';
import { SFX } from '../audio.js';
import { MAPS, getMapById, getRandomMapId } from '../maps/index.js';
import { renderArenaMap } from '../maps/renderer.js';
import { CHARACTERS, getCharacterById } from '../characters/index.js';
import { LEVEL_TEMPLATES } from '../levels.js';
import { drawCharacterPortrait } from '../engine/GameRenderer.js';

export function initSettingsModal(game, dom) {
  let activeTab = 'maps';

  const selectMap = (mapId, level = GAME_STATE.currentLevel, restart = true) => {
    const next = getMapById(mapId);
    SFX.unlock(); SFX.playUISelect();
    GAME_STATE.currentMap = next;
    GAME_STATE.currentLevel = clamp(level, 1, 5);
    GAME_STATE.obstacles = next.obstacles;
    SETTINGS.selectedMapId = next.id;
    SETTINGS.selectedLevel = GAME_STATE.currentLevel;
    saveSettings();

    const mapGravity = Math.round(DEFAULT_CONFIG.gravity * next.gravityScale);
    CONFIG.gravity = mapGravity;
    const slGrav = document.getElementById('slGravity');
    const valGrav = document.getElementById('valGravity');
    if (slGrav && valGrav) { slGrav.value = String(mapGravity); valGrav.textContent = String(mapGravity); }

    updateBadges();
    if (restart) game.restartDuel();
  };

  const selectCharacter = (charId) => {
    const def = getCharacterById(charId);
    SFX.unlock(); SFX.playUISelect();
    SETTINGS.selectedCharacterId = def.id;
    saveSettings();
    game.applyPlayerCharacter(def);
    updateBadges();
    renderTabBody();
  };

  const updateBadges = () => {
    const map = GAME_STATE.currentMap;
    const ch = getCharacterById(SETTINGS.selectedCharacterId);
    dom.mapDot.style.backgroundColor = map.dotColor;
    dom.mapBtnLabel.textContent = `${map.name.split(' ')[0]} · L${GAME_STATE.currentLevel}`;
    dom.hudMapTag.textContent = `${map.name.toUpperCase()} · ${ch.name}`;
    dom.hudDiffTag.textContent = GAME_STATE.currentDiff.label.toUpperCase();
    dom.hudDiffTag.style.color = GAME_STATE.currentDiff.id === 'easy' ? '#4ade80'
      : GAME_STATE.currentDiff.id === 'hard' ? '#fb7185' : '#fbbf24';
    dom.btnAudio.textContent = SETTINGS.soundEnabled ? 'Sound: On' : 'Sound: Off';
    if (dom.titleBestScore) dom.titleBestScore.textContent = String(GAME_STATE.bestScore);
    if (dom.titleClearedCount) dom.titleClearedCount.textContent = `${getTotalClearedCount()}/20`;
    if (dom.titleCurrentTag) dom.titleCurrentTag.textContent = `${map.name} · L${GAME_STATE.currentLevel}`;
    if (dom.hudScoreVal) dom.hudScoreVal.textContent = String(GAME_STATE.totalScore);
    if (dom.hudBestVal) dom.hudBestVal.textContent = String(GAME_STATE.bestScore);
  };

  const setActiveTab = (tab) => {
    activeTab = tab;
    dom.modalOverlay.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    renderTabBody();
  };

  const renderTabBody = () => {
    const body = dom.modalBody;
    body.innerHTML = '';

    if (activeTab === 'maps') {
      // Quick Random & Map Grid
      const topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;';
      topRow.innerHTML = `
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
          <input id="chkAutoRandTab" type="checkbox" ${SETTINGS.autoRandomMap ? 'checked' : ''} />
          <span>Auto-Random Map on Next Level</span>
        </label>
        <button id="btnRandNowTab" type="button" class="btn btn-primary">Random Map</button>
      `;
      body.appendChild(topRow);
      topRow.querySelector('#chkAutoRandTab').addEventListener('change', (e) => {
        SETTINGS.autoRandomMap = e.target.checked; saveSettings(); SFX.playUISelect();
      });
      topRow.querySelector('#btnRandNowTab').addEventListener('click', () => {
        selectMap(getRandomMapId(GAME_STATE.currentMap.id), GAME_STATE.currentLevel, true);
        if (dom.titleOverlay) dom.titleOverlay.classList.add('hidden');
        game.setPaused(false, 'title');
        closeModal();
      });

      const grid = document.createElement('div');
      grid.className = 'grid-2';
      for (const map of MAPS) {
        const active = map.id === GAME_STATE.currentMap.id;
        const cleared = GAME_STATE.clearedLevels[map.id] || new Set();
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `map-card ${active ? 'active' : ''}`;

        const thumb = document.createElement('canvas');
        thumb.width = 320; thumb.height = 180;
        thumb.style.cssText = 'width:100%;aspect-ratio:16/9;display:block;';
        const tctx = thumb.getContext('2d');
        tctx.save(); tctx.scale(320 / WORLD_W, 180 / WORLD_H);
        renderArenaMap(tctx, map, true, 2.4);
        tctx.fillStyle = '#0ea5e9'; tctx.beginPath(); tctx.arc(230, GROUND_Y - 82, 16, 0, Math.PI * 2); tctx.fill(); tctx.fillRect(218, GROUND_Y - 64, 24, 58);
        tctx.fillStyle = '#f43f5e'; tctx.beginPath(); tctx.arc(WORLD_W - 230, GROUND_Y - 82, 16, 0, Math.PI * 2); tctx.fill(); tctx.fillRect(WORLD_W - 242, GROUND_Y - 64, 24, 58);
        tctx.restore();

        let dots = '';
        for (let lv = 1; lv <= 5; lv++) {
          dots += `<span class="dot" style="width:7px;height:7px;background:${cleared.has(lv) ? '#fbbf24' : '#334155'}"></span>`;
        }
        const meta = document.createElement('div');
        meta.style.cssText = 'padding:8px 10px;display:flex;flex-direction:column;gap:4px;';
        meta.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:13px;">
              <span class="dot" style="background:${map.dotColor}"></span>${map.name}
            </span>
            <span class="pill" style="font-size:10px;">${active ? 'ACTIVE' : map.tag}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span style="font-size:11px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${map.desc}</span>
            <span style="display:flex;gap:3px;flex-shrink:0;">${dots}</span>
          </div>
        `;
        card.appendChild(thumb); card.appendChild(meta);
        card.addEventListener('click', () => { selectMap(map.id, GAME_STATE.currentLevel, false); renderTabBody(); });
        grid.appendChild(card);
      }
      body.appendChild(grid);

      const lvlTitle = document.createElement('div');
      lvlTitle.style.cssText = 'display:flex;justify-content:space-between;font-size:12px;font-weight:700;padding-top:6px;border-top:1px solid var(--border);';
      const cleared = GAME_STATE.clearedLevels[GAME_STATE.currentMap.id] || new Set();
      lvlTitle.innerHTML = `<span>Select Level — <span style="color:#38bdf8">${GAME_STATE.currentMap.name}</span></span><span style="color:#94a3b8;font-family:monospace;">${cleared.size}/5 cleared</span>`;
      body.appendChild(lvlTitle);

      const lGrid = document.createElement('div');
      lGrid.className = 'grid-5';
      for (const tpl of LEVEL_TEMPLATES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `level-btn ${tpl.level === GAME_STATE.currentLevel ? 'active' : ''} ${tpl.level === 5 ? 'boss' : ''}`;
        btn.innerHTML = `
          <div style="display:flex;justify-content:space-between;font-weight:900;font-size:12px;">
            <span style="${tpl.level === 5 ? 'color:#fbbf24' : ''}">${tpl.short}${tpl.level === 5 ? ' 👑' : ''}</span>
            <span style="color:#4ade80;">${cleared.has(tpl.level) ? '✓' : ''}</span>
          </div>
          <div style="font-size:11px;font-weight:700;margin-top:2px;">${tpl.badge}</div>
          <div style="font-size:10px;color:#94a3b8;">${tpl.desc}</div>
        `;
        btn.addEventListener('click', () => {
          selectMap(GAME_STATE.currentMap.id, tpl.level, true);
          if (dom.titleOverlay) dom.titleOverlay.classList.add('hidden');
          game.setPaused(false, 'title');
          closeModal();
        });
        lGrid.appendChild(btn);
      }
      body.appendChild(lGrid);
    }

    if (activeTab === 'characters') {
      const grid = document.createElement('div');
      grid.className = 'grid-2';
      for (const ch of CHARACTERS) {
        const active = ch.id === SETTINGS.selectedCharacterId;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `char-card ${active ? 'active' : ''}`;

        const top = document.createElement('div');
        top.className = 'char-top';
        const portrait = document.createElement('canvas');
        portrait.width = 64; portrait.height = 64; portrait.className = 'char-preview';
        drawCharacterPortrait(portrait.getContext('2d'), ch, 64, 64);

        const info = document.createElement('div');
        info.style.cssText = 'flex:1;min-width:0;';
        info.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="font-weight:900;font-size:14px;">${ch.name}</span>
            <span class="pill" style="font-size:10px;${active ? 'background:#0284c7;color:#fff;' : ''}">${active ? 'EQUIPPED' : ch.tag}</span>
          </div>
          <div style="font-size:11px;color:#94a3b8;margin-top:2px;">${ch.title}</div>
        `;
        top.appendChild(portrait); top.appendChild(info);

        const stats = document.createElement('div');
        stats.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
        const hpPct = clamp((ch.stats.maxHealth / 140) * 100, 15, 100);
        const spdPct = clamp((ch.stats.walkSpeed / 210) * 100, 15, 100);
        const dmgPct = clamp((ch.stats.damageMult / 1.35) * 100, 15, 100);
        const armPct = clamp(((1.35 - ch.stats.knockbackResist) / 0.9) * 100, 15, 100);
        stats.innerHTML = `
          <div class="stat-row"><span style="width:42px;">HP</span><div class="stat-bar"><div class="stat-fill" style="width:${hpPct}%;background:#22c55e;"></div></div><span style="width:28px;text-align:right;font-family:monospace;">${ch.stats.maxHealth}</span></div>
          <div class="stat-row"><span style="width:42px;">SPD</span><div class="stat-bar"><div class="stat-fill" style="width:${spdPct}%;background:#38bdf8;"></div></div><span style="width:28px;text-align:right;font-family:monospace;">${Math.round(ch.stats.walkSpeed)}</span></div>
          <div class="stat-row"><span style="width:42px;">DMG</span><div class="stat-bar"><div class="stat-fill" style="width:${dmgPct}%;background:#f59e0b;"></div></div><span style="width:28px;text-align:right;font-family:monospace;">${ch.stats.damageMult.toFixed(2)}×</span></div>
          <div class="stat-row"><span style="width:42px;">ARMOR</span><div class="stat-bar"><div class="stat-fill" style="width:${armPct}%;background:#a855f7;"></div></div><span style="width:28px;text-align:right;font-family:monospace;">${Math.round(armPct)}%</span></div>
        `;
        card.appendChild(top); card.appendChild(stats);
        card.addEventListener('click', () => selectCharacter(ch.id));
        grid.appendChild(card);
      }
      body.appendChild(grid);

      const note = document.createElement('div');
      note.className = 'settings-group';
      note.style.cssText = 'font-size:11px;color:#94a3b8;line-height:1.45;';
      note.innerHTML = `<strong style="color:#f8fafc;">Add Your Own Character Later</strong>Add a new file in <code>js/characters/my_hero.js</code> and register it in <code>js/characters/index.js</code> — it appears here automatically with live portrait &amp; stat bars.`;
      body.appendChild(note);
    }

    if (activeTab === 'settings') {
      const grpGame = document.createElement('div');
      grpGame.className = 'settings-group';
      grpGame.innerHTML = `
        <div class="setting-row">
          <div><strong>Difficulty</strong><small>Scales AI accuracy, HP, zombie speed &amp; damage</small></div>
          <div class="seg-group" id="diffSeg">
            ${Object.values(DIFFICULTIES).map((d) => `<button type="button" class="seg-btn ${GAME_STATE.currentDiff.id === d.id ? 'active' : ''}" data-diff="${d.id}">${d.label}</button>`).join('')}
          </div>
        </div>
        <div class="setting-row">
          <div><strong>Drag Aim Mode</strong><small>Pull Back (slingshot) or Direct Aim toward target</small></div>
          <div class="seg-group" id="dragSeg">
            <button type="button" class="seg-btn ${SETTINGS.dragMode === 'pull' ? 'active' : ''}" data-mode="pull">Pull Back</button>
            <button type="button" class="seg-btn ${SETTINGS.dragMode === 'direct' ? 'active' : ''}" data-mode="direct">Direct</button>
          </div>
        </div>
        <div class="setting-row">
          <div><strong>Aim Sensitivity</strong><small>Adjust touch &amp; mouse pull responsiveness</small></div>
          <div style="display:flex;align-items:center;gap:8px;">
            <input id="slSens" type="range" min="0.6" max="1.6" step="0.05" value="${SETTINGS.aimSensitivity}" style="width:110px;" />
            <span id="valSens" style="font-family:monospace;width:36px;text-align:right;">${SETTINGS.aimSensitivity.toFixed(2)}×</span>
          </div>
        </div>
        <div class="setting-row">
          <div><strong>Trajectory Preview Arc</strong><small>Show dotted aim line while drawing the bow</small></div>
          <input id="chkArc" type="checkbox" ${SETTINGS.showTrajectory ? 'checked' : ''} style="width:18px;height:18px;cursor:pointer;" />
        </div>
      `;
      body.appendChild(grpGame);

      const grpAudio = document.createElement('div');
      grpAudio.className = 'settings-group';
      grpAudio.innerHTML = `
        <div class="setting-row">
          <div><strong>Master Volume</strong><small>Arrow set, bow stretch, headshot ping &amp; KO SFX</small></div>
          <div style="display:flex;align-items:center;gap:8px;">
            <input id="slVol" type="range" min="0" max="1" step="0.05" value="${SETTINGS.volume}" style="width:110px;" />
            <span id="valVol" style="font-family:monospace;width:36px;text-align:right;">${Math.round(SETTINGS.volume * 100)}%</span>
          </div>
        </div>
        <div class="setting-row">
          <div><strong>Haptics / Vibration</strong><small>Tactile feedback on Android &amp; mobile devices</small></div>
          <input id="chkHaptics" type="checkbox" ${SETTINGS.haptics ? 'checked' : ''} style="width:18px;height:18px;cursor:pointer;" />
        </div>
        <div class="setting-row">
          <div><strong>Display Mode</strong><small>Best played fullscreen in landscape on Android/mobile</small></div>
          <button id="btnFullscreen" type="button" class="btn">Toggle Fullscreen</button>
        </div>
        <div class="setting-row">
          <div><strong>Progress Data</strong><small>Clear saved level completion badges</small></div>
          <button id="btnClearProgress" type="button" class="btn" style="color:#fb7185;">Reset Progress</button>
        </div>
        <!-- EXPORT_ONLY_START -->
        <div class="setting-row">
          <div><strong>YouTube Playables Export</strong><small>Certified ZIP with ytgame SDK, cloud save &amp; score sync</small></div>
          <a id="btnDownloadYouTube" class="btn btn-primary" href="./download/bowgravity-youtube.zip" download="bowgravity-youtube.zip" style="text-decoration:none;">YouTube ZIP</a>
        </div>
        <div class="setting-row">
          <div><strong>CrazyGames Web Export</strong><small>Standalone ZIP with individual HTML/CSS/JS files</small></div>
          <a id="btnDownloadCrazyGames" class="btn" href="./download/bowgravity-crazygames.zip" download="bowgravity-crazygames.zip" style="text-decoration:none;">CrazyGames ZIP</a>
        </div>
        <!-- EXPORT_ONLY_END -->
      `;
      body.appendChild(grpAudio);

      grpGame.querySelectorAll('#diffSeg .seg-btn').forEach((b) => {
        b.addEventListener('click', () => {
          GAME_STATE.currentDiff = DIFFICULTIES[b.dataset.diff];
          SETTINGS.difficultyId = b.dataset.diff;
          saveSettings(); SFX.playUISelect(); updateBadges(); game.restartDuel(); renderTabBody();
        });
      });
      grpGame.querySelectorAll('#dragSeg .seg-btn').forEach((b) => {
        b.addEventListener('click', () => {
          SETTINGS.dragMode = b.dataset.mode; saveSettings(); SFX.playUISelect(); renderTabBody();
        });
      });
      grpGame.querySelector('#slSens').addEventListener('input', (e) => {
        SETTINGS.aimSensitivity = parseFloat(e.target.value);
        grpGame.querySelector('#valSens').textContent = `${SETTINGS.aimSensitivity.toFixed(2)}×`;
        saveSettings();
      });
      grpGame.querySelector('#chkArc').addEventListener('change', (e) => {
        SETTINGS.showTrajectory = e.target.checked; saveSettings();
      });
      grpAudio.querySelector('#slVol').addEventListener('input', (e) => {
        SETTINGS.volume = parseFloat(e.target.value);
        grpAudio.querySelector('#valVol').textContent = `${Math.round(SETTINGS.volume * 100)}%`;
        SFX.setVolume(SETTINGS.volume); saveSettings();
      });
      grpAudio.querySelector('#chkHaptics').addEventListener('change', (e) => {
        SETTINGS.haptics = e.target.checked; saveSettings();
      });
      grpAudio.querySelector('#btnFullscreen').addEventListener('click', async () => {
        try {
          if (!document.fullscreenElement) {
            await document.documentElement.requestFullscreen();
            if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
          } else {
            await document.exitFullscreen();
          }
        } catch (_) {}
      });
      grpAudio.querySelector('#btnClearProgress').addEventListener('click', () => {
        for (const k of Object.keys(GAME_STATE.clearedLevels)) GAME_STATE.clearedLevels[k].clear();
        GAME_STATE.bestScore = 0;
        GAME_STATE.totalScore = 0;
        GAME_STATE.totalHeadshots = 0;
        saveClearedLevels();
        updateBadges();
        SFX.playUISelect();
      });
    }

    if (activeTab === 'physics') {
      const grp = document.createElement('div');
      grp.className = 'settings-group';
      const sliders = [
        { id: 'slGravity', key: 'gravity', label: 'Gravity', min: 450, max: 1500, step: 10, fmt: (v) => String(Math.round(v)) },
        { id: 'slBalance', key: 'balanceForce', label: 'Balance Force', min: 0.4, max: 2.0, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
        { id: 'slStiffness', key: 'jointStiffness', label: 'Joint Stiffness', min: 0.35, max: 1.0, step: 0.01, fmt: (v) => v.toFixed(2) },
        { id: 'slDamping', key: 'damping', label: 'Air Damping', min: 0.96, max: 0.998, step: 0.002, fmt: (v) => v.toFixed(3) },
        { id: 'slKnockback', key: 'knockbackForce', label: 'Knockback Force', min: 0.4, max: 2.2, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
        { id: 'slArrowSpeed', key: 'arrowMaxSpeed', label: 'Arrow Max Speed', min: 750, max: 1450, step: 10, fmt: (v) => String(Math.round(v)) },
        { id: 'slAiSpread', key: 'aiSpreadDeg', label: 'AI Inaccuracy (°)', min: 0.5, max: 9.0, step: 0.1, fmt: (v) => `${v.toFixed(1)}°` }
      ];
      for (const s of sliders) {
        const row = document.createElement('div');
        row.className = 'setting-row';
        row.innerHTML = `
          <span>${s.label}</span>
          <div style="display:flex;align-items:center;gap:8px;">
            <input id="${s.id}" type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${CONFIG[s.key]}" style="width:130px;" />
            <span id="lbl_${s.id}" style="font-family:monospace;width:48px;text-align:right;">${s.fmt(CONFIG[s.key])}</span>
          </div>
        `;
        row.querySelector('input').addEventListener('input', (e) => {
          CONFIG[s.key] = parseFloat(e.target.value);
          row.querySelector(`#lbl_${s.id}`).textContent = s.fmt(CONFIG[s.key]);
        });
        grp.appendChild(row);
      }
      const dbg = document.createElement('div');
      dbg.className = 'setting-row';
      dbg.innerHTML = `<span>Show Ragdoll Rig Debug</span><input type="checkbox" ${CONFIG.showDebugRig ? 'checked' : ''} style="width:18px;height:18px;cursor:pointer;" />`;
      dbg.querySelector('input').addEventListener('change', (e) => { CONFIG.showDebugRig = e.target.checked; });
      grp.appendChild(dbg);

      const rst = document.createElement('button');
      rst.type = 'button'; rst.className = 'btn'; rst.style.justifyContent = 'center';
      rst.textContent = 'Reset Physics Defaults';
      rst.addEventListener('click', () => {
        Object.assign(CONFIG, DEFAULT_CONFIG);
        CONFIG.gravity = Math.round(DEFAULT_CONFIG.gravity * GAME_STATE.currentMap.gravityScale);
        SFX.playUISelect(); renderTabBody();
      });
      body.appendChild(grp);
      body.appendChild(rst);
    }
  };

  const closeModal = () => {
    dom.modalOverlay.classList.add('hidden');
    game.setPaused(false, 'modal');
  };

  const openModal = (tab = 'maps') => {
    SFX.unlock();
    game.setPaused(true, 'modal');
    setActiveTab(tab);
    dom.modalOverlay.classList.remove('hidden');
  };

  const startFromTitle = () => {
    SFX.unlock();
    SFX.playUISelect();
    if (dom.titleOverlay) dom.titleOverlay.classList.add('hidden');
    game.setPaused(false, 'user');
    game.setPaused(false, 'title');
    updateBadges();
  };

  const returnToTitle = () => {
    SFX.stopBowStretch();
    dom.modalOverlay.classList.add('hidden');
    dom.endOverlay.classList.add('hidden');
    if (dom.pauseOverlay) dom.pauseOverlay.classList.add('hidden');
    game.setPaused(false, 'modal');
    game.setPaused(false, 'user');
    game.restartDuel(false);
    game.setPaused(true, 'title');
    updateBadges();
    if (dom.titleOverlay) dom.titleOverlay.classList.remove('hidden');
  };

  dom.btnMaps.addEventListener('click', () => openModal('maps'));
  dom.btnChars.addEventListener('click', () => openModal('characters'));
  dom.btnSettings.addEventListener('click', () => openModal('settings'));
  dom.btnOpenMapsOverlay.addEventListener('click', () => openModal('maps'));
  dom.btnCloseModal.addEventListener('click', closeModal);
  dom.modalOverlay.addEventListener('click', (e) => {
    if (e.target === dom.modalOverlay) closeModal();
  });
  if (dom.btnPlayStart) dom.btnPlayStart.addEventListener('click', startFromTitle);
  if (dom.btnTitleMaps) dom.btnTitleMaps.addEventListener('click', () => openModal('maps'));
  if (dom.btnTitleChars) dom.btnTitleChars.addEventListener('click', () => openModal('characters'));
  if (dom.btnTitleSettings) dom.btnTitleSettings.addEventListener('click', () => openModal('settings'));

  if (dom.btnPause) {
    dom.btnPause.addEventListener('click', () => {
      if (game.pauseReasons.has('title')) return;
      SFX.unlock(); SFX.playUISelect();
      game.setPaused(!game.pauseReasons.has('user'), 'user');
    });
  }
  if (dom.btnResumePause) {
    dom.btnResumePause.addEventListener('click', () => {
      SFX.unlock(); SFX.playUISelect();
      game.setPaused(false, 'user');
    });
  }
  if (dom.btnRestartPause) {
    dom.btnRestartPause.addEventListener('click', () => {
      SFX.unlock(); SFX.playUISelect();
      game.setPaused(false, 'user');
      game.restartDuel(false);
    });
  }
  if (dom.btnSettingsPause) {
    dom.btnSettingsPause.addEventListener('click', () => {
      game.setPaused(false, 'user');
      openModal('settings');
    });
  }
  if (dom.btnTitlePause) dom.btnTitlePause.addEventListener('click', returnToTitle);

  dom.modalOverlay.querySelectorAll('.tab-btn').forEach((b) => {
    b.addEventListener('click', () => { SFX.unlock(); SFX.playUISelect(); setActiveTab(b.dataset.tab); });
  });
  dom.btnAudio.addEventListener('click', () => {
    SETTINGS.soundEnabled = !SETTINGS.soundEnabled;
    saveSettings();
    if (SETTINGS.soundEnabled) SFX.unlock();
    else { SFX.stopBowStretch(); SFX.setVolume(0); }
    updateBadges();
  });
  dom.btnRestartTop.addEventListener('click', () => {
    game.setPaused(false, 'user');
    if (dom.titleOverlay && !dom.titleOverlay.classList.contains('hidden')) {
      startFromTitle();
    }
    if (SETTINGS.autoRandomMap) selectMap(getRandomMapId(GAME_STATE.currentMap.id), GAME_STATE.currentLevel, true);
    else game.restartDuel(false);
  });
  dom.btnRestartOverlay.addEventListener('click', () => game.restartDuel(false));
  dom.btnNextLevelOverlay.addEventListener('click', () => {
    if (GAME_STATE.currentLevel < 5) {
      selectMap(SETTINGS.autoRandomMap ? getRandomMapId(GAME_STATE.currentMap.id) : GAME_STATE.currentMap.id, GAME_STATE.currentLevel + 1, true);
    } else {
      const nextIdx = (MAPS.findIndex((m) => m.id === GAME_STATE.currentMap.id) + 1) % MAPS.length;
      selectMap(SETTINGS.autoRandomMap ? getRandomMapId(GAME_STATE.currentMap.id) : MAPS[nextIdx].id, 1, true);
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!dom.modalOverlay.classList.contains('hidden')) {
        closeModal();
      } else if (!game.pauseReasons.has('title')) {
        game.setPaused(!game.pauseReasons.has('user'), 'user');
      }
    }
  });

  updateBadges();
  return { openModal, closeModal, selectMap, updateBadges };
}
