import { C3D } from './config.js';
import { sfx } from '../src/systems/audio.js';

// 몰려온 요괴를 한 번에 쓸어버리는 무기 (사용자 요청, 3D판에만)
//  · 월광파: 요괴를 잡으면 「월」 버튼이 차오른다. 다 차면 눌러서 달빛 파동을 터뜨린다
//  · 천뢰만상 (카드): 주우면 화면 안 모든 요괴에게 낙뢰
//  · 유성우 (카드): 주우면 몇 초 동안 별똥이 요괴 무리 위로 쏟아진다
// 보통 요괴는 한 번에 쓰러지고, 정예·대형 요괴는 체력의 일부만 잃는다.
const K = C3D.crowd;
const GOLD = 0xffe9a0;
const CARDS = {
  skyThunder: { name: '천뢰만상', text: '화면 안 모든 요괴에게 낙뢰가 떨어진다' },
  starRain: { name: '유성우', text: `${K.rain.ms / 1000}초 동안 별똥이 요괴 무리 위로 쏟아진다` },
};

export class Crowd {
  constructor(game) {
    this.game = game;
    this.base = 0;      // 월광파를 마지막으로 쓴 때의 처치 수
    this.wave = null;   // 퍼지는 중인 파동 { x, z, t, id }
    this.waveId = 0;
    this.rainUntil = 0;
    this.rainNext = 0;
    this.near = [];
    this.btn = document.getElementById('moonWave');
    this.btn.hidden = false;
    this.btn.onclick = () => this.press();
    this.shown = -1;
    this.flashEl = document.getElementById('flash');
    this.slowEnd = 0;   // 느려짐이 끝나는 때 (게임 시간)
    this.count = null;  // 한 번에 잡은 수를 세는 중 { kills, at }
  }

  /** 화면이 하얗게 번쩍 */
  flash(k) {
    const f = this.flashEl;
    f.style.transition = 'none'; f.style.opacity = k;
    requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = 0; });
  }

  /** 지금부터 ms(게임 시간) 뒤에 그동안 잡은 수를 알린다 */
  tally(now, ms) { this.count ??= { kills: this.game.stats.kills, at: now + ms }; }

  /** 유성우가 남은 시간 (ms) */
  rainLeft(now) { return Math.max(0, this.rainUntil - now); }

  /** 월광파가 찬 정도 (0~1) */
  get charge() { return this.wave ? 0 : Math.min(1, (this.game.stats.kills - this.base) / K.wave.kills); }

  press() {
    const g = this.game;
    if (g.state === 'play' && this.charge >= 1) this.fire(g.clock.now);
  }

  /** 월광파: 내 자리에서 달빛 파동이 퍼져 나간다 */
  fire(now) {
    const g = this.game;
    const p = g.player;
    const W = K.wave;
    this.wave = { x: p.x, z: p.z, t: 0, id: ++this.waveId };
    sfx.play('annihilate');
    g.marks.flash('ring', p.x, p.z, { r0: 30, r1: W.radius, life: W.ms, color: 0xffffff, alpha: 1 });
    g.marks.flash('ring', p.x, p.z, { r0: 10, r1: W.radius * 0.85, life: W.ms + 120, color: GOLD, alpha: 1 });
    g.marks.flash('disc', p.x, p.z, { r0: 80, r1: W.radius, life: W.ms + 200, color: 0xd9ccff, alpha: 1 });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.marks.bolt(p.x + Math.cos(a) * 150, p.z + Math.sin(a) * 150, GOLD);
    }
    g.fx.burst(p.x, p.y + 40, p.z, 60, GOLD, 520);
    g.impact.pop(p.x, p.y + 40, p.z, 420, 0xffffff, 320);
    g.fx.shake(20);
    g.hud.toast('월광파!', '#ffe9a0');
    this.flash(W.flash);
    this.tally(now, W.ms + 40);
    if (g.clock.scale === 1) { g.clock.scale = W.slowScale; this.slowEnd = now + W.slowMs; } // 잠깐 느려짐 (다른 느려짐 연출 중에는 건드리지 않는다)
    if (navigator.vibrate) navigator.vibrate(90);
  }

  /** (x, z) 둘레 r 안의 요괴를 쓸어버린다. mark: 파동이 같은 요괴를 두 번 치지 않게 */
  sweep(x, z, r, now, mark = 0, R = K) {
    const g = this.game;
    for (const e of g.enemies.within(x, z, r, this.near).slice()) {
      if (e.dead || (mark && e.waveMark === mark)) continue;
      e.waveMark = mark;
      // 문지기·수문장은 쓸어버리는 무기에 한 번에 죽지 않는다 (사용자 요청 '관문을 지키는 요괴가 너무 쉽게 죽는다')
      const dmg = e.def.boss ? e.maxHp * R.bossRatio : e.guard ? e.maxHp * (e.keeper ? R.bossRatio * 2 : R.eliteRatio * C3D.mission.sweepK) : e.elite ? e.maxHp * R.eliteRatio : e.hp + 1;
      e.tossK = K.tossK; // 멀리 날아간다
      g.enemies.damage(e, dmg, e.x - x, e.z - z, now);
      e.tossK = 1;
    }
  }

  /** 천뢰만상: 화면 안 모든 요괴에게 낙뢰 */
  skyThunder(now) {
    const g = this.game;
    const p = g.player;
    const R = K.storm.radius;
    sfx.play('annihilate');
    for (const e of g.enemies.within(p.x, p.z, R, this.near).slice(0, K.storm.bolts)) g.marks.bolt(e.x, e.z);
    g.marks.flash('disc', p.x, p.z, { r0: R * 0.4, r1: R, life: 420, color: 0xd6e6ff, alpha: 1 });
    g.marks.flash('ring', p.x, p.z, { r0: 40, r1: R, life: 380, color: 0xbcd4ff, alpha: 1 });
    g.impact.pop(p.x, p.y + 60, p.z, 520, 0xcfe2ff, 300);
    g.fx.shake(18);
    if (navigator.vibrate) navigator.vibrate(70);
    this.flash(K.wave.flash * 0.7);
    this.tally(now, 50);
    this.sweep(p.x, p.z, R, now);
  }

  /** 카드 효과. 화면에 띄울 글을 돌려준다 (이 파일의 카드가 아니면 null) */
  useCard(key, now) {
    if (key === 'skyThunder') { this.skyThunder(now); return '천뢰만상!'; }
    if (key === 'starRain') { this.rainUntil = now + K.rain.ms; this.rainNext = now; return `유성우! (${K.rain.ms / 1000}초)`; }
    return null;
  }

  /** 레벨업 카드 3장 가운데 한 장을 쓸어버리는 무기로 (요괴가 많이 몰려 있으면 훨씬 자주). 난수는 늘 두 번 쓴다 */
  offer(cards, rng) {
    const r = rng.next();
    const which = rng.next();
    const many = this.game.enemies.list.length >= K.many;
    const i = cards.length - 1;
    if (cards.length < 2 || cards[i].kind === 'fusion' || r >= (many ? K.cardChanceMany : K.cardChance)) return;
    const key = which < 0.5 ? 'skyThunder' : 'starRain';
    cards[i] = { key, ...CARDS[key], kind: 'item', isNew: false, rarity: 'legend' };
  }

  update(dt, now) {
    const g = this.game;
    const w = this.wave;
    if (this.slowEnd && now >= this.slowEnd) { this.slowEnd = 0; g.clock.scale = 1; }
    if (this.count && now >= this.count.at) {
      const n = g.stats.kills - this.count.kills;
      this.count = null;
      if (n >= K.praise) g.hud.toast(`${n}마리 격파!`, '#ffe9a0');
    }
    if (w) { // 파동이 퍼지며 닿는 요괴를 쓸어버린다
      w.t += dt / K.wave.ms;
      this.sweep(w.x, w.z, K.wave.radius * Math.min(1, w.t), now, w.id);
      if (w.t >= 1) { this.wave = null; this.base = g.stats.kills; }
    }
    if (now < this.rainUntil && now >= this.rainNext) { // 유성우: 요괴가 있는 자리로 별똥이 떨어진다
      this.rainNext = now + K.rain.everyMs;
      const p = g.player;
      const c = g.enemies.within(p.x, p.z, K.rain.range, this.near);
      const a = g.fxRng.next() * Math.PI * 2;
      const d = g.fxRng.range(60, K.rain.range * 0.7);
      const t = c.length ? c[Math.floor(g.rng.next() * c.length)] : null;
      const [x, z] = t ? [t.x, t.z] : [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
      const r = K.rain.blast;
      g.marks.bolt(x, z, GOLD);
      g.marks.flash('disc', x, z, { r0: r * 0.4, r1: r * 1.3, life: 300, color: 0xffc070, alpha: 1 });
      g.marks.flash('ring', x, z, { r0: r * 0.3, r1: r * 1.1, life: 340, color: GOLD, alpha: 1 });
      g.fx.burst(x, g.terrain.heightAt(x, z) + 16, z, 16, 0xffc070, 360);
      g.fx.shake(6);
      this.sweep(x, z, r, now, 0, K.rain);
    }
    if (g.autoRng && this.charge >= 1 && g.enemies.list.length >= K.many / 2) this.fire(now); // 자동 플레이(점검용)
    const pct = Math.floor(this.charge * 100);
    if (pct !== this.shown) {
      this.shown = pct;
      this.btn.style.setProperty('--p', `${pct}%`);
      this.btn.classList.toggle('full', pct >= 100);
      if (pct >= 100) { g.hud.toast('월광파 준비! 「월」을 누르세요', '#ffe9a0'); sfx.play('pick'); }
    }
  }

  dispose() { if (this.slowEnd) this.game.clock.scale = 1; this.flashEl.style.opacity = 0; this.btn.hidden = true; this.btn.onclick = null; }
}
