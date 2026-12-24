import * as THREE from 'three';

// 동료의 지원 법술 (규칙·수치는 2D와 같다: balance_companion.js). c = Companion, cfg = c.skillCfg
//  cast(c, now): cooldownMs마다 한 번 · step(c, dt, now): 걸음마다 (함께 있을 때) · off(c): 떠날 때 그림 치우기
const unit = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);

export const SKILLS = {
  // 서하 · 천검결: 주인공 둘레 요괴 여러 마리에게 검이 떨어진다
  seoha: {
    cast(c, now) {
      const g = c.game;
      const p = g.player;
      const targets = g.enemies.within(p.x, p.z, c.skillCfg.radius, c.near);
      for (let k = 0; k < c.skillCfg.swords + (c.boost > 1 ? 2 : 0) && targets.length; k++) {
        const e = targets.splice(Math.floor(g.rng.next() * targets.length), 1)[0];
        c.drop(e.x, e.z, now);
        g.enemies.hit(e, c.skillCfg.damage * c.boost * g.book.damageMult, now);
      }
    },
  },

  // 운결 · 여우불: 주인공 둘레를 도는 불꽃. 닿은 요괴를 태운다
  ungyeol: {
    init(c) {
      const R = c.skillCfg.hitRadius;
      const geo = new THREE.ConeGeometry(R * 0.42, R * 1.3, 8).translate(0, R * 0.25, 0); // 불꽃: 흰 속 + 겉의 빛
      const mat = new THREE.MeshBasicMaterial({ color: 0xfff2e0, toneMapped: false });
      const glowGeo = new THREE.SphereGeometry(R * 0.85, 12, 8);
      const glow = new THREE.MeshBasicMaterial({ color: c.def.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      c.wisps = Array.from({ length: c.skillCfg.wisps + (c.boost > 1 ? 1 : 0) }, () => { const m = new THREE.Mesh(geo, mat); m.add(new THREE.Mesh(glowGeo, glow)); m.visible = false; c.game.view.scene.add(m); return m; });
      c.wispA = 0;
    },
    step(c, dt, now) {
      const g = c.game;
      const p = g.player;
      const S = c.skillCfg;
      c.wispA += (S.turnPerSec * dt) / 1000;
      c.wisps.forEach((m, i) => {
        const a = c.wispA + (i / c.wisps.length) * Math.PI * 2;
        const [x, z] = [p.x + Math.cos(a) * S.orbitRadius, p.z + Math.sin(a) * S.orbitRadius];
        m.visible = true;
        m.position.set(x, g.terrain.heightAt(x, z) + 26 + Math.sin(now / 160 + i) * 4, z);
        for (const e of g.enemies.within(x, z, S.hitRadius, c.near).slice()) {
          if ((e.wispAt ?? 0) > now) continue; // 같은 요괴는 hitEveryMs마다 한 번
          e.wispAt = now + S.hitEveryMs;
          g.enemies.hit(e, S.damage * c.boost * g.book.damageMult, now, x, z);
          g.stats.compCasts++;
        }
      });
    },
    off(c) { for (const m of c.wisps) m.visible = false; },
  },

  // 청란 · 회춘진: 발밑에 회복 장판. 안에 있으면 체력이 찬다
  cheongran: {
    init(c) {
      c.zone = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color: c.def.color, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
      c.zone.visible = false;
      c.zone.renderOrder = 2;
      c.game.view.scene.add(c.zone);
      c.zoneUntil = 0;
    },
    cast(c, now) {
      const g = c.game;
      const p = g.player;
      const S = c.skillCfg;
      c.zoneUntil = now + S.durationMs;
      c.zone.position.set(p.x, g.terrain.heightAt(p.x, p.z) + 3, p.z);
      c.zone.scale.setScalar(S.radius);
      c.zone.visible = true;
      g.marks.flash('ring', p.x, p.z, { r0: 10, r1: S.radius, life: 400, color: c.def.color, alpha: 0.9 });
    },
    step(c, dt, now) {
      const p = c.game.player;
      const S = c.skillCfg;
      if (now >= c.zoneUntil) { c.zone.visible = false; return; }
      c.zone.material.opacity = 0.24 + 0.08 * Math.sin(now / 200);
      if ((p.x - c.zone.position.x) ** 2 + (p.z - c.zone.position.z) ** 2 <= S.radius ** 2) p.heal((S.healPerSec * c.boost * dt) / 1000);
    },
    off(c) { c.zone.visible = false; c.zoneUntil = 0; },
  },

  // 묵진 · 봉마인: 둘레 요괴를 잠시 멈춘다 (대형 요괴는 느려지기만)
  mukjin: {
    cast(c, now) {
      const g = c.game;
      const p = g.player;
      const S = c.skillCfg;
      g.marks.flash('ring', p.x, p.z, { r0: 20, r1: S.radius, life: 450, color: c.def.color, alpha: 1 });
      g.marks.flash('disc', p.x, p.z, { r0: 20, r1: S.radius, life: 300, color: c.def.color, alpha: 0.35 });
      for (const e of g.enemies.within(p.x, p.z, S.radius, c.near).slice()) {
        if (e.def.boss) g.enemies.slow(e, S.bossSlow, S.stunMs * c.boost, now); else g.enemies.stun(e, S.stunMs * c.boost, now);
        g.enemies.hit(e, S.damage * c.boost * g.book.damageMult, now);
      }
    },
  },
};
