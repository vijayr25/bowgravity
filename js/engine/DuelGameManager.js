// =============================================================================
// DUEL GAME MANAGER (Fixed-Timestep Loop, Multi-Touch Input, Juice & State)
// =============================================================================
import {
  WORLD_W, WORLD_H, GROUND_Y, WALL_LEFT, WALL_RIGHT, FIXED_DT, SUBSTEPS,
  CONFIG, SETTINGS, GAME_STATE, LAYER, ARROW_TYPES,
  clamp, lerp, segmentVsRect, triggerHaptic, saveClearedLevels
} from '../config.js';
import { SFX } from '../audio.js';
import { YT } from '../platform/ytgameAdapter.js';
import { renderArenaMap } from '../maps/renderer.js';
import { spawnLevelEnemies } from '../levels.js';
import { getCharacterById } from '../characters/index.js';
import { CharacterRigController } from './CharacterRigController.js';
import { BowController } from './BowController.js';
import { drawShadow, drawCharacter, drawHealthBar, drawDebugRig } from './GameRenderer.js';

export class DuelGameManager {
  constructor(canvas, dom, options = {}) {
    this.canvas = canvas;
    this.dom = dom;
    this.onFirstFrame = typeof options.onFirstFrame === 'function' ? options.onFirstFrame : null;
    this.onPauseChange = typeof options.onPauseChange === 'function' ? options.onPauseChange : null;
    this.onScoreChange = typeof options.onScoreChange === 'function' ? options.onScoreChange : null;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.isDark = true;

    this.scale = 1; this.offsetX = 0; this.offsetY = 0;
    this.winsP1 = 0; this.winsAI = 0;
    this.shotsFired = 0; this.headshots = 0;
    this.headshotStreak = 0;
    this.levelScore = 0;
    this.duelActive = true; this.firstShotDone = false;
    this.pendingEndWinner = null;
    this.endDelayTimer = 0;

    this.pauseReasons = new Set();
    if (options.startOnTitle) this.pauseReasons.add('title');
    this.firstFrameRendered = false;

    this.timeScale = 1.0; this.slowMoTimer = 0; this.shakeMag = 0; this.windTime = 0;
    this.arrows = []; this.particles = []; this.floatTexts = []; this.hitRings = [];

    this.dragging = false; this.dragStart = { x: 0, y: 0 }; this.dragCurr = { x: 0, y: 0 };
    this.dragPower = 0; this.dragPointerId = null; this.arrowNocked = false;
    this.joyInput = 0; this.joyPointerId = null; this.keys = { left: false, right: false };

    const charDef = getCharacterById(SETTINGS.selectedCharacterId);
    this.player = new CharacterRigController({
      id: 'p1', name: charDef.name, layer: LAYER.PLAYER, team: 0, facing: 1, spawnX: 220,
      maxHealth: charDef.stats.maxHealth,
      walkSpeed: charDef.stats.walkSpeed,
      damageMult: charDef.stats.damageMult,
      knockbackResist: charDef.stats.knockbackResist,
      headStyle: charDef.headStyle,
      palette: charDef.palette
    });
    this.playerBow = new BowController(this.player, ARROW_TYPES.StandardArrow);
    this.playerBow.cooldownDuration = charDef.stats.cooldown;

    this.enemies = spawnLevelEnemies(this.player);
    this.updateEnemyHud();
    this.updateScoreHud();

    this.lastFrame = performance.now();
    this.accum = 0;

    this.bindEvents();
    this.resize();
    requestAnimationFrame((t) => this.loop(t));
  }

  isPaused() {
    return this.pauseReasons.size > 0;
  }

  setPaused(paused, reason = 'user') {
    const wasPaused = this.isPaused();
    if (paused) this.pauseReasons.add(reason);
    else this.pauseReasons.delete(reason);
    const nowPaused = this.isPaused();

    if (nowPaused && !wasPaused) {
      this.cancelActiveInput();
      SFX.setSystemPaused(true);
    } else if (!nowPaused && wasPaused) {
      this.lastFrame = performance.now();
      this.accum = 0;
      SFX.setSystemPaused(false);
    }

    if (this.onPauseChange && (nowPaused !== wasPaused || reason === 'user' || reason === 'title')) {
      this.onPauseChange(nowPaused, this.pauseReasons);
    }
  }

  cancelActiveInput() {
    this.dragging = false;
    this.dragPointerId = null;
    this.arrowNocked = false;
    this.dragPower = 0;
    this.player.isAiming = false;
    this.player.drawPower = 0;
    this.keys.left = false;
    this.keys.right = false;
    this.joyInput = 0;
    this.joyPointerId = null;
    if (this.dom.joyKnob) this.dom.joyKnob.style.transform = 'translate(-50%, -50%)';
    SFX.stopBowStretch();
  }

  addScore(points) {
    const add = Math.max(0, Math.round(points));
    if (add <= 0) return;
    this.levelScore += add;
    GAME_STATE.totalScore += add;
    if (GAME_STATE.totalScore > GAME_STATE.bestScore) {
      GAME_STATE.bestScore = GAME_STATE.totalScore;
    }
    this.updateScoreHud();
  }

  updateScoreHud() {
    if (this.dom.hudScoreVal) this.dom.hudScoreVal.textContent = String(GAME_STATE.totalScore);
    if (this.dom.hudBestVal) this.dom.hudBestVal.textContent = String(GAME_STATE.bestScore);
    if (this.onScoreChange) this.onScoreChange(GAME_STATE.totalScore, GAME_STATE.bestScore);
  }

  applyPlayerCharacter(charDef) {
    this.player.applyCharacterDef(charDef);
    this.playerBow.cooldownDuration = charDef.stats.cooldown;
    this.restartDuel();
  }

  spawnArrow(arrow) {
    this.arrows.push(arrow);
    if (this.arrows.length > 32) {
      const idx = this.arrows.findIndex((a) => a.stuck);
      if (idx >= 0) this.arrows.splice(idx, 1);
    }
  }

  getLivingEnemyCount() {
    let n = 0;
    for (const e of this.enemies) if (e.char.state !== 'KO') n++;
    return n;
  }

  updateEnemyHud() {
    const alive = this.getLivingEnemyCount();
    if (this.dom.hudLevelPill) this.dom.hudLevelPill.textContent = `L${GAME_STATE.currentLevel}/5`;
    if (this.dom.hudEnemyCount) {
      this.dom.hudEnemyCount.textContent = GAME_STATE.currentLevel === 5 ? (alive ? 'BOSS' : 'CLEARED') : `Enemies: ${alive}`;
    }
    const boss = this.enemies.find((e) => e.char.isGiant);
    if (boss && this.dom.bossBarWrap) {
      this.dom.bossBarWrap.classList.remove('hidden');
      const pct = clamp(boss.char.health / boss.char.maxHealth, 0, 1) * 100;
      this.dom.bossHpFill.style.width = `${pct}%`;
      this.dom.bossHpText.textContent = `${Math.ceil(boss.char.health)} / ${boss.char.maxHealth}`;
    } else if (this.dom.bossBarWrap) {
      this.dom.bossBarWrap.classList.add('hidden');
    }
  }

  restartDuel(resetRunScore = false) {
    SFX.stopBowStretch();
    this.arrows = []; this.particles = []; this.floatTexts = []; this.hitRings = [];
    this.shotsFired = 0; this.headshots = 0; this.headshotStreak = 0; this.levelScore = 0;
    if (resetRunScore) GAME_STATE.totalScore = 0;
    this.duelActive = true;
    this.pendingEndWinner = null;
    this.endDelayTimer = 0;
    this.timeScale = 1.0; this.slowMoTimer = 0; this.shakeMag = 0;
    this.cancelActiveInput();

    this.player.buildRig(220, GROUND_Y);
    this.player.moveInput = 0;
    this.playerBow.fireCooldown = 0;
    this.enemies = spawnLevelEnemies(this.player);
    this.updateEnemyHud();
    this.updateScoreHud();
    this.dom.endOverlay.classList.add('hidden');
  }

  handleEvent(ev) {
    if (ev.type === 'hit') {
      if (!ev.isMelee) SFX.playHit(ev.zone);
      const isHead = ev.zone === 'HEAD';
      const isKO = ev.ko;
      const isZombieHit = ev.char.isZombie;
      const isGiantKO = isKO && ev.char.isGiant;

      if (isGiantKO) triggerHaptic([45, 30, 80]);
      else if (isHead) triggerHaptic([28, 16, 40]);
      else triggerHaptic(18);

      this.hitRings.push({
        x: ev.x, y: ev.y, r: 8, maxR: isGiantKO ? 120 : isHead ? 68 : 42,
        life: isGiantKO ? 0.6 : 0.34, maxLife: isGiantKO ? 0.6 : 0.34,
        color: isHead ? '#fbbf24' : (isZombieHit ? '#4ade80' : '#f8fafc')
      });

      const count = isGiantKO ? 42 : isKO ? 26 : isHead ? 18 : 10;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * (isGiantKO ? 380 : isHead ? 280 : 180);
        this.particles.push({
          x: ev.x, y: ev.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 60,
          size: (isGiantKO ? 4 : 2.5) + Math.random() * 3.5,
          life: 0.35 + Math.random() * (isGiantKO ? 0.65 : 0.35), maxLife: isGiantKO ? 1.0 : 0.7,
          color: isHead ? (i % 2 ? '#fbbf24' : '#fef08a') : (isZombieHit ? '#4ade80' : ev.char.palette.helmetLight)
        });
      }

      const label = isGiantKO ? `GIANT KO! -${ev.damage}` : isKO ? `KO! -${ev.damage}` : isHead ? `HEADSHOT! -${ev.damage}` : `-${ev.damage}`;
      this.floatTexts.push({
        x: ev.x, y: ev.y - 20, vy: -85, text: label,
        color: isGiantKO ? '#fbbf24' : isKO ? '#fb7185' : isHead ? '#facc15' : (isZombieHit ? '#86efac' : '#f8fafc'),
        size: isGiantKO ? 28 : isKO ? 24 : isHead ? 19 : 15,
        life: isHead || isKO ? 1.15 : 0.8, maxLife: isHead || isKO ? 1.15 : 0.8
      });

      if (ev.char.team === 1) {
        if (isHead) {
          this.headshots++;
          this.headshotStreak++;
          GAME_STATE.totalHeadshots++;
          const bonus = 120 + (this.headshotStreak - 1) * 60;
          this.addScore(bonus);
        } else {
          this.headshotStreak = 0;
          this.addScore(25);
        }
        if (isKO) {
          this.addScore(isGiantKO ? 1000 : 250);
        }
      }
      this.updateEnemyHud();

      if (ev.char === this.player && isKO) {
        SFX.playKO(); this.triggerSlowMo(0.18, 0.85); this.shakeMag = 14;
        this.finishDuel('ai');
      } else if (ev.char.team === 1 && isKO) {
        if (this.getLivingEnemyCount() === 0) {
          SFX.playKO(); SFX.playLevelClear();
          this.triggerSlowMo(0.16, isGiantKO ? 1.15 : 0.82);
          this.shakeMag = isGiantKO ? 20 : 14;
          this.finishDuel('p1');
        } else {
          this.triggerSlowMo(0.32, 0.2); this.shakeMag = 8;
        }
      } else if (isHead) {
        this.triggerSlowMo(0.24, 0.25); this.shakeMag = 8.5;
      } else {
        this.shakeMag = Math.max(this.shakeMag, ev.isMelee ? 7 : 4);
      }
    } else if (ev.type === 'worldHit') {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * Math.random(), spd = 40 + Math.random() * 90;
        this.particles.push({
          x: ev.x, y: ev.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          size: 2 + Math.random() * 2.5, life: 0.28 + Math.random() * 0.2, maxLife: 0.48,
          color: ev.surface === 'ground' ? '#94a3b8' : '#d6a46c'
        });
      }
    }
  }

  triggerSlowMo(scale, realSeconds) {
    this.timeScale = Math.min(this.timeScale, scale);
    this.slowMoTimer = Math.max(this.slowMoTimer, realSeconds);
  }

  finishDuel(winner) {
    if (!this.duelActive) return;
    this.duelActive = false;
    this.dragging = false; this.arrowNocked = false; this.dragPower = 0;
    SFX.stopBowStretch();

    if (winner === 'p1') {
      this.winsP1++;
      const hpBonus = Math.round(clamp(this.player.health, 0, this.player.maxHealth) * 2);
      const lvlBonus = 300 * GAME_STATE.currentLevel;
      const diffMult = GAME_STATE.currentDiff.id === 'hard' ? 1.5 : GAME_STATE.currentDiff.id === 'easy' ? 0.75 : 1.0;
      this.addScore((lvlBonus + hpBonus) * diffMult);
      GAME_STATE.clearedLevels[GAME_STATE.currentMap.id].add(GAME_STATE.currentLevel);
      saveClearedLevels();
      YT.sendScore(GAME_STATE.bestScore);
    } else {
      this.winsAI++;
      saveClearedLevels();
      YT.sendScore(GAME_STATE.bestScore);
    }
    this.dom.scoreP1.textContent = String(this.winsP1);
    this.dom.scoreAI.textContent = String(this.winsAI);

    // Driven by loop() realDt so system pause / user pause halts the end-screen timer too
    this.pendingEndWinner = winner;
    this.endDelayTimer = 0.82;
  }

  showEndOverlay(winner) {
    if (this.duelActive) return;
    const p1Won = winner === 'p1';
    const isFinal = GAME_STATE.currentLevel >= 5;
    if (p1Won) {
      this.dom.endBadge.textContent = isFinal ? 'MAP CLEARED!' : `LEVEL ${GAME_STATE.currentLevel} CLEARED`;
      this.dom.endBadge.style.background = 'rgba(245,158,11,0.22)';
      this.dom.endBadge.style.color = '#fbbf24';
      this.dom.endTitle.textContent = isFinal ? 'Giant Defeated! 👑' : `Victory — Level ${GAME_STATE.currentLevel}!`;
      this.dom.btnNextLevelOverlay.textContent = isFinal
        ? (SETTINGS.autoRandomMap ? 'Random Next Map →' : 'Next Map (L1) →')
        : `Next Level (L${GAME_STATE.currentLevel + 1}) →`;
      this.dom.btnNextLevelOverlay.classList.remove('hidden');
    } else {
      this.dom.endBadge.textContent = 'DEFEAT';
      this.dom.endBadge.style.background = 'rgba(244,63,94,0.22)';
      this.dom.endBadge.style.color = '#fb7185';
      this.dom.endTitle.textContent = `Defeated on Level ${GAME_STATE.currentLevel}`;
      this.dom.btnNextLevelOverlay.classList.add('hidden');
    }
    this.dom.endStats.textContent = `Score: ${GAME_STATE.totalScore} · Best: ${GAME_STATE.bestScore} · Shots: ${this.shotsFired} · Headshots: ${this.headshots}`;
    this.dom.endOverlay.classList.remove('hidden');
  }

  resize() {
    const wrap = this.dom.canvasWrap;
    const cw = wrap.clientWidth, ch = wrap.clientHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(cw * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(ch * this.dpr));
    this.scale = Math.min(cw / WORLD_W, ch / WORLD_H);
    this.offsetX = (cw - WORLD_W * this.scale) * 0.5;
    this.offsetY = (ch - WORLD_H * this.scale) * 0.5;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.offsetX) / this.scale,
      y: (clientY - rect.top - this.offsetY) / this.scale
    };
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    const { joyBase, joyKnob } = this.dom;
    if (joyBase && joyKnob) {
      const setJoyVisual = (normX) => {
        const maxTravel = Math.max(18, (joyBase.clientWidth - joyKnob.clientWidth) * 0.5 - 3);
        joyKnob.style.transform = `translate(calc(-50% + ${normX * maxTravel}px), -50%)`;
      };
      const updateJoy = (e) => {
        const rect = joyBase.getBoundingClientRect();
        const maxTravel = Math.max(18, (rect.width - joyKnob.clientWidth) * 0.5 - 3);
        const norm = clamp((e.clientX - (rect.left + rect.width * 0.5)) / maxTravel, -1, 1);
        this.joyInput = Math.abs(norm) < 0.08 ? 0 : norm;
        setJoyVisual(this.joyInput);
      };
      const releaseJoy = (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        e.stopPropagation();
        this.joyPointerId = null; this.joyInput = 0; setJoyVisual(0);
      };
      joyBase.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); e.preventDefault(); SFX.unlock();
        if (this.isPaused() || this.joyPointerId !== null) return;
        this.joyPointerId = e.pointerId;
        joyBase.setPointerCapture(e.pointerId);
        updateJoy(e);
      });
      joyBase.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        e.stopPropagation(); e.preventDefault(); updateJoy(e);
      });
      joyBase.addEventListener('pointerup', releaseJoy);
      joyBase.addEventListener('pointercancel', releaseJoy);
    }

    this.canvas.addEventListener('pointerdown', (e) => {
      SFX.unlock();
      if (this.isPaused() || !this.duelActive || !this.playerBow.canFire() || this.dragging) return;
      const pt = this.screenToWorld(e.clientX, e.clientY);
      this.dragging = true; this.arrowNocked = false;
      this.dragPointerId = e.pointerId;
      this.dragStart = pt; this.dragCurr = pt; this.dragPower = 0;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.isPaused() || !this.dragging || e.pointerId !== this.dragPointerId) return;
      this.dragCurr = this.screenToWorld(e.clientX, e.clientY);
      const sign = SETTINGS.dragMode === 'direct' ? -1 : 1;
      const dx = (this.dragStart.x - this.dragCurr.x) * sign;
      const dy = (this.dragStart.y - this.dragCurr.y) * sign;
      const pullDist = Math.hypot(dx, dy) * SETTINGS.aimSensitivity;

      if (pullDist < 16) {
        this.player.isAiming = false; this.dragPower = 0;
        if (this.arrowNocked) { this.arrowNocked = false; SFX.stopBowStretch(); }
        return;
      }
      this.player.aimAngle = Math.atan2(dy, dx);
      this.dragPower = clamp((pullDist - 16) / 145, 0, 1);
      this.player.drawPower = this.dragPower;
      this.player.isAiming = true;
      if (!this.arrowNocked) {
        this.arrowNocked = true; SFX.playArrowSet(); SFX.startBowStretch();
      }
      SFX.updateBowStretch(this.dragPower);
    });

    const releaseShot = (e) => {
      if (!this.dragging || e.pointerId !== this.dragPointerId) return;
      this.dragging = false; this.dragPointerId = null; this.arrowNocked = false;
      if (!this.isPaused() && this.duelActive && this.dragPower >= 0.08 && this.player.isAiming) {
        if (this.playerBow.fire(this.dragPower, (a) => this.spawnArrow(a))) {
          this.shotsFired++;
          triggerHaptic(12);
          if (!this.firstShotDone) {
            this.firstShotDone = true;
            if (this.dom.dragHint) this.dom.dragHint.style.opacity = '0';
          }
        } else SFX.stopBowStretch();
      } else {
        this.player.isAiming = false; this.player.drawPower = 0; SFX.stopBowStretch();
      }
      this.dragPower = 0;
    };
    this.canvas.addEventListener('pointerup', releaseShot);
    this.canvas.addEventListener('pointercancel', releaseShot);

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if ((e.key === 'p' || e.key === 'P') && !this.pauseReasons.has('title') && !this.pauseReasons.has('modal')) {
        this.setPaused(!this.pauseReasons.has('user'), 'user');
        return;
      }
      if (this.isPaused()) return;
      if (e.key === 'r' || e.key === 'R') this.restartDuel();
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = false;
    });
    window.addEventListener('blur', () => {
      this.cancelActiveInput();
    });
  }

  stepFixed(dt) {
    this.windTime += dt;
    const windX = (Math.sin(this.windTime * 1.6) * 45 + Math.cos(this.windTime * 0.7) * 25) * GAME_STATE.currentMap.windStrength;
    const keyDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    this.player.moveInput = this.duelActive ? clamp(Math.abs(this.joyInput) > 0.04 ? this.joyInput : keyDir, -1, 1) : 0;

    if (this.dragging && !this.player.isAiming && this.arrowNocked) {
      this.arrowNocked = false; SFX.stopBowStretch();
    }

    this.player.updateStateMachine(dt);
    this.playerBow.update(dt);
    for (const e of this.enemies) {
      e.char.updateStateMachine(dt);
      if (e.bow) e.bow.update(dt);
      e.ai.update(dt, this.duelActive, (a) => this.spawnArrow(a), (ev) => this.handleEvent(ev));
    }

    const subDt = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      this.player.stepPhysics(subDt, windX);
      for (const e of this.enemies) e.char.stepPhysics(subDt, windX);
    }

    const chars = [this.player, ...this.enemies.map((e) => e.char)];
    for (const a of this.arrows) a.step(dt, chars, (ev) => this.handleEvent(ev));

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += CONFIG.gravity * 0.45 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > GROUND_Y - 2) { p.y = GROUND_Y - 2; p.vy *= -0.3; p.vx *= 0.6; }
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) { this.floatTexts.splice(i, 1); continue; }
      ft.y += ft.vy * dt; ft.vy *= 0.92;
    }
    for (let i = this.hitRings.length - 1; i >= 0; i--) {
      const hr = this.hitRings[i];
      hr.life -= dt;
      if (hr.life <= 0) { this.hitRings.splice(i, 1); continue; }
      const p = 1 - hr.life / hr.maxLife;
      hr.r = lerp(8, hr.maxR, 1 - Math.pow(1 - p, 2));
    }
    if (this.dom.stateP1) this.dom.stateP1.textContent = this.player.state;
  }

  loop(now) {
    const realDt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;

    if (!this.isPaused()) {
      if (this.slowMoTimer > 0) {
        this.slowMoTimer -= realDt;
        if (this.slowMoTimer <= 0) { this.slowMoTimer = 0; this.timeScale = 1.0; }
      } else {
        this.timeScale = lerp(this.timeScale, 1.0, Math.min(1, realDt * 12));
      }
      this.shakeMag *= Math.pow(0.008, realDt);
      if (this.shakeMag < 0.15) this.shakeMag = 0;

      if (this.endDelayTimer > 0 && this.pendingEndWinner) {
        this.endDelayTimer -= realDt;
        if (this.endDelayTimer <= 0) {
          const w = this.pendingEndWinner;
          this.pendingEndWinner = null;
          this.endDelayTimer = 0;
          this.showEndOverlay(w);
        }
      }

      this.accum += realDt * this.timeScale;
      while (this.accum >= FIXED_DT) {
        this.stepFixed(FIXED_DT);
        this.accum -= FIXED_DT;
      }
    } else if (this.pauseReasons.has('title') && !this.pauseReasons.has('system') && !this.pauseReasons.has('visibility')) {
      // Gentle ambient map animation while on the Title Screen (no enemy combat)
      this.windTime += realDt * 0.65;
    }

    this.render();

    if (!this.firstFrameRendered) {
      this.firstFrameRendered = true;
      if (this.onFirstFrame) this.onFirstFrame();
    }

    requestAnimationFrame((t) => this.loop(t));
  }

  render() {
    const ctx = this.ctx;
    const cw = this.canvas.width / this.dpr, ch = this.canvas.height / this.dpr;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = GAME_STATE.currentMap.outerBg[this.isDark ? 'dark' : 'light'] || '#0b1120';
    ctx.fillRect(0, 0, cw, ch);

    const sx = this.shakeMag ? (Math.random() * 2 - 1) * this.shakeMag : 0;
    const sy = this.shakeMag ? (Math.random() * 2 - 1) * this.shakeMag : 0;
    ctx.translate(this.offsetX + sx * this.scale, this.offsetY + sy * this.scale);
    ctx.scale(this.scale, this.scale);

    renderArenaMap(ctx, GAME_STATE.currentMap, this.isDark, this.windTime);

    if (SETTINGS.showTrajectory && this.duelActive && this.player.isAiming && this.dragPower >= 0.08) {
      this.drawTrajectoryPreview(ctx);
    }

    drawShadow(ctx, this.player);
    for (const e of this.enemies) drawShadow(ctx, e.char);
    for (const e of this.enemies) if (e.char.state === 'KO') drawCharacter(ctx, e.char);
    drawCharacter(ctx, this.player);
    for (const e of this.enemies) if (e.char.state !== 'KO') drawCharacter(ctx, e.char);

    this.playerBow.draw(ctx, this.isDark);
    for (const e of this.enemies) if (e.bow) e.bow.draw(ctx, this.isDark);
    for (const a of this.arrows) a.draw(ctx, this.isDark);

    for (const hr of this.hitRings) {
      const alpha = hr.life / hr.maxLife;
      ctx.save(); ctx.strokeStyle = hr.color; ctx.globalAlpha = alpha * 0.85; ctx.lineWidth = 3 * alpha + 1;
      ctx.beginPath(); ctx.arc(hr.x, hr.y, hr.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    for (const p of this.particles) {
      ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (this.dragging && this.duelActive) this.drawDragControl(ctx);

    drawHealthBar(ctx, this.player);
    for (const e of this.enemies) {
      if (e.char.state !== 'KO' && !e.char.isGiant) drawHealthBar(ctx, e.char);
    }
    for (const ft of this.floatTexts) {
      ctx.save(); ctx.globalAlpha = clamp(ft.life / Math.min(0.35, ft.maxLife), 0, 1);
      ctx.font = `900 ${ft.size}px system-ui, -apple-system, sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15,23,42,0.85)'; ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); ctx.restore();
    }
    if (CONFIG.showDebugRig) {
      drawDebugRig(ctx, this.player);
      for (const e of this.enemies) drawDebugRig(ctx, e.char);
    }
    ctx.restore();
  }

  drawTrajectoryPreview(ctx) {
    const origin = this.player.getBowOrigin();
    const ang = this.player.aimAngle;
    const speed = this.player.getLaunchSpeed(this.dragPower);
    const vx = Math.cos(ang) * speed, vy = Math.sin(ang) * speed;
    const sx = origin.x + Math.cos(ang) * 16, sy = origin.y + Math.sin(ang) * 16;

    ctx.save();
    let prevX = sx, prevY = sy;
    for (let i = 1; i <= 20; i++) {
      const t = i * 0.048;
      const px = sx + vx * t, py = sy + vy * t + 0.5 * CONFIG.gravity * t * t;
      if (py >= GROUND_Y || px <= WALL_LEFT || px >= WALL_RIGHT) break;
      let hit = false;
      for (const ob of GAME_STATE.obstacles) {
        if (segmentVsRect(prevX, prevY, px, py, ob.x, ob.y, ob.w, ob.h)) { hit = true; break; }
      }
      if (hit) break;
      const r = lerp(4.2, 2.1, i / 20);
      ctx.globalAlpha = (1 - i / 24) * 0.9;
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(px, py, r + 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = this.dragPower > 0.85 ? '#fbbf24' : '#38bdf8';
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      prevX = px; prevY = py;
    }
    ctx.restore();
  }

  drawDragControl(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56,189,248,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(this.dragStart.x, this.dragStart.y); ctx.lineTo(this.dragCurr.x, this.dragCurr.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(248,250,252,0.55)';
    ctx.beginPath(); ctx.arc(this.dragStart.x, this.dragStart.y, 14, 0, Math.PI * 2); ctx.stroke();
    if (this.dragPower >= 0.08) {
      ctx.fillStyle = this.dragPower > 0.85 ? '#fbbf24' : '#38bdf8';
      ctx.beginPath(); ctx.arc(this.dragCurr.x, this.dragCurr.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 13px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(15,23,42,0.85)';
      const pct = `${Math.round(this.dragPower * 100)}%`;
      ctx.strokeText(pct, this.dragStart.x, this.dragStart.y - 22);
      ctx.fillStyle = '#f8fafc'; ctx.fillText(pct, this.dragStart.x, this.dragStart.y - 22);
    }
    ctx.restore();
  }
}
