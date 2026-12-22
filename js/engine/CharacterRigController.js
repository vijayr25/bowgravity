// =============================================================================
// 2D ACTIVE-RAGDOLL CHARACTER RIG CONTROLLER
// =============================================================================
import {
  CONFIG, GROUND_Y, WALL_LEFT, WALL_RIGHT, SOLVER_ITERS, GAME_STATE,
  clamp, lerp, dist, normalizeAngle
} from '../config.js';
import { getTeamMoveBounds } from '../maps/index.js';
import { SFX } from '../audio.js';

export class CharacterRigController {
  constructor(options) {
    this.id = options.id;
    this.name = options.name;
    this.layer = options.layer;
    this.team = options.team;
    this.facing = options.facing;
    this.spawnX = options.spawnX;
    this.anchorX = options.spawnX;
    this.groundY = GROUND_Y;
    this.targetGroundY = GROUND_Y;
    this.palette = options.palette;
    this.headStyle = options.headStyle || 'classic';

    this.scale = options.scale || 1.0;
    this.maxHealth = options.maxHealth || CONFIG.maxHealth;
    this.hasBow = options.hasBow !== undefined ? options.hasBow : true;
    this.isZombie = !!options.isZombie;
    this.isGiant = !!options.isGiant;
    this.knockbackResist = options.knockbackResist !== undefined ? options.knockbackResist : 1.0;
    this.allowObstacleCross = !!options.allowObstacleCross;
    this.damageMult = options.damageMult !== undefined ? options.damageMult : 1.0;
    this.lungeTimer = 0;

    this.state = 'STANDING';
    this.stateTimer = 0;
    this.balanceWeight = 1.0;
    this.stiffnessWeight = 1.0;
    this.health = this.maxHealth;
    this.displayHealth = this.maxHealth;
    this.flashTimer = 0;
    this.breathPhase = Math.random() * Math.PI * 2;
    this.moveInput = 0;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.walkSpeed = options.walkSpeed || 165;
    this.lastStepSign = 1;

    this.aimAngle = this.facing === 1 ? -0.18 : Math.PI + 0.18;
    this.drawPower = 0;
    this.isAiming = false;

    const sc = this.scale;
    this.lens = {
      torso: 28 * sc,
      neck: 18 * sc,
      upperArm: 19 * sc,
      lowerArm: 19 * sc,
      upperLeg: 24 * sc,
      lowerLeg: 24 * sc
    };

    this.nodes = {};
    this.nodeList = [];
    this.bones = [];
    this.scarf = [];
    this.hitCapsules = [];

    this.buildRig(this.spawnX, this.groundY);
  }

  applyCharacterDef(def) {
    if (!def) return;
    this.name = def.name;
    this.palette = def.palette;
    this.headStyle = def.headStyle || 'classic';
    this.maxHealth = def.stats.maxHealth;
    this.walkSpeed = def.stats.walkSpeed;
    this.damageMult = def.stats.damageMult;
    this.knockbackResist = def.stats.knockbackResist;
  }

  makeNode(name, x, y, radius, mass, zone, friction = 0.85) {
    const n = { name, x, y, ox: x, oy: y, radius, mass, invMass: 1 / mass, zone, friction, grounded: false };
    this.nodes[name] = n;
    this.nodeList.push(n);
    return n;
  }

  addBone(aName, bName, length, stiffMult = 1.0) {
    this.bones.push({ a: this.nodes[aName], b: this.nodes[bName], length, stiffMult });
  }

  buildRig(centerX, groundY) {
    this.nodes = {};
    this.nodeList = [];
    this.bones = [];
    this.scarf = [];
    this.anchorX = centerX;
    this.targetGroundY = groundY;

    const f = this.facing;
    const sc = this.scale;
    const mSc = sc * sc;
    const footY = groundY - 6 * sc;
    const pelvisY = footY - 45 * sc;
    const chestY = pelvisY - this.lens.torso;
    const headY = chestY - this.lens.neck;

    this.makeNode('pelvis', centerX, pelvisY, 9 * sc, 2.8 * mSc, 'TORSO', 0.88);
    this.makeNode('chest', centerX, chestY, 10 * sc, 2.5 * mSc, 'TORSO', 0.88);
    this.makeNode('head', centerX, headY, 13 * sc, 1.35 * mSc, 'HEAD', 0.82);

    this.makeNode('elbowL', centerX + f * 17 * sc, chestY + 6 * sc, 5.5 * sc, 0.7 * mSc, 'ARM', 0.8);
    this.makeNode('handL', centerX + f * 33 * sc, chestY + 2 * sc, 5.5 * sc, 0.65 * mSc, 'ARM', 0.8);

    this.makeNode('elbowR', centerX - f * 13 * sc, chestY + 10 * sc, 5.5 * sc, 0.7 * mSc, 'ARM', 0.8);
    this.makeNode('handR', centerX + f * 4 * sc, chestY + 12 * sc, 5.5 * sc, 0.65 * mSc, 'ARM', 0.8);

    this.makeNode('kneeL', centerX - f * 9 * sc, footY - 23 * sc, 6.5 * sc, 1.1 * mSc, 'LEG', 0.86);
    this.makeNode('footL', centerX - f * 15 * sc, footY, 6 * sc, 1.65 * mSc, 'LEG', 0.96);

    this.makeNode('kneeR', centerX + f * 10 * sc, footY - 23 * sc, 6.5 * sc, 1.1 * mSc, 'LEG', 0.86);
    this.makeNode('footR', centerX + f * 15 * sc, footY, 6 * sc, 1.65 * mSc, 'LEG', 0.96);

    this.addBone('pelvis', 'chest', this.lens.torso, 1.0);
    this.addBone('chest', 'head', this.lens.neck, 1.0);
    this.addBone('chest', 'elbowL', this.lens.upperArm, 0.95);
    this.addBone('elbowL', 'handL', this.lens.lowerArm, 0.95);
    this.addBone('chest', 'elbowR', this.lens.upperArm, 0.95);
    this.addBone('elbowR', 'handR', this.lens.lowerArm, 0.95);
    this.addBone('pelvis', 'kneeL', this.lens.upperLeg, 1.0);
    this.addBone('kneeL', 'footL', this.lens.lowerLeg, 1.0);
    this.addBone('pelvis', 'kneeR', this.lens.upperLeg, 1.0);
    this.addBone('kneeR', 'footR', this.lens.lowerLeg, 1.0);

    this.hitCapsules = [
      { a: this.nodes.pelvis, b: this.nodes.chest, r: 12.5 * sc, zone: 'TORSO' },
      { a: this.nodes.chest, b: this.nodes.elbowL, r: 7 * sc, zone: 'ARM' },
      { a: this.nodes.elbowL, b: this.nodes.handL, r: 6.5 * sc, zone: 'ARM' },
      { a: this.nodes.chest, b: this.nodes.elbowR, r: 7 * sc, zone: 'ARM' },
      { a: this.nodes.elbowR, b: this.nodes.handR, r: 6.5 * sc, zone: 'ARM' },
      { a: this.nodes.pelvis, b: this.nodes.kneeL, r: 8 * sc, zone: 'LEG' },
      { a: this.nodes.kneeL, b: this.nodes.footL, r: 7.5 * sc, zone: 'LEG' },
      { a: this.nodes.pelvis, b: this.nodes.kneeR, r: 8 * sc, zone: 'LEG' },
      { a: this.nodes.kneeR, b: this.nodes.footR, r: 7.5 * sc, zone: 'LEG' }
    ];

    const scarfSeg = 9 * sc;
    for (let i = 0; i < 5; i++) {
      const sx = centerX - f * (i * scarfSeg);
      const sy = chestY - 2 * sc + i * 2 * sc;
      this.scarf.push({ x: sx, y: sy, ox: sx, oy: sy, segLen: scarfSeg });
    }

    this.state = 'STANDING';
    this.stateTimer = 0;
    this.balanceWeight = 1.0;
    this.stiffnessWeight = 1.0;
    this.health = this.maxHealth;
    this.displayHealth = this.maxHealth;
    this.flashTimer = 0;
    this.drawPower = 0;
    this.isAiming = false;
    this.lungeTimer = 0;
    this.aimAngle = this.facing === 1 ? -0.18 : Math.PI + 0.18;
  }

  pullToward(node, tx, ty, strength, dt) {
    const dx = tx - node.x;
    const dy = ty - node.y;
    const vx = node.x - node.ox;
    const vy = node.y - node.oy;
    const k = clamp(strength * dt * dt, 0, 0.34);
    const dampingTerm = 0.22 * clamp(strength / 90, 0, 1);
    node.x += dx * k - vx * dampingTerm;
    node.y += dy * k - vy * dampingTerm;
  }

  applyImpulse(node, ix, iy) {
    const maxImp = 26;
    const mag = Math.hypot(ix, iy);
    if (mag > maxImp) { const s = maxImp / mag; ix *= s; iy *= s; }
    node.ox -= ix * node.invMass;
    node.oy -= iy * node.invMass;
  }

  findClosestNode(x, y) {
    let best = this.nodes.chest;
    let bestD = Infinity;
    for (const n of this.nodeList) {
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  takeHit(zone, arrowVx, arrowVy, impactX, impactY, arrowType, onEvent, attackerDmgMult = 1.0) {
    if (this.state === 'KO') {
      const node = this.findClosestNode(impactX, impactY);
      const speed = Math.max(200, Math.hypot(arrowVx, arrowVy));
      const s = (arrowType.baseKnockback * CONFIG.knockbackForce * 0.008) / speed;
      this.applyImpulse(node, arrowVx * s, arrowVy * s - 2.0);
      return { damage: 0, zone, ko: false };
    }

    let dmgMult = arrowType.limbMultiplier;
    let kbMult = arrowType.limbKnockbackMult;
    if (zone === 'HEAD') { dmgMult = arrowType.headMultiplier; kbMult = arrowType.headKnockbackMult; }
    else if (zone === 'TORSO') { dmgMult = arrowType.torsoMultiplier; kbMult = arrowType.torsoKnockbackMult; }

    const damage = Math.max(1, Math.round(arrowType.baseDamage * dmgMult * attackerDmgMult));
    this.health = Math.max(0, this.health - damage);
    this.flashTimer = 0.16;

    const dirLen = Math.max(1, Math.hypot(arrowVx, arrowVy));
    const dirX = arrowVx / dirLen;
    const dirY = arrowVy / dirLen;
    const speedFactor = clamp(dirLen / CONFIG.arrowMaxSpeed, 0.45, 1.25);
    const kbMag = arrowType.baseKnockback * kbMult * CONFIG.knockbackForce * speedFactor * 0.052 * (this.isGiant ? 2.4 : 1.0) * this.knockbackResist;

    const hitNode = this.findClosestNode(impactX, impactY);
    this.applyImpulse(hitNode, dirX * kbMag, dirY * kbMag - kbMag * 0.28);
    if (hitNode !== this.nodes.chest) {
      this.applyImpulse(this.nodes.chest, dirX * kbMag * 0.45, dirY * kbMag * 0.35 - 1.2);
    }
    if (zone === 'HEAD') this.applyImpulse(this.nodes.pelvis, dirX * kbMag * 0.25, -1.8);

    const ko = this.health <= 0;
    if (ko) {
      this.state = 'KO';
      this.stateTimer = 0;
      this.balanceWeight = 0;
      this.stiffnessWeight = 0.62;
      this.isAiming = false;
      this.drawPower = 0;
    } else if (this.isGiant && zone !== 'HEAD') {
      this.stateTimer = Math.max(0, this.stateTimer - 0.1);
    } else {
      this.state = 'KNOCKBACK';
      this.stateTimer = 0;
      this.balanceWeight = this.isGiant ? 0.38 : (zone === 'HEAD' ? 0.04 : zone === 'TORSO' ? 0.12 : 0.34);
      this.stiffnessWeight = this.isGiant ? 0.85 : (zone === 'HEAD' ? 0.72 : 0.80);
      if (zone !== 'ARM' || Math.random() < 0.5) {
        this.isAiming = false;
        this.drawPower = 0;
      }
    }

    if (onEvent) onEvent({ type: 'hit', char: this, zone, damage, ko, x: impactX, y: impactY });
    return { damage, zone, ko };
  }

  updateStateMachine(dt) {
    this.breathPhase += dt * 2.8;
    this.flashTimer = Math.max(0, this.flashTimer - dt);
    this.lungeTimer = Math.max(0, this.lungeTimer - dt);
    this.displayHealth = lerp(this.displayHealth, this.health, clamp(dt * 4.5, 0, 1));

    if (this.state !== 'KO' && this.state !== 'KNOCKBACK' && Math.abs(this.moveInput) > 0.04) {
      const speedMult = this.state === 'AIMING' ? 0.68 : this.state === 'RECOVERING' ? 0.45 : 1.0;
      const prevX = this.anchorX;
      if (this.allowObstacleCross) {
        this.anchorX = clamp(this.anchorX + this.moveInput * this.walkSpeed * speedMult * dt, WALL_LEFT + 44, WALL_RIGHT - 44);
      } else {
        const bounds = getTeamMoveBounds(this.team, this.isGiant ? 66 : 42);
        this.anchorX = clamp(this.anchorX + this.moveInput * this.walkSpeed * speedMult * dt, bounds.minX, bounds.maxX);
      }
      if (Math.abs(this.anchorX - prevX) > 0.05) {
        this.walkPhase += dt * (this.isZombie ? 8.5 : 7.5 + 4.5 * Math.abs(this.moveInput)) * speedMult;
        const stepSign = Math.sin(this.walkPhase) >= 0 ? 1 : -1;
        if (stepSign !== this.lastStepSign && this.balanceWeight > 0.5 && !this.isZombie) {
          this.lastStepSign = stepSign;
          SFX.playFootstep();
        }
      }
    }

    if (this.allowObstacleCross) {
      let surfY = GROUND_Y;
      for (const ob of GAME_STATE.obstacles) {
        if (ob.y + ob.h > GROUND_Y - 120 && this.anchorX >= ob.x - 18 && this.anchorX <= ob.x + ob.w + 18) {
          surfY = Math.min(surfY, ob.y);
        }
      }
      this.targetGroundY = lerp(this.targetGroundY, surfY, clamp(dt * 12, 0, 1));
    } else {
      this.targetGroundY = GROUND_Y;
    }

    if (this.state === 'KO') {
      this.balanceWeight = 0;
      this.stiffnessWeight = lerp(this.stiffnessWeight, 0.65, dt * 2);
      return;
    }

    this.stateTimer += dt;
    if (this.state === 'KNOCKBACK') {
      const delay = (this.isGiant ? 0.55 : CONFIG.recoveryDelay) * (this.health < this.maxHealth * 0.35 ? 1.12 : 1.0);
      if (this.stateTimer >= delay) {
        this.state = 'RECOVERING';
        this.stateTimer = 0;
        if (this.allowObstacleCross) {
          this.anchorX = clamp(this.nodes.pelvis.x, WALL_LEFT + 54, WALL_RIGHT - 54);
        } else {
          const recBounds = getTeamMoveBounds(this.team, this.isGiant ? 72 : 54);
          this.anchorX = clamp(this.nodes.pelvis.x, recBounds.minX, recBounds.maxX);
        }
      }
    } else if (this.state === 'RECOVERING') {
      const p = clamp(this.stateTimer / CONFIG.recoveryDuration, 0, 1);
      const ease = 1 - Math.pow(1 - p, 2);
      this.balanceWeight = lerp(0.15, 1.0, ease);
      this.stiffnessWeight = lerp(0.76, 1.0, ease);
      if (p >= 1) {
        this.state = this.isAiming ? 'AIMING' : 'STANDING';
        this.stateTimer = 0;
        this.balanceWeight = 1.0;
        this.stiffnessWeight = 1.0;
      }
    } else {
      this.balanceWeight = lerp(this.balanceWeight, 1.0, clamp(dt * 8, 0, 1));
      this.stiffnessWeight = lerp(this.stiffnessWeight, 1.0, clamp(dt * 8, 0, 1));
      this.state = this.isAiming ? 'AIMING' : 'STANDING';
    }
  }

  stepPhysics(dt, windX) {
    const grav = CONFIG.gravity;
    const damp = CONFIG.damping;
    const maxVel = 30;
    const sc = this.scale;

    for (const n of this.nodeList) {
      let vx = (n.x - n.ox) * damp;
      let vy = (n.y - n.oy) * damp;
      if (n.grounded) vx *= n.friction;
      const vMag = Math.hypot(vx, vy);
      if (vMag > maxVel) { const s = maxVel / vMag; vx *= s; vy *= s; }
      n.ox = n.x; n.oy = n.y;
      n.x += vx; n.y += vy + grav * dt * dt;
      n.grounded = false;
    }

    if (this.balanceWeight > 0.01) {
      const bw = this.balanceWeight * CONFIG.balanceForce;
      const f = this.facing;
      const breath = Math.sin(this.breathPhase) * 2.8 * sc;
      const { pelvis, chest, head, elbowL, handL, elbowR, handR, kneeL, footL, kneeR, footR } = this.nodes;

      const footY = this.targetGroundY - 6 * sc;
      const isMoving = Math.abs(this.moveInput) > 0.04;
      const walkAmt = isMoving ? clamp(Math.abs(this.moveInput), 0, 1) : 0;
      const sSin = Math.sin(this.walkPhase);
      const sCos = Math.cos(this.walkPhase);
      const strideW = 19 * sc * walkAmt;
      const liftH = 22 * sc * walkAmt;

      const footLOffX = -f * 17 * sc + sSin * strideW * Math.sign(this.moveInput || f);
      const footROffX = f * 17 * sc - sSin * strideW * Math.sign(this.moveInput || f);
      this.pullToward(footL, this.anchorX + footLOffX, footY - Math.max(0, sCos) * liftH, (isMoving ? 155 : 96) * bw, dt);
      this.pullToward(footR, this.anchorX + footROffX, footY - Math.max(0, -sCos) * liftH, (isMoving ? 155 : 96) * bw, dt);

      const kneeLOffX = -f * 6 * sc + sSin * strideW * 0.72 * Math.sign(this.moveInput || f);
      const kneeROffX = f * 11 * sc - sSin * strideW * 0.72 * Math.sign(this.moveInput || f);
      this.pullToward(kneeL, this.anchorX + kneeLOffX, footY - 23 * sc - Math.max(0, sCos) * 11 * sc * walkAmt, 62 * bw, dt);
      this.pullToward(kneeR, this.anchorX + kneeROffX, footY - 23 * sc - Math.max(0, -sCos) * 11 * sc * walkAmt, 62 * bw, dt);

      const walkBob = isMoving ? Math.abs(sCos) * -4.2 * sc * walkAmt : 0;
      const standPelvisY = footY - 46 * sc + breath * 0.4 + walkBob;
      const leanBack = (this.isAiming ? -f * (5 + this.drawPower * 7) * sc : 0) + this.moveInput * 8.5 * sc + (this.isZombie ? f * 9 : 0);

      this.pullToward(pelvis, this.anchorX + leanBack * 0.35, standPelvisY, 130 * bw, dt);
      this.pullToward(chest, this.anchorX + leanBack, standPelvisY - this.lens.torso + breath * 0.75, 138 * bw, dt);
      this.pullToward(head, chest.x + (this.isAiming ? Math.cos(this.aimAngle) * 3 * sc : f * (this.isZombie ? 5 : 1.5) * sc),
        chest.y - this.lens.neck + (this.isAiming ? Math.sin(this.aimAngle) * 2.5 * sc : (this.isZombie ? 2 : 0)), 105 * bw, dt);

      if (this.isZombie) {
        const wobble = Math.sin(this.walkPhase * 0.85) * 6;
        const lunge = this.lungeTimer > 0 ? 18 : 0;
        this.pullToward(elbowL, chest.x + f * (18 + lunge * 0.5), chest.y - 3 + wobble * 0.6, 85 * bw, dt);
        this.pullToward(handL, chest.x + f * (36 + lunge), chest.y - 5 + wobble, 105 * bw, dt);
        this.pullToward(elbowR, chest.x + f * (16 + lunge * 0.5), chest.y + 7 - wobble * 0.6, 85 * bw, dt);
        this.pullToward(handR, chest.x + f * (33 + lunge), chest.y + 8 - wobble, 105 * bw, dt);
      } else if (this.isAiming) {
        const ax = Math.cos(this.aimAngle), ay = Math.sin(this.aimAngle);
        const reach = 35 * sc;
        this.pullToward(elbowL, chest.x + ax * 18 * sc - ay * f * 4 * sc, chest.y + ay * 18 * sc + ax * f * 4 * sc, 145 * bw, dt);
        this.pullToward(handL, chest.x + ax * reach, chest.y + ay * reach, 190 * bw, dt);
        const pullBack = lerp(6 * sc, 30 * sc, this.drawPower);
        const perpX = -ay * f, perpY = ax * f;
        this.pullToward(elbowR, chest.x - ax * (10 * sc + pullBack * 0.45) - perpX * 8 * sc, chest.y - ay * (10 * sc + pullBack * 0.45) - perpY * 8 * sc + 3 * sc, 125 * bw, dt);
        this.pullToward(handR, chest.x + ax * (reach - pullBack - 8 * sc), chest.y + ay * (reach - pullBack - 8 * sc), 175 * bw, dt);
      } else {
        this.pullToward(elbowL, chest.x + f * 17 * sc, chest.y + 8 * sc + breath * 0.4, 58 * bw, dt);
        this.pullToward(handL, chest.x + f * 30 * sc, chest.y + 4 * sc + breath * 0.5, 65 * bw, dt);
        this.pullToward(elbowR, chest.x - f * 13 * sc, chest.y + 11 * sc, 52 * bw, dt);
        this.pullToward(handR, chest.x + f * 4 * sc, chest.y + 13 * sc, 55 * bw, dt);
      }
    }

    const stiffBase = CONFIG.jointStiffness * this.stiffnessWeight;
    for (let it = 0; it < SOLVER_ITERS; it++) {
      for (const b of this.bones) {
        const dx = b.b.x - b.a.x, dy = b.b.y - b.a.y;
        const d = Math.hypot(dx, dy);
        if (d < 1e-6) continue;
        const diff = (d - b.length) / d;
        const invSum = b.a.invMass + b.b.invMass;
        const st = clamp(stiffBase * b.stiffMult, 0.25, 1.0);
        b.a.x += dx * diff * st * (b.a.invMass / invSum);
        b.a.y += dy * diff * st * (b.a.invMass / invSum);
        b.b.x -= dx * diff * st * (b.b.invMass / invSum);
        b.b.y -= dy * diff * st * (b.b.invMass / invSum);
      }
      this.enforceAngleLimit(this.nodes.pelvis, this.nodes.chest, this.nodes.head, 0.92);
      if (this.balanceWeight >= 0.25) {
        const f = this.facing;
        for (const [k, ft] of [[this.nodes.kneeL, this.nodes.footL], [this.nodes.kneeR, this.nodes.footR]]) {
          const midX = (this.nodes.pelvis.x + ft.x) * 0.5;
          const bias = (k.x - midX) * f;
          if (bias < -4 * sc) k.x += f * (-4 * sc - bias) * 0.25;
        }
      }
      for (const n of this.nodeList) this.collideNodeWithWorld(n);
    }

    const neckX = this.nodes.chest.x - this.facing * 4 * sc;
    const neckY = this.nodes.chest.y - 5 * sc;
    this.scarf[0].x = neckX; this.scarf[0].y = neckY;
    for (let i = 1; i < this.scarf.length; i++) {
      const p = this.scarf[i];
      const vx = (p.x - p.ox) * 0.94, vy = (p.y - p.oy) * 0.94;
      p.ox = p.x; p.oy = p.y;
      p.x += vx + (-this.facing * 55 + windX + Math.sin(this.breathPhase * 2.2 - i * 1.1) * 18) * dt * dt;
      p.y += vy + (grav * 0.22) * dt * dt;
    }
    for (let it = 0; it < 3; it++) {
      this.scarf[0].x = neckX; this.scarf[0].y = neckY;
      for (let i = 1; i < this.scarf.length; i++) {
        const a = this.scarf[i - 1], b = this.scarf[i];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const diff = (d - b.segLen) / d;
        b.x -= dx * diff; b.y -= dy * diff;
        if (b.y > this.groundY - 2) b.y = this.groundY - 2;
      }
    }
  }

  enforceAngleLimit(a, b, c, maxRad) {
    const pAng = Math.atan2(b.y - a.y, b.x - a.x);
    const cAng = Math.atan2(c.y - b.y, c.x - b.x);
    const delta = normalizeAngle(cAng - pAng);
    if (Math.abs(delta) > maxRad) {
      const target = pAng + Math.sign(delta) * maxRad;
      const len = dist(b.x, b.y, c.x, c.y);
      c.x = lerp(c.x, b.x + Math.cos(target) * len, 0.35);
      c.y = lerp(c.y, b.y + Math.sin(target) * len, 0.35);
    }
  }

  collideNodeWithWorld(n) {
    const r = n.radius;
    if (n.y + r > this.groundY) { n.y = this.groundY - r; n.grounded = true; }
    if (n.y - r < 16) n.y = 16 + r;
    if (n.x - r < WALL_LEFT) n.x = WALL_LEFT + r;
    if (n.x + r > WALL_RIGHT) n.x = WALL_RIGHT - r;

    for (const ob of GAME_STATE.obstacles) {
      const cx = clamp(n.x, ob.x, ob.x + ob.w);
      const cy = clamp(n.y, ob.y, ob.y + ob.h);
      const dx = n.x - cx, dy = n.y - cy, dSq = dx * dx + dy * dy;
      if (dSq < r * r) {
        const d = Math.sqrt(dSq);
        if (d > 1e-5) {
          const push = r - d;
          n.x += (dx / d) * push; n.y += (dy / d) * push;
          if (dy / d < -0.6) n.grounded = true;
        } else {
          const m = Math.min(n.x - ob.x, ob.x + ob.w - n.x, n.y - ob.y, ob.y + ob.h - n.y);
          if (m === n.y - ob.y) { n.y = ob.y - r; n.grounded = true; }
          else if (m === ob.y + ob.h - n.y) n.y = ob.y + ob.h + r;
          else if (m === n.x - ob.x) n.x = ob.x - r;
          else n.x = ob.x + ob.w + r;
        }
      }
    }
  }

  getBowOrigin() { return { x: this.nodes.handL.x, y: this.nodes.handL.y }; }
  getLaunchSpeed(power) { return lerp(CONFIG.arrowMinSpeed, CONFIG.arrowMaxSpeed, clamp(power, 0, 1)); }
}
