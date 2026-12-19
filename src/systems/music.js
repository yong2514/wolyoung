import { MUSIC, TRACKS, SCALE, ROOT } from '../config/music.js';
import { settings } from './settings.js';

const hz = (degree) => 440 * 2 ** ((ROOT + SCALE[degree % 5] + 12 * Math.floor(degree / 5) - 69) / 12);
const at = (lines, bar, step) => lines[bar % lines.length][step];

// 배경음: 악보(config/music.js)를 조금씩 앞서 예약해 Web Audio로 소리 낸다. 게임 흐름·난수와는 상관없다
export class Music {
  constructor() {
    this.ctx = null;
    this.mode = null;   // 지금 곡 (menu · battle · boss)
    this.notes = 0;     // 지금까지 낸 음 수 (점검용)
    this.ducked = false;
  }

  /** 첫 터치 때 (audio.js unlock) */
  start(ctx, out, noise) {
    if (this.ctx) return;
    this.ctx = ctx;
    this.noise = noise;
    this.bus = ctx.createGain();
    this.bus.gain.value = this.level();
    this.bus.connect(out);
    setInterval(() => this.tick(), MUSIC.tickMs);
  }

  level() { return settings.music ? MUSIC.volume * (this.ducked ? MUSIC.duck : 1) : 0; }

  /** 설정·일시정지가 바뀌었을 때 크기 맞추기 */
  refresh() {
    if (this.ctx) this.bus.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.15);
  }

  /** 곡 고르기 (같은 곡이면 그대로). duck: 잠깐 작게 */
  set(mode, duck = false) {
    if (duck !== this.ducked) { this.ducked = duck; this.refresh(); }
    if (mode === this.mode) return;
    this.mode = mode;
    this.track = null; // 다음 tick에서 새 곡을 시작
  }

  tick() {
    const ctx = this.ctx;
    if (!this.mode || !settings.music || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!this.track) {
      const old = this.gain;
      if (old) { // 앞 곡은 스며들듯 사라진다
        old.gain.setTargetAtTime(0, now, MUSIC.fadeSec / 3);
        setTimeout(() => old.disconnect(), MUSIC.fadeSec * 1000 + 3000);
      }
      this.gain = ctx.createGain();
      this.gain.gain.setValueAtTime(0.0001, now);
      this.gain.gain.linearRampToValueAtTime(1, now + MUSIC.fadeSec);
      this.gain.connect(this.bus);
      this.track = TRACKS[this.mode];
      this.step = 0;
      this.next = now + 0.1;
    }
    if (this.next < now) this.next = now + 0.05; // 다른 앱에 갔다 왔으면 밀린 음은 건너뛴다
    const stepSec = 30 / this.track.bpm;
    while (this.next < now + MUSIC.aheadSec) {
      this.playStep(this.next, stepSec);
      this.next += stepSec;
      this.step++;
    }
  }

  playStep(t, stepSec) {
    const tr = this.track;
    const bar = Math.floor(this.step / 8);
    const i = this.step % 8;
    const m = at(tr.melody, bar, i);
    const b = at(tr.bass, bar, i);
    const d = at(tr.drum, bar, i);
    if (m !== '.') this.pluck(t, hz(parseInt(m, 36)), tr.vol.melody, 1.4);
    if (b !== '.') this.pluck(t, hz(parseInt(b, 36)) / 2, tr.vol.bass, 0.7);
    if (i === 0) for (const p of tr.pad[bar % tr.pad.length]) this.pad(t, hz(p), tr.vol.pad, stepSec * 8);
    if (d === 'x') this.drum(t, 110, tr.vol.drum, 0.28);
    else if (d === 'o') this.drum(t, 190, tr.vol.drum * 0.6, 0.14);
    else if (d === '-') this.tick_(t, tr.vol.drum * 0.12);
  }

  voice(type, f, t, dur, shape) {
    const g = this.ctx.createGain();
    shape(g.gain);
    g.connect(this.gain);
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
    o.onended = () => g.disconnect();
    this.notes++;
    return o;
  }

  /** 줄을 뜯는 소리: 세모파 + 한 옥타브 위 */
  pluck(t, f, vol, dur) {
    const shape = (k) => (p) => {
      p.setValueAtTime(0.0001, t);
      p.exponentialRampToValueAtTime(vol * k, t + 0.012);
      p.exponentialRampToValueAtTime(0.0001, t + dur * (k < 1 ? 0.5 : 1));
    };
    this.voice('triangle', f, t, dur, shape(1));
    this.voice('sine', f * 2, t, dur * 0.5, shape(0.35));
  }

  /** 길게 깔리는 소리 */
  pad(t, f, vol, dur) {
    this.voice('sine', f * 2, t, dur * 1.2, (p) => {
      p.setValueAtTime(0.0001, t);
      p.linearRampToValueAtTime(vol, t + dur * 0.4);
      p.linearRampToValueAtTime(0.0001, t + dur * 1.2);
    });
  }

  /** 북: 빠르게 내려가는 낮은 소리 */
  drum(t, f, vol, dur) {
    const o = this.voice('sine', f, t, dur, (p) => {
      p.setValueAtTime(vol, t);
      p.exponentialRampToValueAtTime(0.0001, t + dur);
    });
    o.frequency.exponentialRampToValueAtTime(f * 0.4, t + dur);
  }

  /** 방울: 아주 짧은 잡음 */
  tick_(t, vol) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noise;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    n.connect(g);
    g.connect(this.gain);
    n.start(t, 0, 0.05);
    n.onended = () => g.disconnect();
  }
}
