import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { SPELLS } from '../src/data/spells.js';
import { rollCards, recheckCard, readyFusion } from '../src/systems/cards.js';
import { C3D } from './config.js';
import { sfx } from '../src/systems/audio.js';

const GOLD = 0xffd36a;
const COLOR = { attack: 0xa9b8ff, support: 0x8fe0d0, item: 0xd9ccff, fusion: GOLD };
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

/** 카드 색: 전설·합일 금빛, 희귀 하늘색, 나머지는 종류 색 */
function cardColor(c) {
  if (c.color) return c.color; // 동료 카드: 그 동료의 색
  if (c.kind === 'fusion' || c.rarity === 'legend') return GOLD;
  if (c.rarity === 'rare') return 0x7fe0ff;
  return COLOR[c.kind] ?? COLOR.attack;
}

// 바닥에 떨어진 레벨업 카드 (2D와 같은 규칙: 레벨업 → 카드 3장이 둘레에 떨어짐 → 지나가며 주움, 3장 모두 주울 수 있음, 효과는 effectSec 동안)
// 3D에서는 빛기둥이 서 있어 멀리서도 보이고, 화면 밖 카드는 가장자리에 이름표가 붙는다.
export class FieldCards {
  constructor(game) {
    this.game = game;
    this.cfg = BALANCE.fieldCards;
    this.group = 0;
    this.list = [];
    this.free = [];
    this.v = new THREE.Vector3();
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 256;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.9)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 256);
    const side = c.createLinearGradient(0, 0, 64, 0); // 양옆으로 흐려지게
    side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.5, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = side; c.fillRect(0, 0, 64, 256);
    this.beamTex = new THREE.CanvasTexture(cv);
    this.cardGeo = new THREE.BoxGeometry(C3D.cards.w, C3D.cards.h, 2.5);
    this.gemGeo = new THREE.OctahedronGeometry(C3D.cards.w * 0.26);
  }

  make() {
    const K = C3D.cards;
    const sc = this.game.view.scene;
    const root = new THREE.Group();
    const card = new THREE.Mesh(this.cardGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    const gem = new THREE.Mesh(this.gemGeo, new THREE.MeshBasicMaterial({ color: 0x1a1640 }));
    gem.scale.z = 0.5;
    card.add(gem);
    const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.beamTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: K.beamAlpha }));
    beam.center.set(0.5, 0);
    beam.scale.set(K.beamW, K.beamH, 1);
    root.add(card, beam);
    sc.add(root);
    return { root, mesh: card, beam, ground: this.game.marks.plane('glow', 0xffffff, 0.8), tag: this.game.hud.tag() };
  }

  /** 레벨업 한 번 → 카드 무리 하나 */
  dropGroup(now) {
    const g = this.game;
    const rng = g.cardRng; // 카드 전용 난수 (같은 시드 = 같은 카드·같은 자리)
    const cards = rollCards(g.book, rng, 3, { companion: g.companion.card });
    g.crowd.offer(cards, rng); // 요괴가 몰려 있으면 쓸어버리는 무기 카드
    const p = g.player;
    const grp = ++this.group;
    const base = rng.next() * Math.PI * 2;
    cards.forEach((c, i) => {
      const a = base + (i * Math.PI * 2) / cards.length + (rng.next() - 0.5) * 0.6;
      const d = rng.range(this.cfg.minDist, this.cfg.maxDist);
      if (this.list.length >= this.cfg.max) { this.apply(c); return; } // 바닥이 가득 차면 바로 적용
      const o = this.free.pop() ?? this.make();
      Object.assign(o, { card: c, group: grp, born: now, x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d });
      g.world.clamp(o, 40); // 결계 안
      g.world.block(o, 30); // 장애물 밖
      const col = cardColor(c);
      const big = c.rarity === 'legend' || c.kind === 'fusion' ? 1.25 : 1;
      o.big = big;
      o.mesh.material.color.set(col);
      o.beam.material.color.set(col);
      o.ground.material.color.set(col);
      o.root.visible = o.ground.visible = true;
      const star = c.rarity === 'legend' ? '★' : c.rarity === 'rare' ? '☆' : '';
      const name = c.kind === 'fusion' ? `합일 ${c.name}` : c.isNew || c.kind === 'item' ? c.name : `${c.name} ${c.to}단계`;
      g.hud.tagSet(o.tag, star + name, hex(col));
      this.list.push(o);
    });
    g.marks.flash('ring', p.x, p.z, { r0: 20, r1: 150, life: 420, color: 0xbff0ff });
    g.fx.burst(p.x, p.y + 40, p.z, 20, 0xbff0ff, 280);
  }

  /** 가장 가까운 카드 (자동 플레이·점검용) */
  nearest() {
    const p = this.game.player;
    let best = null;
    let bd = Infinity;
    for (const o of this.list) { const d = (o.x - p.x) ** 2 + (o.z - p.z) ** 2; if (d < bd) { bd = d; best = o; } }
    return best;
  }

  update() {
    const g = this.game;
    const p = g.player;
    const r = this.cfg.pickRadius + p.radius + C3D.cards.pickPad;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i];
      if ((p.x - o.x) ** 2 + (p.z - o.z) ** 2 >= r * r) continue;
      const col = cardColor(o.card);
      const msg = this.apply(o.card); // 같은 무리의 다른 카드도 그대로 남는다 (3장 모두 주울 수 있게)
      g.marks.flash('ring', o.x, o.z, { r0: 14, r1: 90, life: 450, color: col });
      g.fx.burst(o.x, g.terrain.heightAt(o.x, o.z) + 30, o.z, 14, col, 300);
      g.hud.toast(msg, hex(col));
      o.root.visible = o.ground.visible = false;
      g.hud.tagSet(o.tag, '');
      this.list.splice(i, 1);
      this.free.push(o);
      return; // 한 걸음에 하나만
    }
  }

  /** t: 실제 시간(ms) */
  draw(t) {
    const g = this.game;
    const K = C3D.cards;
    let far = 0;
    for (const o of this.list) {
      const y = g.terrain.heightAt(o.x, o.z);
      o.root.position.set(o.x, y, o.z);
      o.mesh.position.y = K.float + Math.sin(t / 260 + o.x) * 4; // 둥실둥실
      o.mesh.rotation.y = t / 500 + o.z;
      o.mesh.scale.setScalar(o.big);
      g.marks.sit(o.ground, o.x, o.z, K.glow * (1 + 0.12 * Math.sin(t / 200 + o.x)));
      const off = g.hud.tagAt(o.tag, this.v.set(o.x, y + K.float + K.h, o.z));
      o.tag.style.visibility = off && ++far > C3D.hud.farTags ? 'hidden' : 'visible'; // 화면 밖 이름표는 몇 장만 (가장자리가 붐비지 않게)
    }
  }

  /** 카드 효과 적용 (효과는 effectSec 동안만). 화면에 띄울 글을 돌려준다 */
  apply(c) {
    const g = this.game;
    const book = g.book;
    const now = g.clock.now;
    const sec = `(${Math.round(book.effectMs() / 1000)}초)`;
    g.stats.cardPicks[c.key] = (g.stats.cardPicks[c.key] ?? 0) + 1;
    sfx.play(c.key === 'veil' ? 'veil' : 'pick');
    const crowd = g.crowd.useCard(c.key, now); // 천뢰만상 · 유성우
    if (crowd) return crowd;
    if (c.key === 'companion') { // 동료 카드: 동료가 함께 싸움
      g.companion.summon(now);
      return `${c.name}! ${BALANCE.companion.summon.durationMs / 1000}초 함께`;
    }
    if (c.key === 'compSpell') { // 전용 법술 카드 (인연 7단계): 동료의 지원 법술을 내가 직접
      g.companion.solo(now, book.effectMs());
      return `${c.name}! ${sec}`;
    }
    if (c.key === 'veil') { // 은형부: 잠깐 투명
      g.player.veilUntil = now + BALANCE.veil.durationMs;
      return `은형부! ${BALANCE.veil.durationMs / 1000}초 투명`;
    }
    if (c.kind === 'fusion') {
      if (readyFusion(book) === c.key) { this.fuse(c.key); return `합일 · ${c.name}! ${sec}`; }
    } else if (c.kind !== 'item') {
      const cur = recheckCard(book, { key: c.key, gain: c.gain });
      if (cur.usable) {
        book.addTimed(c.key, cur.to - cur.from, now);
        return cur.from === 0 ? `${c.name} 습득! ${sec}` : `${c.name} ${cur.to}단계! ${sec}`;
      }
    }
    g.player.heal(BALANCE.elixirHeal); // 영약 · 이미 쓸 수 없게 된 카드
    return `영약 · 체력 +${BALANCE.elixirHeal}`;
  }

  /** 합일 연출: 금빛 고리 + 큰 글씨 */
  fuse(key) {
    const g = this.game;
    const p = g.player;
    g.book.fuse(key, g.clock.now);
    g.stats.fusions.push(key);
    g.marks.flash('ring', p.x, p.z, { r0: 20, r1: 300, life: 750, color: GOLD });
    g.marks.flash('disc', p.x, p.z, { r0: 60, r1: 260, life: 600, color: GOLD, alpha: 0.9 });
    g.fx.burst(p.x, p.y + 40, p.z, 30, GOLD, 380);
    g.fx.shake(10);
    g.hud.banner(`${SPELLS[key].name}!`, '두 법술이 하나가 되었다');
  }
}
