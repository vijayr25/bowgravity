// =============================================================================
// SHARED MAP & OBSTACLE RENDERER (Used by Gameplay & Map Selector Thumbnails)
// =============================================================================
import { WORLD_W, WORLD_H, GROUND_Y, WALL_LEFT, WALL_RIGHT } from '../config.js';

const SPACE_STARS = Array.from({ length: 110 }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 91.7) * 43758.5453;
  return {
    x: (s1 - Math.floor(s1)) * WORLD_W,
    y: (s2 - Math.floor(s2)) * (GROUND_Y - 40),
    r: 0.9 + (s3 - Math.floor(s3)) * 1.9,
    phase: i * 0.73
  };
});

export function renderArenaMap(ctx, map, dark, t) {
  const id = map.id;
  if (id === 'desert') drawDesertBg(ctx, dark, t);
  else if (id === 'zombie') drawZombieBg(ctx, t);
  else if (id === 'space') drawSpaceBg(ctx, t);
  else drawStadiumBg(ctx, dark);

  drawArenaFloorAndWalls(ctx, id, dark);
  for (const ob of map.obstacles) drawObstacle(ctx, ob, dark, t);

  if (id === 'desert') {
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const mx = ((i * 97 + t * (28 + (i % 4) * 9)) % (WORLD_W - 80)) + WALL_LEFT;
      const my = 180 + (i * 53) % 410 + Math.sin(t * 1.4 + i) * 14;
      ctx.fillStyle = 'rgba(254,243,199,0.28)';
      ctx.beginPath();
      ctx.arc(mx, my, 1.8 + (i % 3) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (id === 'zombie') {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 310 + t * 22 * (i % 2 ? 1 : -0.7) + 1400) % 1500) - 160;
      const fy = GROUND_Y - 12 - (i % 2) * 10;
      const fg = ctx.createRadialGradient(fx, fy, 10, fx, fy, 175);
      fg.addColorStop(0, 'rgba(74,222,128,0.16)');
      fg.addColorStop(1, 'rgba(74,222,128,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 190, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 10; i++) {
      const ex = 110 + (i * 118) % 1080 + Math.sin(t * 0.9 + i * 2) * 26;
      const ey = 260 + (i * 67) % 300 + Math.cos(t * 1.2 + i) * 18;
      const pulse = 0.45 + 0.55 * Math.sin(t * 3.1 + i * 1.7);
      ctx.fillStyle = `rgba(134,239,172,${(0.35 * pulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStadiumBg(ctx, dark) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  if (dark) {
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.55, '#1e293b');
    sky.addColorStop(1, '#334155');
  } else {
    sky.addColorStop(0, '#93c5fd');
    sky.addColorStop(0.6, '#dbeafe');
    sky.addColorStop(1, '#fef3c7');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  const glow = ctx.createRadialGradient(WORLD_W * 0.5, 230, 20, WORLD_W * 0.5, 230, 340);
  glow.addColorStop(0, dark ? 'rgba(251,146,60,0.20)' : 'rgba(255,251,235,0.85)');
  glow.addColorStop(1, 'rgba(251,146,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WORLD_W, GROUND_Y);

  ctx.fillStyle = dark ? '#162033' : '#bfdbfe';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(140, 440); ctx.lineTo(290, 515); ctx.lineTo(480, 395);
  ctx.lineTo(660, 485); ctx.lineTo(840, 385); ctx.lineTo(1030, 490);
  ctx.lineTo(1180, 425); ctx.lineTo(WORLD_W, 475); ctx.lineTo(WORLD_W, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = dark ? 'rgba(15,23,42,0.45)' : 'rgba(148,163,184,0.28)';
  for (let px = 140; px <= WORLD_W - 140; px += 200) {
    ctx.fillRect(px - 4, 210, 8, GROUND_Y - 210);
  }
}

function drawDesertBg(ctx, dark, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  if (dark) {
    sky.addColorStop(0, '#431407'); sky.addColorStop(0.5, '#9a3412');
    sky.addColorStop(0.85, '#d97706'); sky.addColorStop(1, '#fcd34d');
  } else {
    sky.addColorStop(0, '#0284c7'); sky.addColorStop(0.45, '#f59e0b');
    sky.addColorStop(0.82, '#fde68a'); sky.addColorStop(1, '#fef3c7');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  const sunX = 910, sunY = 175;
  const halo = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 240);
  halo.addColorStop(0, 'rgba(255,251,235,0.95)');
  halo.addColorStop(0.28, 'rgba(253,224,71,0.45)');
  halo.addColorStop(1, 'rgba(251,146,60,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, WORLD_W, GROUND_Y);
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath(); ctx.arc(sunX, sunY, 54, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = dark ? '#92400e' : '#eab308';
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, 465, 480, 520);
  ctx.quadraticCurveTo(790, 445, 1080, 515);
  ctx.quadraticCurveTo(1200, 495, WORLD_W, 530);
  ctx.lineTo(WORLD_W, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  const drawPyramid = (cx, baseY, halfW, height, litCol, shadeCol) => {
    ctx.fillStyle = litCol;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - height); ctx.lineTo(cx - halfW, baseY); ctx.lineTo(cx + halfW * 0.12, baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = shadeCol;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - height); ctx.lineTo(cx + halfW * 0.12, baseY); ctx.lineTo(cx + halfW, baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - height);
    ctx.lineTo(cx - halfW * 0.14, baseY - height * 0.85);
    ctx.lineTo(cx + halfW * 0.14, baseY - height * 0.85);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  };
  drawPyramid(310, GROUND_Y - 14, 210, 235, '#d97706', '#78350f');
  drawPyramid(820, GROUND_Y - 18, 250, 290, '#f59e0b', '#92400e');
  drawPyramid(1045, GROUND_Y - 10, 145, 165, '#fbbf24', '#92400e');

  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.moveTo(118, 365); ctx.lineTo(132, 340); ctx.lineTo(146, 365);
  ctx.lineTo(152, GROUND_Y); ctx.lineTo(112, GROUND_Y);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = dark ? '#b45309' : '#d97706';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(300, 528, 610, 575);
  ctx.quadraticCurveTo(960, 518, WORLD_W, 565);
  ctx.lineTo(WORLD_W, GROUND_Y);
  ctx.closePath(); ctx.fill();

  const drawPalm = (px, py, scale, sway) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 10; ctx.lineCap = 'round';
    const topX = 14 + sway * 5, topY = -98;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-8, -50, topX, topY); ctx.stroke();
    ctx.fillStyle = '#365314';
    for (const ang of [-2.6, -2.0, -1.2, -0.5, 0.25]) {
      const a = ang + sway * 0.08;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 28, topY + Math.sin(a) * 18 - 10, topX + Math.cos(a) * 52, topY + Math.sin(a) * 28 + 16);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 24, topY + Math.sin(a) * 12, topX, topY);
      ctx.fill();
    }
    ctx.restore();
  };
  drawPalm(165, GROUND_Y, 1.0, Math.sin(t * 1.4));
  drawPalm(1110, GROUND_Y, 0.9, Math.sin(t * 1.2 + 1.4));
}

function drawZombieBg(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#0f0a1e'); sky.addColorStop(0.55, '#1e1635');
  sky.addColorStop(0.88, '#193230'); sky.addColorStop(1, '#14332a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  const mx = 640, my = 185;
  const mGlow = ctx.createRadialGradient(mx, my, 40, mx, my, 270);
  mGlow.addColorStop(0, 'rgba(167,243,208,0.42)');
  mGlow.addColorStop(0.45, 'rgba(52,211,153,0.14)');
  mGlow.addColorStop(1, 'rgba(16,185,129,0)');
  ctx.fillStyle = mGlow;
  ctx.fillRect(0, 0, WORLD_W, GROUND_Y);

  ctx.fillStyle = '#d1fae5';
  ctx.beginPath(); ctx.arc(mx, my, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(16,185,129,0.18)';
  ctx.beginPath(); ctx.arc(mx - 22, my - 14, 15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 24, my + 18, 19, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 12, my - 28, 9, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = 'rgba(15,23,42,0.42)';
  ctx.beginPath(); ctx.ellipse(((t * 14 + 280) % (WORLD_W + 300)) - 150, 175, 130, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(((t * 9 + 860) % (WORLD_W + 360)) - 180, 225, 165, 20, 0, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#151026';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, 440, 460, 505);
  ctx.quadraticCurveTo(640, 470, 860, 500);
  ctx.quadraticCurveTo(1080, 435, WORLD_W, 495);
  ctx.lineTo(WORLD_W, GROUND_Y);
  ctx.closePath(); ctx.fill();

  const drawDeadTree = (tx, ty, flip) => {
    ctx.save(); ctx.translate(tx, ty); ctx.scale(flip, 1);
    ctx.strokeStyle = '#090714'; ctx.lineCap = 'round';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-18, -90, 6, -180); ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-6, -110); ctx.lineTo(-58, -165); ctx.lineTo(-82, -150); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -135); ctx.lineTo(52, -195); ctx.lineTo(76, -185); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-36, -142); ctx.lineTo(-42, -186); ctx.stroke();
    ctx.restore();
  };
  drawDeadTree(145, GROUND_Y, 1);
  drawDeadTree(1135, GROUND_Y, -1);

  ctx.fillStyle = '#1f2937';
  for (let fx = 60; fx < WORLD_W - 60; fx += 34) {
    ctx.fillRect(fx, GROUND_Y - 58, 4, 58);
    ctx.beginPath();
    ctx.moveTo(fx - 3, GROUND_Y - 58); ctx.lineTo(fx + 2, GROUND_Y - 70); ctx.lineTo(fx + 7, GROUND_Y - 58);
    ctx.fill();
  }
  ctx.fillRect(WALL_LEFT, GROUND_Y - 46, WALL_RIGHT - WALL_LEFT, 4);
  ctx.fillRect(WALL_LEFT, GROUND_Y - 22, WALL_RIGHT - WALL_LEFT, 4);

  const drawBgZombie = (zx, dir, phase) => {
    const sway = Math.sin(t * 2.2 + phase) * 0.14;
    const bob = Math.abs(Math.sin(t * 2.2 + phase)) * 4;
    ctx.save(); ctx.translate(zx, GROUND_Y - 28 + bob); ctx.rotate(sway);
    ctx.fillStyle = '#091512'; ctx.strokeStyle = '#14532d'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, -34, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(dir * 4, -36, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#091512';
    ctx.fillRect(-9, -23, 18, 34);
    ctx.strokeStyle = '#091512'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(dir * 4, -18); ctx.lineTo(dir * 24, -14 + Math.sin(t * 3 + phase) * 4); ctx.stroke();
    ctx.restore();
  };
  drawBgZombie(390 + Math.sin(t * 0.35) * 45, 1, 0);
  drawBgZombie(895 + Math.cos(t * 0.32) * 45, -1, 2.1);

  const blink = Math.sin(t * 1.9) > -0.82 ? 1 : 0.1;
  ctx.fillStyle = `rgba(250,204,21,${blink * 0.85})`;
  ctx.beginPath(); ctx.arc(92, GROUND_Y - 122, 2.6, 0, Math.PI * 2); ctx.arc(102, GROUND_Y - 122, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1178, GROUND_Y - 110, 2.6, 0, Math.PI * 2); ctx.arc(1188, GROUND_Y - 110, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawSpaceBg(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#020617'); sky.addColorStop(0.55, '#0f172a'); sky.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  const neb1 = ctx.createRadialGradient(280, 180, 10, 280, 180, 340);
  neb1.addColorStop(0, 'rgba(139,92,246,0.22)'); neb1.addColorStop(1, 'rgba(139,92,246,0)');
  ctx.fillStyle = neb1; ctx.fillRect(0, 0, WORLD_W, GROUND_Y);

  const neb2 = ctx.createRadialGradient(990, 250, 10, 990, 250, 320);
  neb2.addColorStop(0, 'rgba(56,189,248,0.18)'); neb2.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = neb2; ctx.fillRect(0, 0, WORLD_W, GROUND_Y);

  for (const st of SPACE_STARS) {
    const tw = 0.55 + 0.45 * Math.sin(t * 2.1 + st.phase);
    ctx.fillStyle = `rgba(241,245,249,${tw.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save(); ctx.translate(285, 165); ctx.rotate(-0.24);
  ctx.strokeStyle = 'rgba(196,181,253,0.45)'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 20, 0, Math.PI, Math.PI * 2); ctx.stroke();
  const pGrad = ctx.createRadialGradient(-16, -16, 6, 0, 0, 52);
  pGrad.addColorStop(0, '#c4b5fd'); pGrad.addColorStop(0.55, '#6366f1'); pGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = pGrad;
  ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(221,214,254,0.65)'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 20, 0, 0, Math.PI); ctx.stroke();
  ctx.restore();

  const ex = 945, ey = 210;
  const eGlow = ctx.createRadialGradient(ex, ey, 40, ex, ey, 140);
  eGlow.addColorStop(0, 'rgba(56,189,248,0.38)'); eGlow.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = eGlow; ctx.beginPath(); ctx.arc(ex, ey, 140, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.arc(ex, ey, 68, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#34d399';
  ctx.beginPath(); ctx.ellipse(ex - 18, ey - 10, 22, 16, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(ex + 22, ey + 14, 18, 22, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.ellipse(ex - 6, ey - 26, 36, 8, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(2,6,23,0.58)'; ctx.beginPath(); ctx.arc(ex + 22, ey + 18, 66, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(150, 505); ctx.lineTo(310, 535); ctx.lineTo(500, 480);
  ctx.lineTo(720, 530); ctx.lineTo(940, 475); ctx.lineTo(1140, 520);
  ctx.lineTo(WORLD_W, 495); ctx.lineTo(WORLD_W, GROUND_Y);
  ctx.closePath(); ctx.fill();
}

function drawArenaFloorAndWalls(ctx, id, dark) {
  if (id === 'desert') {
    ctx.fillStyle = '#92400e'; ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
    ctx.fillStyle = '#d97706'; ctx.fillRect(0, GROUND_Y, WORLD_W, 12);
    ctx.fillStyle = '#78350f';
    for (let x = WALL_LEFT; x < WALL_RIGHT; x += 64) {
      ctx.fillRect(x, GROUND_Y + 12, 2, 36);
      ctx.fillRect(x + 22, GROUND_Y + 20, 20, 8);
    }
    ctx.fillRect(0, 0, WALL_LEFT, WORLD_H); ctx.fillRect(WALL_RIGHT, 0, WORLD_W - WALL_RIGHT, WORLD_H);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(WALL_LEFT - 4, 160, 4, GROUND_Y - 160); ctx.fillRect(WALL_RIGHT, 160, 4, GROUND_Y - 160);
  } else if (id === 'zombie') {
    ctx.fillStyle = '#18181b'; ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
    ctx.fillStyle = '#166534'; ctx.fillRect(0, GROUND_Y, WORLD_W, 8);
    ctx.fillStyle = '#22c55e'; ctx.globalAlpha = 0.25;
    ctx.fillRect(WALL_LEFT, GROUND_Y, WALL_RIGHT - WALL_LEFT, 4); ctx.globalAlpha = 1;
    ctx.fillStyle = '#27272a';
    for (let x = 80; x < WORLD_W - 80; x += 90) ctx.fillRect(x, GROUND_Y + 18, 62, 16);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, WALL_LEFT, WORLD_H); ctx.fillRect(WALL_RIGHT, 0, WORLD_W - WALL_RIGHT, WORLD_H);
    ctx.fillStyle = '#4ade80'; ctx.globalAlpha = 0.55;
    ctx.fillRect(WALL_LEFT - 4, 160, 4, GROUND_Y - 160); ctx.fillRect(WALL_RIGHT, 160, 4, GROUND_Y - 160);
    ctx.globalAlpha = 1;
  } else if (id === 'space') {
    ctx.fillStyle = '#334155'; ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(0, GROUND_Y, WORLD_W, 5);
    ctx.fillStyle = '#1e293b';
    for (const cr of [[180, 34], [430, 26], [790, 38], [1080, 28]]) {
      ctx.beginPath(); ctx.ellipse(cr[0], GROUND_Y + 34, cr[1], 10, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, WALL_LEFT, WORLD_H); ctx.fillRect(WALL_RIGHT, 0, WORLD_W - WALL_RIGHT, WORLD_H);
    ctx.fillStyle = '#a78bfa'; ctx.globalAlpha = 0.75;
    ctx.fillRect(WALL_LEFT - 4, 120, 4, GROUND_Y - 120); ctx.fillRect(WALL_RIGHT, 120, 4, GROUND_Y - 120);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = dark ? '#1e293b' : '#475569';
    ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
    ctx.fillStyle = dark ? '#38bdf8' : '#0284c7'; ctx.globalAlpha = 0.25;
    ctx.fillRect(WALL_LEFT, GROUND_Y, WALL_RIGHT - WALL_LEFT, 6); ctx.globalAlpha = 1;
    ctx.fillStyle = dark ? '#334155' : '#64748b'; ctx.fillRect(0, GROUND_Y, WORLD_W, 4);
    ctx.fillStyle = dark ? 'rgba(248,250,252,0.25)' : 'rgba(255,255,255,0.6)';
    ctx.fillRect(WORLD_W / 2 - 2, GROUND_Y + 4, 4, 28);
    ctx.fillStyle = dark ? '#0f172a' : '#334155';
    ctx.fillRect(0, 0, WALL_LEFT, WORLD_H); ctx.fillRect(WALL_RIGHT, 0, WORLD_W - WALL_RIGHT, WORLD_H);
    ctx.fillStyle = '#f59e0b'; ctx.globalAlpha = 0.7;
    ctx.fillRect(WALL_LEFT - 4, 160, 4, GROUND_Y - 160); ctx.fillRect(WALL_RIGHT, 160, 4, GROUND_Y - 160);
    ctx.globalAlpha = 1;
  }
}

function drawObstacle(ctx, ob, dark, t) {
  ctx.save();
  if (ob.kind === 'crate') {
    ctx.fillStyle = dark ? '#78350f' : '#b45309'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h); ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeStyle = dark ? '#92400e' : '#d97706'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ob.x + 8, ob.y + 8); ctx.lineTo(ob.x + ob.w - 8, ob.y + ob.h - 8);
    ctx.moveTo(ob.x + ob.w - 8, ob.y + 8); ctx.lineTo(ob.x + 8, ob.y + ob.h - 8);
    ctx.stroke();
    ctx.fillStyle = dark ? '#475569' : '#94a3b8'; ctx.fillRect(ob.x - 2, ob.y, ob.w + 4, 8);
  } else if (ob.kind === 'sandstone') {
    ctx.fillStyle = '#d97706'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 3;
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h); ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(ob.x + 3, ob.y + 3, ob.w - 6, 8);
    ctx.fillStyle = 'rgba(69,26,3,0.45)';
    for (let bx = ob.x + 32; bx < ob.x + ob.w - 10; bx += 32) ctx.fillRect(bx, ob.y + 2, 2, ob.h - 4);
  } else if (ob.kind === 'goldcap') {
    ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ob.x + ob.w / 2, ob.y); ctx.lineTo(ob.x + ob.w, ob.y + ob.h); ctx.lineTo(ob.x, ob.y + ob.h);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.moveTo(ob.x + ob.w / 2, ob.y + 3); ctx.lineTo(ob.x + ob.w * 0.56, ob.y + ob.h - 3); ctx.lineTo(ob.x + 5, ob.y + ob.h - 3);
    ctx.closePath(); ctx.fill();
  } else if (ob.kind === 'sandlintel') {
    ctx.fillStyle = 'rgba(69,26,3,0.28)'; ctx.fillRect(ob.x + 6, ob.y + 8, ob.w, ob.h);
    ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 3;
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h); ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = '#fbbf24';
    for (let hx = ob.x + 16; hx < ob.x + ob.w - 20; hx += 34) ctx.fillRect(hx, ob.y + 8, 16, 10);
  } else if (ob.kind === 'tombstone') {
    ctx.fillStyle = '#3f3f46'; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(ob.x, ob.y, ob.w, ob.h, [28, 28, 2, 2]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#15803d'; ctx.fillRect(ob.x + 10, ob.y + ob.h - 14, ob.w - 20, 11);
    ctx.fillStyle = '#4ade80'; ctx.globalAlpha = 0.72;
    ctx.font = '900 13px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillText('R.I.P', ob.x + ob.w / 2, ob.y + 42); ctx.globalAlpha = 1;
  } else if (ob.kind === 'grave') {
    ctx.fillStyle = '#52525b'; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(ob.x, ob.y, ob.w, ob.h, [14, 14, 2, 2]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#166534'; ctx.fillRect(ob.x + 4, ob.y + ob.h - 8, ob.w - 8, 6);
  } else if (ob.kind === 'ironbar') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(ob.x + 5, ob.y + 7, ob.w, ob.h);
    ctx.fillStyle = '#27272a'; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 3;
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h); ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = '#22c55e'; ctx.globalAlpha = 0.4; ctx.fillRect(ob.x + 6, ob.y + 4, ob.w - 12, 4); ctx.globalAlpha = 1;
  } else if (ob.kind === 'scificrate') {
    const pulse = 0.6 + 0.4 * Math.sin(t * 3.5);
    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 3;
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h); ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = `rgba(56,189,248,${(0.35 + pulse * 0.45).toFixed(2)})`;
    ctx.fillRect(ob.x + 12, ob.y + 18, ob.w - 24, ob.h - 36);
    ctx.fillStyle = '#c4b5fd'; ctx.fillRect(ob.x + 6, ob.y + 4, ob.w - 12, 5);
  } else if (ob.kind === 'solar') {
    ctx.fillStyle = 'rgba(15,23,42,0.45)'; ctx.fillRect(ob.x + 5, ob.y + 7, ob.w, ob.h);
    ctx.fillStyle = '#1d4ed8'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h); ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeStyle = 'rgba(186,230,253,0.45)'; ctx.lineWidth = 1.5;
    for (let gx = ob.x + 22; gx < ob.x + ob.w - 8; gx += 22) {
      ctx.beginPath(); ctx.moveTo(gx, ob.y + 2); ctx.lineTo(gx, ob.y + ob.h - 2); ctx.stroke();
    }
  } else {
    ctx.fillStyle = dark ? 'rgba(15,23,42,0.5)' : 'rgba(15,23,42,0.16)'; ctx.fillRect(ob.x + 6, ob.y + 8, ob.w, ob.h);
    ctx.fillStyle = dark ? '#334155' : '#475569'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h); ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
    ctx.fillStyle = dark ? '#475569' : '#64748b'; ctx.fillRect(ob.x + 4, ob.y + 4, ob.w - 8, 5);
    ctx.fillStyle = '#f59e0b';
    for (let sx = ob.x + 12; sx < ob.x + ob.w - 18; sx += 26) ctx.fillRect(sx, ob.y + ob.h - 6, 12, 4);
  }
  ctx.restore();
}
