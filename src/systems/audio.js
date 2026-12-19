import { SOUNDS } from '../config/assets.js';
import { settings } from './settings.js';
import { Music } from './music.js';

// 효과음: 파일 없이 Web Audio로 합성한다. 목록은 config/assets.js의 SOUNDS.
// 모바일은 첫 터치 전엔 소리를 못 내므로 unlock()을 터치 때 부른다.

/** 합성 방법: 파형, 시작·끝 높이(Hz), 길이(초), 크기, 잡음 섞기 */
const RECIPES = {
  shoot: { type: 'triangle', f0: 1400, f1: 2200, dur: 0.06, vol: 0.035 },
  hit: { type: 'square', f0: 320, f1: 140, dur: 0.045, vol: 0.025, noise: 0.4 },
  kill: { type: 'triangle', f0: 600, f1: 1200, dur: 0.1, vol: 0.06 },
  hurt: { type: 'sawtooth', f0: 200, f1: 70, dur: 0.22, vol: 0.1, noise: 0.5 },
  gameover: { type: 'sine', f0: 440, f1: 110, dur: 0.9, vol: 0.14 },
  pickup: { type: 'sine', f0: 1300, f1: 1900, dur: 0.05, vol: 0.03 },
  levelup: { type: 'triangle', f0: 520, f1: 1560, dur: 0.35, vol: 0.12 },
  pick: { type: 'triangle', f0: 780, f1: 1170, dur: 0.15, vol: 0.09 },
  thunder: { type: 'sawtooth', f0: 1600, f1: 80, dur: 0.18, vol: 0.06, noise: 0.7 },
  lotus: { type: 'sine', f0: 330, f1: 660, dur: 0.3, vol: 0.06 },
  annihilate: { type: 'sawtooth', f0: 900, f1: 60, dur: 0.6, vol: 0.14, noise: 0.6 },
  frost: { type: 'sine', f0: 1800, f1: 900, dur: 0.25, vol: 0.05, noise: 0.2 },
  flame: { type: 'sawtooth', f0: 220, f1: 440, dur: 0.18, vol: 0.04, noise: 0.6 },
  boom: { type: 'square', f0: 160, f1: 40, dur: 0.25, vol: 0.08, noise: 0.8 },
  breakthrough: { type: 'triangle', f0: 260, f1: 1040, dur: 1.2, vol: 0.18, chord: [1.25, 1.5, 2] },
  travel: { type: 'sine', f0: 880, f1: 220, dur: 0.8, vol: 0.12, chord: [1.5] },
  jump: { type: 'sine', f0: 420, f1: 900, dur: 0.15, vol: 0.06 },
  veil: { type: 'sine', f0: 1200, f1: 600, dur: 0.5, vol: 0.08, chord: [1.5] },
};

const LIMIT = { perSound: 4, total: 14, minGap: 0.035 }; // 같은 소리 동시 4개, 전체 14개, 같은 소리 간격 35ms

class Sfx {
  constructor() {
    this.ctx = null;
    this.active = {};
    this.total = 0;
    this.last = {};
    this.music = new Music(); // 배경음
    // 다른 앱으로 가면 소리를 멈춘다 (배경음이 혼자 울리지 않게)
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ctx?.suspend().catch(() => {}); else this.resume(); });
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      let s = 12345; // 잡음도 고정된 수열로 만든다
      for (let i = 0; i < len; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
      this.music.start(this.ctx, this.master, this.noise);
    }
    this.resume();
  }

  /** 다른 앱에서 돌아왔을 때 다시 켠다 */
  resume() {
    if (this.ctx && this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
  }

  play(name) {
    const ctx = this.ctx;
    if (!settings.sound || !ctx || ctx.state !== 'running') return;
    if (SOUNDS[name]) return; // 파일로 바꾼 소리는 아직 재생을 연결하지 않았다 (지금은 모두 합성음)
    const r = RECIPES[name];
    if (!r) return;
    const t = ctx.currentTime;
    if ((this.active[name] || 0) >= LIMIT.perSound || this.total >= LIMIT.total) return;
    if (this.last[name] && t - this.last[name] < LIMIT.minGap) return;
    this.last[name] = t;

    const g = ctx.createGain();
    g.gain.setValueAtTime(r.vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + r.dur);
    g.connect(this.master);

    const o = ctx.createOscillator();
    o.type = r.type;
    o.frequency.setValueAtTime(r.f0, t);
    o.frequency.exponentialRampToValueAtTime(r.f1, t + r.dur);
    o.connect(g);
    o.start(t);
    o.stop(t + r.dur + 0.02);

    for (const k of r.chord ?? []) { // 화음 (경지 돌파)
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(r.f0 * k, t);
      o2.frequency.exponentialRampToValueAtTime(r.f1 * k, t + r.dur);
      o2.connect(g);
      o2.start(t);
      o2.stop(t + r.dur + 0.02);
    }

    if (r.noise) {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      const ng = ctx.createGain();
      ng.gain.value = r.noise;
      n.connect(ng);
      ng.connect(g);
      n.start(t, 0, r.dur);
    }

    this.active[name] = (this.active[name] || 0) + 1;
    this.total++;
    o.onended = () => { this.active[name]--; this.total--; g.disconnect(); };
  }
}

export const sfx = new Sfx();
