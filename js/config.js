// =============================================================================
// SHARED CONFIGURATION, CONSTANTS, MATH HELPERS & PERSISTENT SETTINGS
// =============================================================================
import { YT } from './platform/ytgameAdapter.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 612;
export const WALL_LEFT = 36;
export const WALL_RIGHT = WORLD_W - 36;
export const FIXED_DT = 1 / 60;
export const SUBSTEPS = 4;
export const SOLVER_ITERS = 8;

export const STORAGE_KEY = 'ragdoll_mayhem_settings_v1';

export const DEFAULT_CONFIG = {
  gravity: 920,          // px/s^2
  balanceForce: 1.0,     // multiplier on active PD standing forces
  jointStiffness: 0.92,  // distance constraint relaxation stiffness
  damping: 0.992,        // Verlet air velocity retention per substep
  knockbackForce: 1.0,   // multiplier on arrow impact impulse
  arrowMaxSpeed: 1080,   // px/s at full draw
  arrowMinSpeed: 310,    // px/s at minimum draw
  aiSpreadDeg: 4.2,      // fair random angular inaccuracy for Opponent AI
  showDebugRig: false,
  maxHealth: 100,
  recoveryDelay: 0.95,
  recoveryDuration: 0.72
};

export const CONFIG = { ...DEFAULT_CONFIG };

// User-facing Web / Android / Mobile Game Settings (saved to localStorage)
export const DEFAULT_SETTINGS = {
  soundEnabled: true,
  volume: 0.9,           // 0..1
  haptics: true,         // Android/mobile vibration feedback
  showTrajectory: true,  // dotted ballistic preview arc
  aimSensitivity: 1.0,   // 0.6..1.6 drag sensitivity multiplier
  dragMode: 'pull',      // 'pull' (slingshot) | 'direct' (point toward target)
  difficultyId: 'normal',
  autoRandomMap: false,
  selectedMapId: 'stadium',
  selectedCharacterId: 'ace',
  selectedLevel: 1
};

export const SETTINGS = { ...DEFAULT_SETTINGS };

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      Object.assign(SETTINGS, parsed);
    }
  } catch (_) {
    // Ignore storage errors in restricted webviews
  }
}

export function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SETTINGS));
  } catch (_) {
    // Ignore storage quota errors
  }
  YT.scheduleSave(buildSavePayload());
}

export const LAYER = {
  GROUND: 1,
  PLAYER: 2,
  ENEMY: 3,
  ARROW: 4
};

// Extensible Arrow Registry
export const ARROW_TYPES = {
  StandardArrow: {
    id: 'StandardArrow',
    name: 'Standard Arrow',
    length: 44,
    gravityScale: 1.0,
    baseDamage: 18,
    headMultiplier: 2.35,
    torsoMultiplier: 1.15,
    limbMultiplier: 0.75,
    baseKnockback: 360,
    headKnockbackMult: 1.9,
    torsoKnockbackMult: 1.25,
    limbKnockbackMult: 0.7,
    shaftColor: '#d6a46c',
    fletchColor: '#f8fafc',
    widthScale: 1.0
  },
  GiantArrow: {
    id: 'GiantArrow',
    name: 'Giant Arrow',
    length: 68,
    gravityScale: 1.05,
    baseDamage: 24,
    headMultiplier: 1.85,
    torsoMultiplier: 1.15,
    limbMultiplier: 0.8,
    baseKnockback: 520,
    headKnockbackMult: 1.75,
    torsoKnockbackMult: 1.35,
    limbKnockbackMult: 0.85,
    shaftColor: '#78350f',
    fletchColor: '#fbbf24',
    widthScale: 1.65
  }
};

export const DIFFICULTIES = {
  easy:   { id: 'easy',   label: 'Easy',   spreadBonus:  2.4, waitMult: 1.28, hpMult: 0.80, zSpeedMult: 0.80, dmgMult: 0.72 },
  normal: { id: 'normal', label: 'Normal', spreadBonus:  0.0, waitMult: 1.00, hpMult: 1.00, zSpeedMult: 1.00, dmgMult: 1.00 },
  hard:   { id: 'hard',   label: 'Hard',   spreadBonus: -1.8, waitMult: 0.76, hpMult: 1.28, zSpeedMult: 1.25, dmgMult: 1.28 }
};

// Runtime global duel state (read/written cleanly by engine & UI)
export const GAME_STATE = {
  currentMap: null,
  currentDiff: DIFFICULTIES.normal,
  currentLevel: 1,
  obstacles: [],
  bestScore: 0,
  totalScore: 0,
  totalHeadshots: 0,
  winsP1: 0,
  winsAI: 0,
  clearedLevels: {
    stadium: new Set(),
    desert: new Set(),
    zombie: new Set(),
    space: new Set()
  }
};

export function buildSavePayload() {
  const cleared = {};
  for (const [k, set] of Object.entries(GAME_STATE.clearedLevels)) {
    cleared[k] = Array.from(set);
  }
  return {
    v: 2,
    settings: { ...SETTINGS },
    cleared,
    bestScore: Math.max(0, Math.floor(GAME_STATE.bestScore || 0)),
    totalHeadshots: Math.max(0, Math.floor(GAME_STATE.totalHeadshots || 0))
  };
}

export function applySaveData(data) {
  if (!data || typeof data !== 'object') return;
  if (data.settings && typeof data.settings === 'object') {
    Object.assign(SETTINGS, data.settings);
  }
  if (data.cleared && typeof data.cleared === 'object') {
    for (const [k, arr] of Object.entries(data.cleared)) {
      if (Array.isArray(arr)) {
        GAME_STATE.clearedLevels[k] = new Set(arr.filter((n) => n >= 1 && n <= 5));
      }
    }
  }
  if (typeof data.bestScore === 'number' && Number.isFinite(data.bestScore)) {
    GAME_STATE.bestScore = Math.max(GAME_STATE.bestScore, Math.floor(data.bestScore));
  }
  if (typeof data.totalHeadshots === 'number' && Number.isFinite(data.totalHeadshots)) {
    GAME_STATE.totalHeadshots = Math.max(GAME_STATE.totalHeadshots, Math.floor(data.totalHeadshots));
  }
}

export function saveClearedLevels() {
  try {
    const out = {};
    for (const [k, set] of Object.entries(GAME_STATE.clearedLevels)) {
      out[k] = Array.from(set);
    }
    localStorage.setItem('ragdoll_mayhem_progress_v1', JSON.stringify(out));
    localStorage.setItem('ragdoll_mayhem_stats_v1', JSON.stringify({
      bestScore: Math.max(0, Math.floor(GAME_STATE.bestScore || 0)),
      totalHeadshots: Math.max(0, Math.floor(GAME_STATE.totalHeadshots || 0))
    }));
  } catch (_) {}
  YT.scheduleSave(buildSavePayload());
}

export function loadClearedLevels() {
  try {
    const raw = localStorage.getItem('ragdoll_mayhem_progress_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const [k, arr] of Object.entries(parsed || {})) {
        if (Array.isArray(arr)) {
          GAME_STATE.clearedLevels[k] = new Set(arr);
        }
      }
    }
    const rawStats = localStorage.getItem('ragdoll_mayhem_stats_v1');
    if (rawStats) {
      const st = JSON.parse(rawStats);
      if (typeof st?.bestScore === 'number') GAME_STATE.bestScore = Math.max(0, Math.floor(st.bestScore));
      if (typeof st?.totalHeadshots === 'number') GAME_STATE.totalHeadshots = Math.max(0, Math.floor(st.totalHeadshots));
    }
  } catch (_) {}
}

export function getTotalClearedCount() {
  let n = 0;
  for (const set of Object.values(GAME_STATE.clearedLevels)) n += set.size;
  return n;
}

export function triggerHaptic(pattern) {
  if (!SETTINGS.haptics) return;
  try {
    if (navigator && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch (_) {}
}

// =============================================================================
// MATH & CCD GEOMETRY HELPERS
// =============================================================================
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) return { x: ax, y: ay, t: 0 };
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  return { x: ax + abx * t, y: ay + aby * t, t };
}

export function segmentToSegmentDist(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  const intersects =
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
  if (intersects) {
    const rX = bx - ax, rY = by - ay;
    const sX = dx - cx, sY = dy - cy;
    const denom = rX * sY - rY * sX;
    if (Math.abs(denom) > 1e-8) {
      const u = clamp(((cx - ax) * sY - (cy - ay) * sX) / denom, 0, 1);
      const t = clamp(((cx - ax) * rY - (cy - ay) * rX) / denom, 0, 1);
      return { dist: 0, u, t, x: ax + rX * u, y: ay + rY * u };
    }
  }
  const c1 = closestPointOnSegment(ax, ay, cx, cy, dx, dy);
  let best = { dist: dist(ax, ay, c1.x, c1.y), u: 0, t: c1.t, x: c1.x, y: c1.y };
  const c2 = closestPointOnSegment(bx, by, cx, cy, dx, dy);
  const d2 = dist(bx, by, c2.x, c2.y);
  if (d2 < best.dist) best = { dist: d2, u: 1, t: c2.t, x: c2.x, y: c2.y };
  const c3 = closestPointOnSegment(cx, cy, ax, ay, bx, by);
  const d3 = dist(cx, cy, c3.x, c3.y);
  if (d3 < best.dist) best = { dist: d3, u: c3.t, t: 0, x: cx, y: cy };
  const c4 = closestPointOnSegment(dx, dy, ax, ay, bx, by);
  const d4 = dist(dx, dy, c4.x, c4.y);
  if (d4 < best.dist) best = { dist: d4, u: c4.t, t: 1, x: dx, y: dy };
  return best;
}

export function segmentVsCircle(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const fx = x1 - cx;
  const fy = y1 - cy;
  const a = dx * dx + dy * dy;
  if (a < 1e-8) {
    return Math.hypot(fx, fy) <= r ? { hit: true, u: 0, x: x1, y: y1 } : null;
  }
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / (2 * a);
  const t2 = (-b + disc) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return { hit: true, u: t1, x: x1 + dx * t1, y: y1 + dy * t1 };
  if (t2 >= 0 && t2 <= 1 && c <= 0) return { hit: true, u: 0, x: x1, y: y1 };
  return null;
}

export function segmentVsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tmin = 0, tmax = 1;
  let nx = 0, ny = 0;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < rx || x1 > rx + rw) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (rx - x1) * invD;
    let t2 = (rx + rw - x1) * invD;
    let sign = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
    if (t1 > tmin) { tmin = t1; nx = sign; ny = 0; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (y1 < ry || y1 > ry + rh) return null;
  } else {
    const invD = 1 / dy;
    let t1 = (ry - y1) * invD;
    let t2 = (ry + rh - y1) * invD;
    let sign = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = sign; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return { hit: true, u: tmin, x: x1 + dx * tmin, y: y1 + dy * tmin, nx, ny };
}
