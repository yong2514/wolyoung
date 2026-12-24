import { BALANCE } from '../src/config/balance.js';

// 부활: 쓰러지면 한 판에 한 번, 5초 안에 「다시 일어서기」를 누르면 체력 절반으로 일어난다.
// 일어나는 순간 둘레의 요괴를 쓸어내고(대형 요괴는 조금만 다침) 잠깐 무적.
const $ = (id) => document.getElementById(id);
const R = BALANCE.revive;

export class Revive {
  constructor(game) {
    this.game = game;
    this.used = 0;
    this.left = 0;
    this.shownAt = 0;
    this.near = [];
    $('reviveYes').onclick = () => { if (performance.now() - this.shownAt >= R.tapDelayMs) this.accept(); };
    $('reviveNo').onclick = () => { if (performance.now() - this.shownAt >= R.tapDelayMs) this.decline(); };
    this.show(false);
  }

  show(on) { $('revive').hidden = !on; }

  /** 주인공이 쓰러졌다. 부활이 남았으면 묻고 true (자동 플레이는 바로 일어난다) */
  offer() {
    const g = this.game;
    if (this.used >= R.freePerRun) return false;
    g.state = 'revive';
    g.input.reset();
    if (g.autoRng) { this.accept(); return true; }
    this.left = R.countdownSec * 1000;
    this.shownAt = performance.now();
    this.show(true);
    this.frame(0);
    return true;
  }

  /** 묻는 동안(게임은 멈춤): 남은 시간을 센다 */
  frame(delta) {
    this.left -= delta;
    $('reviveCount').textContent = String(Math.max(0, Math.ceil(this.left / 1000)));
    if (this.left <= 0) this.decline();
  }

  accept() {
    const g = this.game;
    if (g.state !== 'revive') return;
    const p = g.player;
    const now = g.clock.now;
    this.used++;
    this.show(false);
    p.hp = Math.ceil(p.maxHp * R.hpRatio);
    p.invulnUntil = now + R.invulnMs;
    for (const e of g.enemies.within(p.x, p.z, R.burstRadius, this.near).slice()) {
      if (e.def.boss) g.enemies.damage(e, e.maxHp * R.bossBurstRatio, e.x - p.x, e.z - p.z, now);
      else g.enemies.kill(e, e.x - p.x, e.z - p.z, now);
    }
    g.marks.flash('disc', p.x, p.z, { r0: 30, r1: R.burstRadius, life: 420, color: 0xfff4d0, alpha: 0.9 });
    g.marks.flash('ring', p.x, p.z, { r0: 20, r1: R.burstRadius, life: 600, color: 0xc9b8ff, alpha: 1 });
    g.fx.burst(p.x, p.y + 30, p.z, 40, 0xe6dcff, 260);
    g.fx.shake(14);
    g.hud.banner('다시 일어섰다', '잠깐 무적');
    g.input.reset();
    g.state = 'play';
  }

  decline() {
    const g = this.game;
    if (g.state !== 'revive') return;
    this.show(false);
    g.finish(false, '쓰러졌다');
  }
}
