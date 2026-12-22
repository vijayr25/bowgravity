// =============================================================================
// AI CONTROLLERS (Ballistic Archer AI + Unarmed Melee Zombie AI)
// =============================================================================
import { CONFIG, GAME_STATE, clamp, lerp, segmentVsRect } from '../config.js';
import { SFX } from '../audio.js';

export class DuelAIController {
  constructor(aiChar, aiBow, targetChar, initialDelay = 1.0) {
    this.char = aiChar;
    this.bow = aiBow;
    this.target = targetChar;
    this.phase = 'WAIT';
    this.timer = initialDelay;
    this.targetAngle = Math.PI + 0.35;
    this.targetPower = 0.7;
    this.drawDuration = 0.92;
    this.holdTime = 0.16;
  }

  solveBallisticShot() {
    const origin = this.char.getBowOrigin();
    const aimHead = Math.random() < 0.22;
    const node = aimHead ? this.target.nodes.head : this.target.nodes.chest;
    const tx = node.x + (Math.random() - 0.5) * 18;
    const ty = node.y + (aimHead ? 0 : 12) + (Math.random() - 0.5) * 14;
    const g = CONFIG.gravity;
    const absDx = Math.abs(tx - origin.x);
    if (absDx < 40) return { angle: Math.PI + 0.5, power: 0.5 };

    const spread = clamp(CONFIG.aiSpreadDeg + GAME_STATE.currentDiff.spreadBonus, 0.8, 10.5);
    for (const p of [0.78, 0.88, 0.96, 0.68, 1.0]) {
      const v = this.char.getLaunchSpeed(p);
      const v2 = v * v;
      const yUp = -(ty - origin.y);
      const disc = v2 * v2 - g * (g * absDx * absDx + 2 * yUp * v2);
      if (disc < 0) continue;
      const sqrtD = Math.sqrt(disc);
      for (const elev of [Math.atan2(v2 - sqrtD, g * absDx), Math.atan2(v2 + sqrtD, g * absDx)]) {
        if (elev < -0.15 || elev > 1.32) continue;
        const angle = Math.PI + elev;
        if (this.arcClearsObstacles(origin.x, origin.y, Math.cos(angle) * v, Math.sin(angle) * v, absDx)) {
          const jitterAng = (Math.random() * 2 - 1) * (spread * Math.PI / 180);
          const jitterPow = clamp(p + (Math.random() * 2 - 1) * (spread / 3.4) * 0.045, 0.45, 1.0);
          return { angle: angle + jitterAng, power: jitterPow };
        }
      }
    }
    return { angle: Math.PI + 0.56 + (Math.random() - 0.5) * 0.08, power: 0.84 };
  }

  arcClearsObstacles(sx, sy, vx, vy, targetDist) {
    const totalT = clamp(targetDist / Math.max(120, Math.abs(vx)), 0.1, 3.0);
    let px = sx, py = sy;
    for (let i = 1; i < 18; i++) {
      const t = (i / 18) * totalT;
      const cx = sx + vx * t;
      const cy = sy + vy * t + 0.5 * CONFIG.gravity * t * t;
      for (const ob of GAME_STATE.obstacles) {
        if (segmentVsRect(px, py, cx, cy, ob.x, ob.y, ob.w, ob.h)) return false;
      }
      px = cx; py = cy;
    }
    return true;
  }

  update(dt, duelActive, spawnArrowFn) {
    if (!duelActive || this.char.state === 'KO' || this.target.state === 'KO') {
      this.char.isAiming = false; this.char.drawPower = 0; this.char.moveInput = 0; return;
    }
    if (this.char.state === 'KNOCKBACK' || this.char.state === 'RECOVERING') {
      this.phase = 'WAIT';
      this.timer = (0.65 + Math.random() * 0.35) * GAME_STATE.currentDiff.waitMult;
      this.char.isAiming = false; this.char.drawPower = 0; return;
    }

    if (this.phase === 'WAIT') {
      this.timer -= dt;
      if (this.timer <= 0 && this.bow.canFire()) {
        const plan = this.solveBallisticShot();
        this.targetAngle = plan.angle; this.targetPower = plan.power;
        this.phase = 'DRAW'; this.timer = 0;
        this.drawDuration = (this.char.isGiant ? 0.95 : 0.78 + Math.random() * 0.32) * GAME_STATE.currentDiff.waitMult;
        this.char.isAiming = true;
      }
    } else if (this.phase === 'DRAW') {
      this.timer += dt;
      this.char.isAiming = true;
      const p = clamp(this.timer / this.drawDuration, 0, 1);
      this.char.aimAngle = lerp(this.char.aimAngle, this.targetAngle, clamp(dt * 8, 0, 1));
      this.char.drawPower = lerp(0, this.targetPower, 1 - Math.pow(1 - p, 2));
      if (this.timer >= this.drawDuration + this.holdTime) {
        this.char.aimAngle = this.targetAngle;
        this.bow.fire(this.targetPower, spawnArrowFn);
        this.phase = 'WAIT';
        this.timer = (this.char.isGiant ? 1.35 : 1.15 + Math.random() * 0.7) * GAME_STATE.currentDiff.waitMult;
      }
    }
  }
}

export class ZombieAIController {
  constructor(zChar, targetChar) {
    this.char = zChar;
    this.target = targetChar;
    this.attackCooldown = 0.5 + Math.random() * 0.4;
    this.telegraphTimer = 0;
  }

  update(dt, duelActive, spawnArrowFn, onEvent) {
    if (!duelActive || this.char.state === 'KO' || this.target.state === 'KO') {
      this.char.moveInput = 0; return;
    }
    if (this.char.state === 'KNOCKBACK' || this.char.state === 'RECOVERING') {
      this.char.moveInput = 0; this.telegraphTimer = 0; return;
    }

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    const dx = this.target.nodes.pelvis.x - this.char.nodes.pelvis.x;
    this.char.facing = dx >= 0 ? 1 : -1;

    if (Math.abs(dx) > 52) {
      this.char.moveInput = Math.sign(dx);
      this.telegraphTimer = 0;
    } else {
      this.char.moveInput = 0;
      if (this.attackCooldown <= 0) {
        this.telegraphTimer += dt;
        if (this.telegraphTimer >= 0.22) {
          this.telegraphTimer = 0;
          this.attackCooldown = 1.15 * GAME_STATE.currentDiff.waitMult;
          this.char.lungeTimer = 0.26;
          SFX.playZombieAttack();

          const dir = Math.sign(dx) || -1;
          const dmg = Math.max(4, Math.round(11 * GAME_STATE.currentDiff.dmgMult));
          this.target.health = Math.max(0, this.target.health - dmg);
          this.target.flashTimer = 0.16;
          this.target.applyImpulse(this.target.nodes.chest, dir * 13, -6);
          this.target.applyImpulse(this.target.nodes.pelvis, dir * 9, -4);
          const ko = this.target.health <= 0;
          if (ko) {
            this.target.state = 'KO'; this.target.balanceWeight = 0;
            this.target.isAiming = false; this.target.drawPower = 0;
          } else {
            this.target.state = 'KNOCKBACK'; this.target.stateTimer = 0;
            this.target.balanceWeight = 0.28; this.target.stiffnessWeight = 0.78;
            this.target.isAiming = false; this.target.drawPower = 0;
          }
          if (onEvent) {
            onEvent({ type: 'hit', char: this.target, zone: 'TORSO', damage: dmg, ko, x: this.target.nodes.chest.x, y: this.target.nodes.chest.y, isMelee: true });
          }
        }
      }
    }
  }
}
