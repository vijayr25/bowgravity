// =============================================================================
// ARROW PROJECTILE (Swept CCD Collision + Team Filtering + Limb Sticking)
// =============================================================================
import {
  CONFIG, GROUND_Y, WALL_LEFT, WALL_RIGHT, LAYER, ARROW_TYPES, GAME_STATE,
  clamp, lerp, normalizeAngle, segmentToSegmentDist, segmentVsCircle, segmentVsRect
} from '../config.js';
import { SFX } from '../audio.js';

export class ArrowProjectile {
  constructor({ x, y, vx, vy, owner, type = ARROW_TYPES.StandardArrow }) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.angle = Math.atan2(vy, vx);
    this.owner = owner; this.type = type; this.layer = LAYER.ARROW;
    this.stuck = false; this.stuckMode = null; this.stickRef = null;
    this.quiverAmp = 0; this.quiverTime = 0; this.age = 0;
    this.trail = [];
  }

  step(dt, characters, onEvent) {
    this.age += dt;
    if (this.stuck) {
      if (this.quiverAmp > 0.001) { this.quiverTime += dt * 44; this.quiverAmp *= Math.pow(0.05, dt); }
      else this.quiverAmp = 0;
      if (this.stuckMode === 'LIMB' && this.stickRef) {
        const { a, b, t, localAngle, embedDepth } = this.stickRef;
        this.angle = Math.atan2(b.y - a.y, b.x - a.x) + localAngle;
        this.x = lerp(a.x, b.x, t) - Math.cos(this.angle) * embedDepth;
        this.y = lerp(a.y, b.y, t) - Math.sin(this.angle) * embedDepth;
      }
      return;
    }

    const prevX = this.x, prevY = this.y;
    this.vy += CONFIG.gravity * this.type.gravityScale * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.angle = Math.atan2(this.vy, this.vx);
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 10) this.trail.shift();

    let earliest = null;
    for (const ch of characters) {
      if (ch.team === this.owner.team) continue;
      const h = ch.nodes.head;
      const headHit = segmentVsCircle(prevX, prevY, this.x, this.y, h.x, h.y, h.radius + 3.5);
      if (headHit && (!earliest || headHit.u < earliest.u)) {
        earliest = { kind: 'CHAR', char: ch, zone: 'HEAD', u: headHit.u, x: headHit.x, y: headHit.y, a: ch.nodes.chest, b: ch.nodes.head, t: 0.96 };
      }
      for (const cap of ch.hitCapsules) {
        const res = segmentToSegmentDist(prevX, prevY, this.x, this.y, cap.a.x, cap.a.y, cap.b.x, cap.b.y);
        if (res.dist <= cap.r + 2.2 && (!earliest || res.u < earliest.u)) {
          earliest = { kind: 'CHAR', char: ch, zone: cap.zone, u: res.u, x: res.x, y: res.y, a: cap.a, b: cap.b, t: res.t };
        }
      }
    }

    if (this.y >= GROUND_Y && prevY <= GROUND_Y + 4) {
      const u = Math.abs(this.y - prevY) > 1e-6 ? clamp((GROUND_Y - prevY) / (this.y - prevY), 0, 1) : 1;
      if (!earliest || u < earliest.u) earliest = { kind: 'WORLD', u, x: lerp(prevX, this.x, u), y: GROUND_Y, surface: 'ground' };
    }
    if (this.x <= WALL_LEFT) {
      const u = clamp((WALL_LEFT - prevX) / (this.x - prevX || -1), 0, 1);
      if (!earliest || u < earliest.u) earliest = { kind: 'WORLD', u, x: WALL_LEFT, y: lerp(prevY, this.y, u), surface: 'wall' };
    } else if (this.x >= WALL_RIGHT) {
      const u = clamp((WALL_RIGHT - prevX) / (this.x - prevX || 1), 0, 1);
      if (!earliest || u < earliest.u) earliest = { kind: 'WORLD', u, x: WALL_RIGHT, y: lerp(prevY, this.y, u), surface: 'wall' };
    }
    for (const ob of GAME_STATE.obstacles) {
      const hit = segmentVsRect(prevX, prevY, this.x, this.y, ob.x, ob.y, ob.w, ob.h);
      if (hit && (!earliest || hit.u < earliest.u)) earliest = { kind: 'WORLD', u: hit.u, x: hit.x, y: hit.y, surface: ob.kind };
    }

    if (earliest) {
      this.stuck = true;
      this.x = earliest.x; this.y = earliest.y;
      if (earliest.kind === 'CHAR') {
        const boneAngle = Math.atan2(earliest.b.y - earliest.a.y, earliest.b.x - earliest.a.x);
        this.stuckMode = 'LIMB';
        this.stickRef = { a: earliest.a, b: earliest.b, t: earliest.t, localAngle: normalizeAngle(this.angle - boneAngle), embedDepth: -12 };
        this.quiverAmp = 0.22;
        earliest.char.takeHit(earliest.zone, this.vx, this.vy, earliest.x, earliest.y, this.type, onEvent, this.owner.damageMult);
      } else {
        this.stuckMode = 'WORLD';
        this.quiverAmp = 0.16;
        SFX.playWoodStick();
        if (onEvent) onEvent({ type: 'worldHit', x: earliest.x, y: earliest.y, surface: earliest.surface });
      }
    }
  }

  draw(ctx, isDark, fadeAlpha = 1) {
    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    const ws = this.type.widthScale || 1.0;

    if (!this.stuck && this.trail.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < this.trail.length; i++) {
        if (i === 0) ctx.moveTo(this.trail[i].x, this.trail[i].y);
        else ctx.lineTo(this.trail[i].x, this.trail[i].y);
      }
      ctx.strokeStyle = isDark ? 'rgba(226,232,240,0.28)' : 'rgba(15,23,42,0.18)';
      ctx.lineWidth = 2 * ws; ctx.lineCap = 'round'; ctx.stroke();
    }

    const len = this.type.length;
    const ang = this.angle + Math.sin(this.quiverTime) * this.quiverAmp;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const nx = -sin, ny = cos;
    const tailX = this.x - cos * len, tailY = this.y - sin * len;

    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4 * ws;
    ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(this.x, this.y); ctx.stroke();
    ctx.strokeStyle = this.type.shaftColor; ctx.lineWidth = 2.2 * ws;
    ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(this.x, this.y); ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(this.x + cos * 6 * ws, this.y + sin * 6 * ws);
    ctx.lineTo(this.x - cos * 4 * ws + nx * 3.8 * ws, this.y - sin * 4 * ws + ny * 3.8 * ws);
    ctx.lineTo(this.x - cos * 4 * ws - nx * 3.8 * ws, this.y - sin * 4 * ws - ny * 3.8 * ws);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = this.owner.palette.accent; ctx.lineWidth = 2.2 * ws;
    ctx.beginPath();
    ctx.moveTo(tailX + cos * 7 * ws, tailY + sin * 7 * ws); ctx.lineTo(tailX - cos * 1 * ws + nx * 4.5 * ws, tailY - sin * 1 * ws + ny * 4.5 * ws);
    ctx.moveTo(tailX + cos * 7 * ws, tailY + sin * 7 * ws); ctx.lineTo(tailX - cos * 1 * ws - nx * 4.5 * ws, tailY - sin * 1 * ws - ny * 4.5 * ws);
    ctx.stroke();
    ctx.restore();
  }
}
