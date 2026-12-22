// =============================================================================
// CHARACTER, ZOMBIE, GIANT, PORTRAIT & HUD RENDERER
// =============================================================================
import { GROUND_Y, WALL_LEFT, WALL_RIGHT, clamp, lerp } from '../config.js';

export function drawShadow(ctx, ch) {
  const h = clamp(GROUND_Y - ch.nodes.pelvis.y, 0, 260);
  const scale = clamp(1 - h / 320, 0.35, 1) * ch.scale;
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.28)';
  ctx.beginPath();
  ctx.ellipse(ch.nodes.pelvis.x, GROUND_Y + 1, 34 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBoot(ctx, x, y, facing, accent, sc = 1.0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.roundRect(facing === 1 ? -5 : -10, -3.5, 15, 8.5, 3); ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(facing === 1 ? 4 : -8, -1, 4, 2.2);
  ctx.restore();
}

export function drawCharacterHead(ctx, ch, f, sc, flash, headRadius) {
  const pal = ch.palette;
  if (ch.isZombie) {
    ctx.fillStyle = flash ? '#ffffff' : '#65a30d';
    ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, headRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3f6212';
    ctx.beginPath(); ctx.arc(0, -4, headRadius - 1, Math.PI, 0); ctx.fill();
    if (ch.state === 'KO') {
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(f * 5 - 3, -4); ctx.lineTo(f * 5 + 3, 2);
      ctx.moveTo(f * 5 + 3, -4); ctx.lineTo(f * 5 - 3, 2); ctx.stroke();
    } else {
      ctx.fillStyle = '#d9f99d'; ctx.beginPath(); ctx.arc(f * 5.2, -2, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(f * 6.0, -2, 1.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#1a2e05'; ctx.fillRect(f === 1 ? 1 : -10, 4, 9, 4.5);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(f === 1 ? 2.5 : -8.5, 4.2, 2, 2);
    ctx.fillRect(f === 1 ? 6 : -5, 4.2, 2, 2);
    return;
  }

  // Unique headgear styles per playable character or Giant Boss!
  if (ch.isGiant) {
    ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-4, -15); ctx.lineTo(-14, -36); ctx.lineTo(6, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -14); ctx.lineTo(22, -32); ctx.lineTo(14, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (ch.headStyle === 'crest') {
    ctx.fillStyle = pal.accent; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(f * 4, -10); ctx.lineTo(f * 14, -16); ctx.lineTo(f * 9, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (ch.headStyle === 'heavy') {
    ctx.fillStyle = pal.vestTrim; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-9, -17, 18, 7, 3); ctx.fill(); ctx.stroke();
  } else if (ch.headStyle === 'hood') {
    ctx.fillStyle = pal.vest; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-f * 18, -6); ctx.lineTo(-f * 3, -15); ctx.lineTo(f * 4, -9); ctx.lineTo(-f * 10, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  ctx.fillStyle = flash ? '#ffffff' : pal.helmet;
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3 * sc;
  ctx.beginPath(); ctx.arc(0, 0, headRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.fillStyle = pal.helmetLight;
  ctx.beginPath(); ctx.ellipse(-f * 2 * sc, -6 * sc, 6.5 * sc, 3 * sc, -f * 0.35, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = pal.visor;
  ctx.beginPath(); ctx.roundRect((f === 1 ? 1 : -11.5) * sc, -4 * sc, 10.5 * sc, 7.5 * sc, 3 * sc); ctx.fill();

  if (ch.state === 'KO') {
    ctx.strokeStyle = '#f87171'; ctx.lineWidth = 1.6 * sc;
    const ex = (f === 1 ? 6 : -6) * sc;
    ctx.beginPath(); ctx.moveTo(ex - 2.2 * sc, -2.2 * sc); ctx.lineTo(ex + 2.2 * sc, 1.8 * sc);
    ctx.moveTo(ex + 2.2 * sc, -2.2 * sc); ctx.lineTo(ex - 2.2 * sc, 1.8 * sc); ctx.stroke();
  } else {
    ctx.fillStyle = ch.isGiant ? '#fbbf24' : (ch.state === 'KNOCKBACK' ? '#fbbf24' : '#f8fafc');
    ctx.fillRect((f === 1 ? 5 : -8.5) * sc, -1.8 * sc, 3.5 * sc, 2.2 * sc);
  }
}

export function drawCharacter(ctx, ch) {
  const { pelvis, chest, head, elbowL, handL, elbowR, handR, kneeL, footL, kneeR, footR } = ch.nodes;
  const f = ch.facing, sc = ch.scale, pal = ch.palette, flash = ch.flashTimer > 0;
  const limbColor = flash ? '#ffffff' : pal.limb;
  const vestColor = flash ? '#ffffff' : pal.vest;

  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  if (!ch.isZombie && ch.scarf.length > 1) {
    ctx.beginPath(); ctx.moveTo(ch.scarf[0].x, ch.scarf[0].y);
    for (let i = 1; i < ch.scarf.length; i++) ctx.lineTo(ch.scarf[i].x, ch.scarf[i].y);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 10 * sc; ctx.stroke();
    ctx.strokeStyle = flash ? '#fff' : pal.scarf; ctx.lineWidth = 6.5 * sc; ctx.stroke();
  }

  if (ch.hasBow) {
    const torsoAng = Math.atan2(chest.y - pelvis.y, chest.x - pelvis.x);
    ctx.save();
    ctx.translate(chest.x - f * 10 * sc, chest.y + 4 * sc);
    ctx.rotate(torsoAng + Math.PI * 0.5 - f * 0.35);
    ctx.fillStyle = '#451a03'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2 * sc;
    ctx.fillRect(-5 * sc, -14 * sc, 10 * sc, 26 * sc); ctx.strokeRect(-5 * sc, -14 * sc, 10 * sc, 26 * sc);
    ctx.strokeStyle = pal.accent; ctx.lineWidth = 2.2 * sc;
    ctx.beginPath();
    ctx.moveTo(-2 * sc, -14 * sc); ctx.lineTo(-4 * sc, -22 * sc);
    ctx.moveTo(2 * sc, -14 * sc); ctx.lineTo(3 * sc, -23 * sc);
    ctx.stroke(); ctx.restore();
  }

  const drawLimb = (a, b, w, col) => {
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = (w + 4) * sc;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w * sc;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  };

  drawLimb(pelvis, kneeL, 9.5, limbColor); drawLimb(kneeL, footL, 8.5, limbColor);
  drawBoot(ctx, footL.x, footL.y, f, pal.helmetLight, sc);
  drawLimb(chest, elbowR, 7.5, limbColor); drawLimb(elbowR, handR, 6.8, limbColor);
  drawLimb(pelvis, kneeR, 9.5, limbColor); drawLimb(kneeR, footR, 8.5, limbColor);
  drawBoot(ctx, footR.x, footR.y, f, pal.helmetLight, sc);

  ctx.fillStyle = pal.vestTrim;
  ctx.beginPath(); ctx.arc(kneeL.x + f * 1.5 * sc, kneeL.y, 2.5 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(kneeR.x + f * 1.5 * sc, kneeR.y, 2.5 * sc, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 22 * sc;
  ctx.beginPath(); ctx.moveTo(pelvis.x, pelvis.y); ctx.lineTo(chest.x, chest.y); ctx.stroke();
  ctx.strokeStyle = vestColor; ctx.lineWidth = 17 * sc;
  ctx.beginPath(); ctx.moveTo(pelvis.x, pelvis.y); ctx.lineTo(chest.x, chest.y); ctx.stroke();

  ctx.fillStyle = pal.vestTrim;
  ctx.beginPath(); ctx.arc(lerp(pelvis.x, chest.x, 0.62) + f * 2 * sc, lerp(pelvis.y, chest.y, 0.62), 3.6 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(pelvis.x, pelvis.y, 6 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(pelvis.x + f * 2 * sc, pelvis.y, 2.5 * sc, 0, Math.PI * 2); ctx.fill();

  if (ch.isGiant) {
    ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(chest.x, chest.y - 4, 15, Math.PI, 0); ctx.fill(); ctx.stroke();
  }

  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate((Math.atan2(head.y - chest.y, head.x - chest.x) + Math.PI * 0.5) * 0.7);
  drawCharacterHead(ctx, ch, f, sc, flash, head.radius);
  ctx.restore();

  drawLimb(chest, elbowL, 7.5, limbColor); drawLimb(elbowL, handL, 6.8, limbColor);
  ctx.fillStyle = ch.isZombie ? '#84cc16' : pal.accent;
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.8 * sc;
  ctx.beginPath(); ctx.arc(handL.x, handL.y, 4.4 * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(handR.x, handR.y, 4.2 * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawCharacterPortrait(ctx, charDef, w, h) {
  ctx.clearRect(0, 0, w, h);
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 4, w * 0.5, h * 0.5, w * 0.65);
  bg.addColorStop(0, charDef.dotColor + '44');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.85);
  // Scarf
  ctx.strokeStyle = charDef.palette.scarf; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -22); ctx.quadraticCurveTo(-18, -20, -24, -10); ctx.stroke();
  // Torso
  ctx.fillStyle = charDef.palette.vest; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-12, -24, 24, 28, 8); ctx.fill(); ctx.stroke();
  // Head
  ctx.translate(0, -34);
  drawCharacterHead(ctx, { palette: charDef.palette, headStyle: charDef.headStyle, isZombie: false, isGiant: false, state: 'STANDING' }, 1, 1.05, false, 14);
  ctx.restore();
}

export function drawHealthBar(ctx, ch) {
  const w = 68, h = 8;
  const x = clamp(ch.nodes.head.x - w / 2, WALL_LEFT + 8, WALL_RIGHT - w - 8);
  const y = Math.min(ch.nodes.head.y, ch.nodes.chest.y) - 34;

  ctx.save();
  ctx.font = '800 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(15,23,42,0.85)';
  ctx.strokeText(ch.name, x + w / 2, y - 5);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(ch.name, x + w / 2, y - 5);

  ctx.fillStyle = 'rgba(15,23,42,0.82)';
  ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 5); ctx.fill();

  const dispFrac = clamp(ch.displayHealth / ch.maxHealth, 0, 1);
  if (dispFrac > 0) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.roundRect(x, y, w * dispFrac, h, 3); ctx.fill();
  }
  const frac = clamp(ch.health / ch.maxHealth, 0, 1);
  if (frac > 0) {
    ctx.fillStyle = ch.team === 0 ? '#38bdf8' : (ch.isZombie ? '#84cc16' : '#fb7185');
    ctx.beginPath(); ctx.roundRect(x, y, w * frac, h, 3); ctx.fill();
  }
  ctx.restore();
}

export function drawDebugRig(ctx, ch) {
  ctx.save();
  ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 1.5;
  for (const b of ch.bones) { ctx.beginPath(); ctx.moveTo(b.a.x, b.a.y); ctx.lineTo(b.b.x, b.b.y); ctx.stroke(); }
  for (const n of ch.nodeList) {
    ctx.fillStyle = n.zone === 'HEAD' ? '#facc15' : '#22c55e';
    ctx.beginPath(); ctx.arc(n.x, n.y, n.zone === 'HEAD' ? n.radius + 3.5 : 3.2, 0, Math.PI * 2);
    if (n.zone === 'HEAD') { ctx.strokeStyle = '#facc15'; ctx.stroke(); }
    else ctx.fill();
  }
  ctx.restore();
}
