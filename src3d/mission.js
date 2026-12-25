import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';

// 장소 임무 (사용자 요청): 시간 버티기가 아니라, 요괴를 종류별로 정해진 수만큼 잡으면 그 장소가 끝나고 요괴왕과 싸운다.
// 수치는 C3D.mission. 'chaser'는 쫓아오는 요괴(잡귀~혈귀)를 한데 묶은 것. 지역마다 요괴 조합이 달라(swap) 임무의 종류도 바뀐다
const M = C3D.mission;
const CHASERS = new Set(BALANCE.enemies.tiers.map((t) => t.key));

export class Mission {
  constructor(game) {
    this.game = game;
    this.start();
  }

  /** 새 장소의 임무 */
  start() {
    const g = this.game;
    const want = M.places[g.placeIndex] ?? {};
    const by = new Map();
    for (const [k, n] of Object.entries(want)) {
      const key = g.region.swap[k] ?? k; // 이 지역에서 대신 나오는 요괴
      const it = by.get(key) ?? { key, name: key === 'chaser' ? M.chaserName : BALANCE.enemies.types[key].name, need: 0, n: 0 };
      it.need += n;
      by.set(key, it);
    }
    this.items = [...by.values()];
    this.done = !this.items.length;
    this.doneAt = 0;
  }

  /** 요괴 하나를 잡았다 */
  count(e) {
    if (this.done) return;
    const g = this.game;
    const it = this.items.find((i) => i.key === (CHASERS.has(e.key) ? 'chaser' : e.key));
    if (!it || it.n >= it.need) return;
    it.n++;
    if (it.n >= it.need) g.hud.toast(`${it.name} 임무 완수!`, '#ffd36a');
    if (this.items.every((i) => i.n >= i.need)) {
      this.done = true;
      this.doneAt = g.clock.now;
      g.player.heal(g.player.maxHp * M.heal);
      g.cards.dropGroup(g.clock.now); // 임무 보상 카드
      g.hud.banner('임무 완수!', '체력 회복 · 이 장소의 요괴왕이 온다');
    }
  }

  /** 임무를 끝내고 요괴왕을 부를 때가 되었나 */
  ready(now) { return this.done && now >= this.doneAt + M.delayMs; }

  /** 임무가 진행된 정도 (0~1) */
  get ratio() {
    let [n, need] = [0, 0];
    for (const i of this.items) { n += i.n; need += i.need; }
    return need ? n / need : 1;
  }

  /** 아직 덜 잡은 특수 요괴가 가끔 더 나오게 (임무가 막히지 않게). 난수는 늘 한 번 쓴다 */
  wanted(rng) {
    const r = rng.next();
    if (this.done || r >= M.bias) return null;
    const left = this.items.filter((i) => i.key !== 'chaser' && i.n < i.need);
    return left.length ? left[Math.floor((r / M.bias) * left.length)].key : null;
  }

  /** 화면 위 글: "잡귀 무리 12/30 · 돌진귀 ✓" */
  text() {
    if (this.done) return '';
    return this.items.map((i) => (i.n >= i.need ? `${i.name} ✓` : `${i.name} ${i.n}/${i.need}`)).join(' · ');
  }
}
