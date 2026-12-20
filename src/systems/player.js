import { BALANCE } from '../config/balance.js';
import { sfx } from './audio.js';
import { facing, footOrigin, personFrame, setFrame } from './sheets.js';

const FOOT = 22; // 기준점(몸 가운데)에서 발까지

// 플레이어 "월영": 이동, 체력, 맞기, 맞은 뒤 무적, 은형(투명)
export class Player {
  constructor(scene) {
    const cfg = BALANCE.player;
    this.scene = scene;
    this.x = 0;
    this.y = 0;
    this.dirX = 0; // 마지막으로 움직인 방향
    this.dirY = 0;
    this.radius = cfg.radius;
    this.speed = cfg.speed;
    this.maxHp = cfg.maxHp;
    this.hp = cfg.maxHp;
    this.bonusHp = 0;      // 장소마다 강해짐 (arena.powerUp)
    this.invulnUntil = 0;
    this.veilUntil = 0;         // 은형부: 이때까지 투명 (부딪쳐도 안 다침)
    this.shadow = scene.add.image(0, 0, 'shadow').setDepth(2).setScale(0.8); // 발밑 그림자
    this.aura = scene.add.image(0, 0, 'aura').setDepth(19);
    this.auraScale = 1; // 경지가 오를수록 커짐 (realm.js)
    this.sprite = scene.add.image(0, 0, 'player').setDepth(20).setOrigin(0.5, footOrigin('player', FOOT)); // 기준점 = 몸 가운데
    this.lookX = 0;        // 바라보는 쪽 (손가락이 떨려도 부드럽게)
    this.lookY = 1;
    this.dir = 0;
    this.walkT = 0; // 걷는 동안 통통 튀는 시간
  }

  veiled(now) { return now < this.veilUntil; }

  /** move: 방향(-1~1, 자동 플레이) 또는 direct면 이번 걸음에 움직일 거리(px, 손가락 따라 움직이기) */
  update(dt, move, now) {
    const s = dt / 1000;
    const mx = move.direct ? move.x : move.x * this.speed * s;
    const my = move.direct ? move.y : move.y * this.speed * s;
    const m = Math.hypot(mx, my);
    if (m > 0.05) {
      this.x += mx;
      this.y += my;
      this.dirX = mx / m;
      this.dirY = my / m;
      const turn = BALANCE.feel.anim.turn; // 가는 쪽을 본다 (앞·옆·뒤)
      this.lookX += (this.dirX - this.lookX) * turn;
      this.lookY += (this.dirY - this.lookY) * turn;
      this.dir = facing(this.lookX, this.lookY, this.dir);
      if (Math.abs(this.lookX) > 0.08) this.sprite.flipX = this.lookX < 0;
      this.walkT += dt;
      this.stillT = 0;
    } else if ((this.stillT = (this.stillT ?? 0) + dt) > 80) { // 손가락이 잠깐 멈춘 것은 걷기로 본다
      this.walkT = 0;
    }
    // 걷기 8장(옷자락·머리카락이 날림), 멈추면 숨쉬는 4장
    setFrame(this.sprite, personFrame(this.dir, this.walkT, now));
    this.sprite.setPosition(this.x, this.y);
    this.shadow.setPosition(this.x, this.y + FOOT);
    this.aura.setPosition(this.x, this.y).setScale(this.auraScale * (1 + 0.08 * Math.sin(now / 250)));
    // 은형: 반투명으로 일렁임 · 맞은 뒤 무적: 깜빡임
    if (this.veiled(now)) this.sprite.setAlpha(BALANCE.veil.alpha + 0.12 * Math.sin(now / 90));
    else this.sprite.setAlpha(now < this.invulnUntil && Math.floor(now / 70) % 2 ? 0.35 : 1);
  }

  heal(amount) {
    if (this.hp <= 0) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  /** contact: 요괴 몸에 부딪힘 (은형 중이면 안 다침) */
  hurt(dmg, now, contact = false) {
    const sc = this.scene;
    if (sc.god || sc.realm.breaking || now < this.invulnUntil || this.hp <= 0) return; // 돌파 연출 중 무적
    if (contact && this.veiled(now)) return;
    if (sc.firstRun.hpFloor() && this.hp - dmg < 1) { // 첫 판: 요황 전에는 1 밑으로 안 내려감
      this.hp = 1;
      sc.firstRun.onHitFloor(now); // 잠깐 흑백 + "버텨라." (말은 8초에 한 번)
      this.invulnUntil = now + BALANCE.player.hurtInvulnMs;
      return;
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnUntil = now + BALANCE.player.hurtInvulnMs;
    sc.effects.number(this.x, this.y - 26, Math.round(dmg), '#ff6b4a');
    sc.effects.shake('hurt');
    sc.effects.vibrate(BALANCE.feel.vibrateHurtMs);
    sfx.play('hurt');
  }
}
