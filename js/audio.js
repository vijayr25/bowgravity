// =============================================================================
// STUDIO-COMPRESSED PROCEDURAL WEB AUDIO SFX ENGINE
// =============================================================================
import { clamp, SETTINGS } from './config.js';

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.masterGain = null;
    this.noiseBuf = null;
    this.stretchNodes = null;
    this.lastStretchPower = 0;
    this.lastCreakMs = 0;
    this.lastStepMs = 0;
    this.systemAudioEnabled = true;
    this.systemPaused = false;
  }

  get enabled() {
    return SETTINGS.soundEnabled && this.systemAudioEnabled && !this.systemPaused;
  }

  setSystemAudioEnabled(flag) {
    this.systemAudioEnabled = Boolean(flag);
    if (!this.systemAudioEnabled) {
      this.stopBowStretch();
      this.setVolume(0);
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (!this.systemPaused && SETTINGS.soundEnabled) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.setVolume(SETTINGS.volume);
    }
  }

  setSystemPaused(paused) {
    this.systemPaused = Boolean(paused);
    if (this.systemPaused) {
      this.stopBowStretch();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.systemAudioEnabled && SETTINGS.soundEnabled) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.setVolume(SETTINGS.volume);
    }
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.004;
        comp.release.value = 0.16;

        const gain = this.ctx.createGain();
        gain.gain.value = SETTINGS.volume;
        comp.connect(gain).connect(this.ctx.destination);
        this.master = comp;
        this.masterGain = gain;

        const len = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.setVolume(SETTINGS.volume);
  }

  setVolume(vol) {
    if (this.masterGain && this.ctx) {
      const v = this.enabled ? clamp(vol, 0, 1) : 0;
      this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    }
  }

  out() {
    return this.master || (this.ctx ? this.ctx.destination : null);
  }

  playArrowSet() {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dst = this.out();

    const slide = this.ctx.createBufferSource();
    slide.buffer = this.noiseBuf;
    const sFilter = this.ctx.createBiquadFilter();
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(1600, now);
    sFilter.frequency.exponentialRampToValueAtTime(3400, now + 0.068);
    sFilter.Q.value = 2.4;
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.078);
    slide.connect(sFilter).connect(sGain).connect(dst);
    slide.start(now);
    slide.stop(now + 0.085);

    const wood = this.ctx.createOscillator();
    const wGain = this.ctx.createGain();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(820, now + 0.025);
    wood.frequency.exponentialRampToValueAtTime(290, now + 0.058);
    wGain.gain.setValueAtTime(0.001, now + 0.025);
    wGain.gain.linearRampToValueAtTime(0.13, now + 0.029);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.064);
    wood.connect(wGain).connect(dst);
    wood.start(now + 0.025);
    wood.stop(now + 0.07);

    const click = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    click.type = 'sine';
    click.frequency.setValueAtTime(2250, now + 0.042);
    click.frequency.exponentialRampToValueAtTime(1380, now + 0.068);
    cGain.gain.setValueAtTime(0.001, now + 0.042);
    cGain.gain.linearRampToValueAtTime(0.085, now + 0.045);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.074);
    click.connect(cGain).connect(dst);
    click.start(now + 0.042);
    click.stop(now + 0.08);
  }

  startBowStretch() {
    if (!this.enabled || !this.ctx || this.stretchNodes) return;
    const now = this.ctx.currentTime;
    const dst = this.out();

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(76, now);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(114, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.05);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain).connect(dst);
    osc.start(now);
    sub.start(now);

    this.stretchNodes = { osc, sub, filter, gain };
    this.lastStretchPower = 0;
    this.lastCreakMs = performance.now();
  }

  updateBowStretch(power) {
    if (!this.enabled || !this.ctx) {
      this.stopBowStretch();
      return;
    }
    if (!this.stretchNodes) this.startBowStretch();
    if (!this.stretchNodes) return;

    const p = clamp(power, 0, 1);
    const now = this.ctx.currentTime;
    const { osc, sub, filter, gain } = this.stretchNodes;
    osc.frequency.setTargetAtTime(74 + p * 68, now, 0.03);
    sub.frequency.setTargetAtTime(112 + p * 98, now, 0.03);
    filter.frequency.setTargetAtTime(260 + p * 540, now, 0.035);
    gain.gain.setTargetAtTime(0.014 + p * 0.042, now, 0.035);

    const ms = performance.now();
    if (Math.abs(p - this.lastStretchPower) >= 0.055 && ms - this.lastCreakMs >= 68) {
      this.playCreakGrain(p, p > this.lastStretchPower);
      this.lastStretchPower = p;
      this.lastCreakMs = ms;
    }
  }

  playCreakGrain(power, tightening) {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dst = this.out();

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const baseF = 440 + power * 640 + (tightening ? 80 : -60);
    bp.frequency.setValueAtTime(baseF, now);
    bp.frequency.exponentialRampToValueAtTime(baseF * (tightening ? 1.24 : 0.84), now + 0.052);
    bp.Q.value = 11;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.058 + power * 0.04, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
    src.connect(bp).connect(g).connect(dst);
    src.start(now, Math.random() * 0.4, 0.07);

    const groan = this.ctx.createOscillator();
    const gg = this.ctx.createGain();
    groan.type = 'triangle';
    const gf = 195 + power * 185;
    groan.frequency.setValueAtTime(gf, now);
    groan.frequency.linearRampToValueAtTime(gf + (tightening ? 26 : -22), now + 0.048);
    gg.gain.setValueAtTime(0.001, now);
    gg.gain.linearRampToValueAtTime(0.024 + power * 0.018, now + 0.01);
    gg.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    groan.connect(gg).connect(dst);
    groan.start(now);
    groan.stop(now + 0.056);
  }

  stopBowStretch() {
    if (!this.stretchNodes) return;
    const { osc, sub, gain } = this.stretchNodes;
    this.stretchNodes = null;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
        osc.stop(now + 0.04);
        sub.stop(now + 0.04);
      } catch (_) {}
    }
  }

  playBowRelease(power, pitchScale = 1.0) {
    this.stopBowStretch();
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dst = this.out();
    const p = clamp(power, 0.1, 1);

    const snap = this.ctx.createOscillator();
    const snG = this.ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime((165 + p * 115) * pitchScale, now);
    snap.frequency.exponentialRampToValueAtTime(52 * pitchScale, now + 0.15);
    snG.gain.setValueAtTime(0.001, now);
    snG.gain.linearRampToValueAtTime(0.24 * (0.55 + 0.45 * p), now + 0.005);
    snG.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    snap.connect(snG).connect(dst);
    snap.start(now);
    snap.stop(now + 0.18);

    const twang = this.ctx.createOscillator();
    const twG = this.ctx.createGain();
    twang.type = 'sine';
    twang.frequency.setValueAtTime((325 + p * 180) * pitchScale, now);
    twang.frequency.exponentialRampToValueAtTime(98 * pitchScale, now + 0.16);
    twG.gain.setValueAtTime(0.001, now);
    twG.gain.linearRampToValueAtTime(0.11 * (0.5 + 0.5 * p), now + 0.006);
    twG.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    twang.connect(twG).connect(dst);
    twang.start(now);
    twang.stop(now + 0.18);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1300 + p * 1900, now);
    filter.frequency.exponentialRampToValueAtTime(360, now + 0.16);
    filter.Q.value = 1.5;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.17 * (0.45 + 0.55 * p), now + 0.012);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    src.connect(filter).connect(ng).connect(dst);
    src.start(now);
    src.stop(now + 0.18);

    const knock = this.ctx.createOscillator();
    const knG = this.ctx.createGain();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(460, now);
    knock.frequency.exponentialRampToValueAtTime(180, now + 0.032);
    knG.gain.setValueAtTime(0.075, now);
    knG.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    knock.connect(knG).connect(dst);
    knock.start(now);
    knock.stop(now + 0.042);
  }

  playHit(zone) {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dst = this.out();

    if (zone === 'HEAD') {
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuf;
      const cFilt = this.ctx.createBiquadFilter();
      cFilt.type = 'bandpass';
      cFilt.frequency.setValueAtTime(3100, now);
      cFilt.Q.value = 1.8;
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime(0.32, now + 0.003);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
      crack.connect(cFilt).connect(cGain).connect(dst);
      crack.start(now);
      crack.stop(now + 0.045);

      const partials = [
        { f0: 1318.5, f1: 1295, g: 0.22, dur: 0.52, type: 'sine' },
        { f0: 1975.5, f1: 1945, g: 0.12, dur: 0.44, type: 'triangle' },
        { f0: 2637.0, f1: 2595, g: 0.09, dur: 0.36, type: 'sine' },
        { f0: 3520.0, f1: 3440, g: 0.055, dur: 0.22, type: 'sine' }
      ];
      for (const pt of partials) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = pt.type;
        osc.frequency.setValueAtTime(pt.f0, now);
        osc.frequency.exponentialRampToValueAtTime(pt.f1, now + pt.dur);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(pt.g, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0008, now + pt.dur);
        osc.connect(g).connect(dst);
        osc.start(now);
        osc.stop(now + pt.dur + 0.02);
      }

      const boom = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(195, now);
      boom.frequency.exponentialRampToValueAtTime(38, now + 0.22);
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.38, now + 0.005);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      boom.connect(bGain).connect(dst);
      boom.start(now);
      boom.stop(now + 0.25);
    } else {
      const slap = this.ctx.createBufferSource();
      slap.buffer = this.noiseBuf;
      const sFilt = this.ctx.createBiquadFilter();
      sFilt.type = 'bandpass';
      sFilt.frequency.setValueAtTime(zone === 'TORSO' ? 1050 : 1450, now);
      sFilt.Q.value = 1.6;
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(zone === 'TORSO' ? 0.19 : 0.14, now + 0.004);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      slap.connect(sFilt).connect(sGain).connect(dst);
      slap.start(now);
      slap.stop(now + 0.075);

      const thud = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(zone === 'TORSO' ? 168 : 195, now);
      thud.frequency.exponentialRampToValueAtTime(44, now + 0.13);
      tg.gain.setValueAtTime(0.001, now);
      tg.gain.linearRampToValueAtTime(zone === 'TORSO' ? 0.28 : 0.21, now + 0.005);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      thud.connect(tg).connect(dst);
      thud.start(now);
      thud.stop(now + 0.15);
    }
  }

  playWoodStick() {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dst = this.out();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260 + Math.random() * 55, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.075);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain).connect(dst);
    osc.start(now);
    osc.stop(now + 0.09);

    const rat = this.ctx.createOscillator();
    const rGain = this.ctx.createGain();
    rat.type = 'sine';
    rat.frequency.setValueAtTime(640 + Math.random() * 140, now + 0.03);
    rat.frequency.exponentialRampToValueAtTime(320, now + 0.068);
    rGain.gain.setValueAtTime(0.045, now + 0.03);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
    rat.connect(rGain).connect(dst);
    rat.start(now + 0.03);
    rat.stop(now + 0.078);
  }

  playFootstep() {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const ms = performance.now();
    if (ms - this.lastStepMs < 175) return;
    this.lastStepMs = ms;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(420 + Math.random() * 180, now);
    f.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    src.connect(f).connect(g).connect(this.out());
    src.start(now, Math.random() * 0.4, 0.055);
  }

  playUISelect() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dst = this.out();
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.065);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g).connect(dst);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playZombieAttack() {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dst = this.out();
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(112 + Math.random() * 24, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.22);
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(360, now);
    filt.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.13, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filt).connect(g).connect(dst);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playLevelClear() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dst = this.out();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.085;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.42);
      osc.connect(g).connect(dst);
      osc.start(t0);
      osc.stop(t0 + 0.45);
    });
  }

  playKO() {
    this.stopBowStretch();
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const dst = this.out();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(72, now + 0.68);
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.72);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    osc.connect(filter).connect(gain).connect(dst);
    osc.start(now);
    osc.stop(now + 0.8);

    const ring = this.ctx.createOscillator();
    const rGain = this.ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(392, now);
    ring.frequency.exponentialRampToValueAtTime(261.6, now + 0.85);
    rGain.gain.setValueAtTime(0.001, now);
    rGain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    rGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.9);
    ring.connect(rGain).connect(dst);
    ring.start(now);
    ring.stop(now + 0.95);
  }
}

export const SFX = new SoundFX();
