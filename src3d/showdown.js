import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';
import { modelMaterial } from './assets.js';
import { moveEverything } from './places.js';
import { sfx } from '../src/systems/audio.js';

// 결전 (사용자 요청): 장소의 대형 요괴를 쓰러뜨리면 화면이 바뀌어 둥근 결전장에서 초대형 요괴와 1대1로 싸운다.
// 이기면 그 장소가 끝나고 다음 장소로 간다. 마지막 장소는 요황이 그 자리를 맡는다. 수치는 C3D.duel
const D = C3D.duel;
const $ = (id) => document.getElementById(id);

function versus(on, name = '', sub = '') {
  const v = $('versus');
  v.hidden = !on;
  if (on) { $('vsName').textContent = name; $('vsSub').textContent = sub; }
}

/** 결전장 꾸미기: 둘레 빛 고리 + 등불. 고리 밖으로는 나갈 수 없다 */
function buildArena(g) {
  g.world.ringR = D.ring;
  g.duelRing ??= g.marks.plane('white', D.ringColor, 0.95, true);
  g.duelFloor ??= g.marks.plane('glow', D.ringColor, 0.16);
  g.duelRing.visible = g.duelFloor.visible = true;
  g.marks.sit(g.duelRing, 0, 0, D.ring);
  g.marks.sit(g.duelFloor, 0, 0, D.ring * 1.25);
  const mat = modelMaterial({ flat: true, rimK: 0.6 });
  for (let k = 0; k < D.lanterns; k++) {
    const a = (k / D.lanterns) * Math.PI * 2;
    const m = new THREE.Mesh(g.models.prop_lantern[0], mat);
    const [x, z] = [Math.cos(a) * (D.ring + 34), Math.sin(a) * (D.ring + 34)];
    m.position.set(x, g.terrain.heightAt(x, z) - 1, z);
    m.scale.setScalar(1.5);
    g.world.group.add(m); // 다음 장소로 갈 때 함께 치워진다
  }
}

/** 결전을 시작한다. 이 장소에 결전이 없거나 이미 치렀으면 false (→ 다음 장소로) */
export function beginShowdown(g) {
  const def = D.giants[g.placeIndex];
  if (!def || g.endless || g.dueling) return false;
  const ms = BALANCE.arena.fadeMs;
  const placeName = g.place.name;
  g.showdown = { place: g.placeIndex };
  g.state = 'travel';
  g.input.reset();
  g.hud.fade(true);
  sfx.play('travel');
  versus(true, def.name, `${placeName}의 요괴왕 · 1대1`);
  setTimeout(() => {
    if (g.disposed) { versus(false); return; }
    moveEverything(g, g.placeIndex, D); // 같은 장소 번호로 결전장을 만든다 (요괴·탄은 사라지고 구슬은 영기로)
    buildArena(g);
    const now = g.clock.now;
    const e = g.enemies.spawnAt(def.key, 0, -D.startDist, now, false, true);
    e.ai.next = now + D.firstPatternMs;
    e.ai.summonAt = Infinity; // 1대1: 부하를 부르지 않는다
    g.bosses.current = e;
    g.stats.bosses++;
    g.waveLabel = `결전 · ${def.name}`;
    setTimeout(() => {
      versus(false);
      if (g.disposed) return;
      g.hud.fade(false);
      g.hud.banner(`결전! ${def.name}`, '등 뒤가 급소다 · 쓰러뜨리면 다음 관문으로');
      g.fx.shake(14);
      sfx.play('annihilate');
      setTimeout(() => { if (!g.disposed && g.state === 'travel') g.state = 'play'; }, ms);
    }, D.introMs);
  }, ms);
  return true;
}
