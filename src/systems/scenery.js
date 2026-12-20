import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';

// 깊이감을 주는 꾸밈 (게임 흐름과 무관, 난수 안 씀):
//  바닥의 큰 얼룩·달빛(bgshade) · 주인공 발밑 빛 · 결계 벽에서 번지는 빛 · 화면 앞을 떠다니는 빛가루(가까워서 더 빨리 흐름)
const hash = (i) => { const s = Math.sin(i * 91.7 + 13.3) * 43758.5453; return s - Math.floor(s); };

export class Scenery {
  constructor(scene) {
    this.scene = scene;
    const C = BALANCE.feel.scenery;
    this.cfg = C;
    this.shade = scene.add.tileSprite(0, 0, W, H, 'bgshade').setTileScale(C.shadeScale).setOrigin(0).setScrollFactor(0).setDepth(-9);
    this.light = scene.add.image(0, 0, 'groundLight').setDepth(1).setBlendMode('ADD').setAlpha(C.lightAlpha);
    const ar = scene.arena;
    const [w, h] = [ar.x1 - ar.x0, ar.y1 - ar.y0];
    const glow = (x, y, len, rot) => scene.add.image(x, y, 'wallGlow').setOrigin(0.5, 1).setRotation(rot).setDisplaySize(len, C.wallGlow).setDepth(3).setBlendMode('ADD');
    this.walls = [glow(0, ar.y0, w, Math.PI), glow(0, ar.y1, w, 0), glow(ar.x0, 0, h, Math.PI / 2), glow(ar.x1, 0, h, -Math.PI / 2)];
    this.motes = [];
    for (let i = 0; i < C.motes; i++) {
      this.motes.push({ img: scene.add.image(0, 0, 'mote').setScrollFactor(0).setDepth(139).setBlendMode('ADD'), i, near: 1.15 + hash(i) * 0.5 });
    }
    this.setPlace(ar.place);
  }

  setPlace(pl) {
    this.light.setTint(pl.wall);
    for (const g of this.walls) g.setTint(pl.wall);
    for (const m of this.motes) m.img.setTint(pl.wall).setScale(0.5 + hash(m.i + 50) * 0.9);
  }

  /** t: 실제 시간(ms) */
  update(t) {
    const sc = this.scene;
    const cam = sc.cameras.main;
    const p = sc.player;
    const C = this.cfg;
    this.shade.tilePositionX = cam.scrollX / C.shadeScale;
    this.shade.tilePositionY = cam.scrollY / C.shadeScale;
    this.light.setPosition(p.x, p.y + 18).setScale(1 + 0.05 * Math.sin(t / 400));
    const pulse = C.wallAlpha * (0.8 + 0.2 * Math.sin(t / 700));
    for (const g of this.walls) g.setAlpha(pulse);
    for (const m of this.motes) { // 천천히 위로 흐르고, 걸으면 바닥보다 빨리 지나간다
      const x = hash(m.i) * W + Math.sin(t / 2300 + m.i) * 14 - cam.scrollX * m.near;
      const y = hash(m.i + 20) * H - (t / 1000) * (5 + hash(m.i + 30) * 9) - cam.scrollY * m.near;
      m.img.setPosition(((x % W) + W) % W, ((y % H) + H) % H).setAlpha(C.moteAlpha * (0.45 + 0.55 * Math.sin(t / 900 + m.i * 2.1) ** 2));
    }
  }
}
