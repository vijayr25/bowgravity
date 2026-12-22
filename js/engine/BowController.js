// =============================================================================
// BOW CONTROLLER (Scaled Recurve Bow, String Vibration & Firing)
// =============================================================================
import { ARROW_TYPES, clamp, lerp } from '../config.js';
import { ArrowProjectile } from './ArrowProjectile.js';
import { SFX } from '../audio.js';

export class BowController {
  constructor(character, arrowType = ARROW_TYPES.StandardArrow) {
    this.char = character;
    this.arrowType = arrowType;
    this.stringVib = 0;
    this.stringVibTime = 0;
    this.fireCooldown = 0;
    this.cooldownDuration = 0.42;
  }

  update(dt) {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.stringVib > 0.001) {
      this.stringVibTime += dt * 52;
      this.stringVib *= Math.pow(0.08, dt);
    } else {
      this.stringVib = 0;
    }
  }

  canFire() {
    return this.fireCooldown <= 0 && (this.char.state === 'STANDING' || this.char.state === 'AIMING');
  }

  fire(power, spawnArrowFn) {
    if (!this.char.hasBow || !this.canFire() || power < 0.08) return false;
    const p = clamp(power, 0.08, 1);
    const sc = this.char.scale;
    const origin = this.char.getBowOrigin();
    const speed = this.char.getLaunchSpeed(p);
    const angle = this.char.aimAngle;

    spawnArrowFn(new ArrowProjectile({
      x: origin.x + Math.cos(angle) * 16 * sc,
      y: origin.y + Math.sin(angle) * 16 * sc,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      owner: this.char,
      type: this.arrowType
    }));

    this.char.applyImpulse(this.char.nodes.handL, -Math.cos(angle) * (2.2 + p * 2.8), -Math.sin(angle) * (1.8 + p * 2.0));
    this.char.applyImpulse(this.char.nodes.chest, -Math.cos(angle) * (1.1 + p * 1.4), 0);

    this.stringVib = 0.7 + p * 0.6;
    this.stringVibTime = 0;
    this.fireCooldown = this.cooldownDuration;
    this.char.isAiming = false;
    this.char.drawPower = 0;
    SFX.playBowRelease(p, this.char.isGiant ? 0.56 : 1.0);
    return true;
  }

  draw(ctx, isDark) {
    if (!this.char.hasBow) return;
    const { handL } = this.char.nodes;
    const angle = this.char.aimAngle;
    const draw = this.char.isAiming ? this.char.drawPower : 0;
    const sc = this.char.scale;
    const gx = handL.x, gy = handL.y;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const nx = -sin, ny = cos;

    const halfSpan = (26 - draw * 5.2) * sc;
    const tipBendBack = (6 + draw * 11) * sc;
    const topX = gx + nx * halfSpan - cos * tipBendBack;
    const topY = gy + ny * halfSpan - sin * tipBendBack;
    const botX = gx - nx * halfSpan - cos * tipBendBack;
    const botY = gy - ny * halfSpan - sin * tipBendBack;

    let nockX, nockY;
    if (this.char.isAiming) {
      const pull = lerp(6 * sc, 29 * sc, draw);
      nockX = gx - cos * pull;
      nockY = gy - sin * pull;
    } else {
      const vib = Math.sin(this.stringVibTime) * this.stringVib * 9 * sc;
      nockX = gx - cos * (tipBendBack + vib);
      nockY = gy - sin * (tipBendBack + vib);
    }

    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(241,245,249,0.88)' : 'rgba(15,23,42,0.75)';
    ctx.lineWidth = 1.6 * sc;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(nockX, nockY); ctx.lineTo(botX, botY); ctx.stroke();

    ctx.lineCap = 'round';
    ctx.lineWidth = 5 * sc; ctx.strokeStyle = '#0f172a';
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.quadraticCurveTo(gx + cos * (11 - draw * 1.5) * sc, gy + sin * (11 - draw * 1.5) * sc, botX, botY); ctx.stroke();
    ctx.lineWidth = 3 * sc; ctx.strokeStyle = this.char.palette.bow;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.quadraticCurveTo(gx + cos * (11 - draw * 1.5) * sc, gy + sin * (11 - draw * 1.5) * sc, botX, botY); ctx.stroke();

    ctx.fillStyle = this.char.palette.accent;
    ctx.beginPath(); ctx.arc(gx, gy, 3.2 * sc, 0, Math.PI * 2); ctx.fill();

    if (this.char.isAiming) {
      const arrowLen = this.arrowType.length;
      const ws = this.arrowType.widthScale || 1.0;
      const tipX = nockX + cos * arrowLen, tipY = nockY + sin * arrowLen;
      ctx.strokeStyle = this.arrowType.shaftColor; ctx.lineWidth = 2.6 * ws;
      ctx.beginPath(); ctx.moveTo(nockX, nockY); ctx.lineTo(tipX, tipY); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tipX + cos * 6 * ws, tipY + sin * 6 * ws);
      ctx.lineTo(tipX - cos * 3 * ws + nx * 3.8 * ws, tipY - sin * 3 * ws + ny * 3.8 * ws);
      ctx.lineTo(tipX - cos * 3 * ws - nx * 3.8 * ws, tipY - sin * 3 * ws - ny * 3.8 * ws);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = this.char.palette.accent; ctx.lineWidth = 2 * ws;
      ctx.beginPath();
      ctx.moveTo(nockX + cos * 4 * ws, nockY + sin * 4 * ws); ctx.lineTo(nockX - cos * 2 * ws + nx * 4 * ws, nockY - sin * 2 * ws + ny * 4 * ws);
      ctx.moveTo(nockX + cos * 4 * ws, nockY + sin * 4 * ws); ctx.lineTo(nockX - cos * 2 * ws - nx * 4 * ws, nockY - sin * 2 * ws - ny * 4 * ws);
      ctx.stroke();
    }
    ctx.restore();
  }
}
