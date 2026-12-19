import { FONT } from '../config/display.js';
import { BALANCE } from '../config/balance.js';
import { COMPANIONS } from '../data/companions.js';
import { SPELLS } from '../data/spells.js';
import { makeCompanionTextures } from '../scenes/companionTextures.js';
import { makeCompanionTextures2 } from '../scenes/companionTextures2.js';
import { formatTime } from './overlays.js';

const CW = 1080;
const CH = 1920;
const BIG = 4; // 동료 그림을 이 배수로 다시 그린다 (크게 늘려도 흐리지 않게)
const withName = (n) => n + ((n.charCodeAt(n.length - 1) - 0xac00) % 28 ? '과' : '와'); // 받침이 있으면 '과'
const css = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** 판이 끝난 순간의 기록 (무한 모드로 이어 가도 바뀌지 않게 따로 적어 둔다) */
export function takeRecord(sc, score, cleared) {
  return {
    score, cleared, comp: sc.companion.key, realm: sc.realm.index, timeMs: sc.clock.now, kills: sc.stats.kills,
    region: sc.regionIndex, sima: sc.sima, diff: sc.diffIndex, seed: sc.seed, rule: sc.ruleIndex, daily: sc.daily?.day ?? '',
    spells: sc.book.order.map((k) => `${SPELLS[k].name} ${sc.book.level(k)}`),
  };
}

function bigPortrait(scene, key) {
  const name = `${key}Big`;
  if (!scene.textures.exists(name)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const tex = (k, w, h, draw) => {
      if (k !== key) return;
      g.clear();
      g.scaleCanvas(BIG, BIG);
      draw(g);
      g.generateTexture(name, w * BIG, h * BIG);
    };
    makeCompanionTextures(scene, tex);
    makeCompanionTextures2(tex);
    g.destroy();
  }
  return scene.textures.get(name).getSourceImage();
}

/** 기록 카드 (9:16 세로 그림): 동료 · 경지 · 점수 · 시간 · 처치 · 법술 조합 · 게임 주소 */
export function drawRecordCard(scene, r, nick) {
  const canvas = document.createElement('canvas');
  canvas.width = CW;
  canvas.height = CH;
  const c = canvas.getContext('2d');
  const text = (s, x, y, size, color, weight = 'bold', maxW = CW - 120) => {
    c.font = `${weight} ${size}px ${FONT}`;
    c.fillStyle = color;
    c.fillText(s, x, y, maxW);
  };
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  // 밤하늘 · 보름달
  const sky = c.createLinearGradient(0, 0, 0, CH);
  sky.addColorStop(0, '#0b0f26');
  sky.addColorStop(0.55, '#232a5e');
  sky.addColorStop(1, '#0b0f26');
  c.fillStyle = sky;
  c.fillRect(0, 0, CW, CH);
  const glow = c.createRadialGradient(CW / 2, 600, 260, CW / 2, 600, 560);
  glow.addColorStop(0, 'rgba(185,166,232,0.45)');
  glow.addColorStop(1, 'rgba(185,166,232,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, CW, CH);
  c.fillStyle = '#6a64a8'; // 동료의 은발과 겹치지 않게 짙은 보랏빛 달
  c.beginPath(); c.arc(CW / 2, 600, 345, 0, Math.PI * 2); c.fill();

  text('월영', CW / 2, 120, 110, '#eef0ff');
  text(r.cleared ? '봉인 성공!' : '달그림자 아래, 봉인을 지켜라', CW / 2, 212, 40, r.cleared ? '#ffd36a' : '#b9a6e8');

  const def = COMPANIONS[r.comp];
  const img = bigPortrait(scene, def.portrait);
  c.drawImage(img, CW / 2 - 320, 265, 640, 768);

  // 기록 판
  c.fillStyle = 'rgba(16,21,50,0.95)';
  c.strokeStyle = '#b9a6e8';
  c.lineWidth = 4;
  c.beginPath(); c.rect(60, 1000, CW - 120, 760); c.fill(); c.stroke();
  text(`${nick} · ${withName(def.name)} 함께`, CW / 2, 1058, 40, css(def.color));
  text(`${r.score.toLocaleString('ko-KR')}점`, CW / 2, 1168, 140, '#ffffff');
  const realm = BALANCE.realms.list[r.realm];
  text(`${realm.name} 경지`, CW / 2, 1285, 62, css(realm.color));
  text([r.daily ? `오늘의 도전 ${r.daily.slice(5).replace('-', '.')}` : BALANCE.regions[r.region].name, r.sima && `심마 ${r.sima}단계`,
    r.rule && BALANCE.sky[r.rule - 1].name].filter(Boolean).join(' · '), CW / 2, 1356, 36, '#b9a6e8');
  text(`버틴 시간 ${formatTime(r.timeMs)}   ·   처치 ${r.kills.toLocaleString('ko-KR')}`, CW / 2, 1430, 44, '#dfe4f2');

  // 법술 조합: 폭에 맞춰 줄을 나눈다
  text('마지막 법술', CW / 2, 1512, 34, '#8a90b0');
  c.font = `bold 38px ${FONT}`;
  const rows = [''];
  for (const s of r.spells) {
    const next = rows[rows.length - 1] ? `${rows[rows.length - 1]}  ·  ${s}` : s;
    if (c.measureText(next).width <= CW - 200) rows[rows.length - 1] = next; else rows.push(s);
  }
  rows.slice(0, 4).forEach((s, i) => text(s, CW / 2, 1570 + i * 52, 38, '#ffe7a8', 'bold', CW - 180));

  text('이 기록, 넘어볼래?', CW / 2, 1812, 40, '#dfe4f2');
  text(`${location.host}${location.pathname}`.replace(/\/$/, ''), CW / 2, 1866, 36, '#b9a6e8');
  return canvas;
}
