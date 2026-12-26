import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';
import { Terrain } from './terrain.js';
import { World } from './world.js';
import { Physics } from './physics.js';
import { Nav } from './nav.js';
import { sfx } from '../src/systems/audio.js';

// 장소 (game.js에서 나눔): 만들기 · 끝없는 공간(recenter) · 다음 장소로 옮기기 · 장소마다 강해짐. 규칙은 2D arena.js와 같다. g = 한 판(Game)

/** 장소 만들기: 땅 · 장애물 · 물리 · 길 찾기 (옮길 때는 앞 장소 것을 치운다) */
export function enterPlace(g, i, duel = null) {
  const sc = g.view.scene;
  if (g.world) {
    g.corpses.clear();
    g.jars.clear();
    g.chests.clear();
    sc.remove(g.world.group, g.terrain.mesh);
    g.physics.dispose();
    g.nav.crowd.destroy();
    g.nav.navMesh.destroy();
  }
  const look = duel?.look ?? C3D.regionLooks[g.regionIndex]?.[i] ?? C3D.places[i]; // duel: 결전장 (장애물 없음 · 평평한 땅)
  if (g.duelRing) g.duelRing.visible = g.duelFloor.visible = false;
  g.placeIndex = i;
  g.place = (g.region.places ?? BALANCE.arena.places)[i]; // 지역마다 네 장소
  g.placeStart = g.clock.now;
  g.view.setMood(look);
  g.terrain = new Terrain((g.seed % 100000) + i * 101, BALANCE.arena, { ...C3D.terrain, ...(duel ? { hillAmp: duel.hillAmp } : { lane: { half: C3D.road.half, slope: C3D.road.slope, bank: C3D.road.kinds[i].bank } }), colors: look.ground });
  sc.add(g.terrain.mesh);
  g.world = new World(g, g.place, i, look, duel ? 0 : undefined);
  if (!duel) g.mission?.start(); // 새 장소의 길 (관문)
  // 물리·길 찾기 판: 한 장 + 둘레 여유만큼. 주인공이 멀리 가면 가운데를 옮긴다 (recenter)
  const [hw, hh] = [BALANCE.arena.width / 2 + C3D.region.margin, BALANCE.arena.height / 2 + C3D.region.margin];
  const images = g.world.images(hw, hh);
  g.physics = new Physics(g.terrain, images, C3D.corpse.cap + C3D.jar.shardCap, hw, hh); // 쓰러진 요괴 + 항아리 조각
  g.nav = new Nav(hw, hh, images, C3D.enemyCap + 6, C3D.nav);
}

/** 공간에 끝이 없다: 주인공이 판 가운데에서 멀어지면 물리·길 찾기 판의 가운데를 주인공이 있는 장으로 옮긴다. 땅과 장애물이 되풀이되므로 보이는 것은 그대로 */
export function recenter(g) {
  const A = BALANCE.arena;
  const p = g.player;
  const n = g.nav;
  const S = C3D.region.shift;
  if (Math.abs(p.x - n.ox) <= A.width / 2 + S && Math.abs(p.z - n.oz) <= A.height / 2 + S) return;
  n.ox = Math.round(p.x / A.width) * A.width;
  n.oz = Math.round(p.z / A.height) * A.height;
  g.corpses.clear(true);
  g.jars.clear(true);
  g.physics.ox = n.ox; g.physics.oz = n.oz;
  for (const e of g.enemies.list) {
    if (!n.inside(e.x, e.z, 30)) { g.enemies.relocate(e, g.clock.now); continue; }
    g.enemies.place(e);
    if (!e.hold) n.goto(e.agent, p.x, p.z);
  }
}

/** 다음 장소로: 어두워졌다가 → 새 장소 → 밝아진다 */
export function travel(g) {
  const i = g.placeIndex + 1;
  const ms = BALANCE.arena.fadeMs;
  g.state = 'travel';
  g.input.reset();
  g.hud.fade(true);
  sfx.play('travel');
  setTimeout(() => {
    if (g.disposed) return;
    moveEverything(g, i);
    powerUp(g, i);
    g.hud.fade(false);
    g.hud.banner(g.place.name, `${i + 1}번째 장소 · 주인공도 요괴도 강해졌다`);
    setTimeout(() => { if (!g.disposed && g.state === 'travel') g.state = 'play'; }, ms);
  }, ms);
}

export function moveEverything(g, i, duel = null) {
  const p = g.player;
  for (const e of g.enemies.list.slice()) g.enemies.remove(e); // 남은 요괴·탄은 사라짐
  g.bullets.list.length = 0;
  g.bosses.clearZones();
  let xp = 0; // 바닥 구슬은 모두 영기로
  for (const o of g.orbs.list) xp += o.value;
  g.orbs.list.length = 0;
  if (xp) g.gainXp(xp);
  enterPlace(g, i, duel);
  p.x = 0; p.z = 0; // 주인공은 가운데로, 카드는 새 장소 안 다른 자리로
  p.update(0, { x: 0, z: 0 }, g.clock.now);
  for (const c of g.cards.list) {
    const a = g.rng.next() * Math.PI * 2;
    const d = g.rng.range(BALANCE.fieldCards.minDist, BALANCE.fieldCards.maxDist);
    c.x = Math.cos(a) * d; c.z = Math.sin(a) * d;
    g.world.clamp(c, 40);
    g.world.block(c, 30);
  }
  g.view.follow(0, p.y, 0, true);
}

/** 장소마다 강해짐: 주인공 공격력·최대 체력, 요괴 체력·공격력·영기 */
export function powerUp(g, i) {
  const P = BALANCE.arena.power;
  g.book.damageMult = (1 + P.playerDamage * i) * (g.trainAtk ?? 1) * (g.realm?.mult ?? 1) * g.sky.playerDamage; // 장소 × 수련 × 경지 × 천기
  g.player.bonusHp = P.playerHp * i;
  g.book.applySupports();
  g.player.heal(P.playerHp);
  g.enemies.hpMult = (1 + P.enemyHp * i) * g.region.enemyHp * (1 + BALANCE.sima.enemyHp * g.sima); // 장소 × 지역 × 심마
  g.enemies.dmgMult = (1 + P.enemyDamage * i) * g.region.enemyDamage * (1 + BALANCE.sima.enemyDamage * g.sima);
  g.enemies.orbMult = 1 + P.orbValue * i;
}
