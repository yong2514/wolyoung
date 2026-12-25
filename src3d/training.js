import { BALANCE } from '../src/config/balance.js';
import { upgradeLevel, upgradeCost, buyUpgrade, upgradeText } from '../src/systems/meta.js';
import { loadSave, writeSave, TRAIN_KEYS } from './save.js';

// 수련 (판 밖 성장, 규칙·값은 2D와 같은 것: balance_meta.js · systems/meta.js): 판이 끝나면 선옥을 받고, 선옥으로 영구 강화를 산다.
const $ = (id) => document.getElementById(id);
const U = BALANCE.meta.upgrades;

/** 이번 판에서 받는 선옥. 첫 판은 가장 싼 수련 하나를 할 수 있을 만큼은 준다 */
export function runSeonok(g, win, firstRun) {
  const S = BALANCE.meta.seonok;
  const v = Math.floor(g.clock.now / 1000 / S.perSeconds) + Math.floor(g.stats.kills / S.perKills) + (g.placeIndex + (win ? 1 : 0)) * S.perPlace + (win ? S.clear : 0) + g.stats.seonok; // + 보물상자에서 나온 선옥
  return firstRun ? Math.max(v, S.firstRun) : Math.round(v * g.sky.seonok * g.region.seonok * (1 + BALANCE.sima.seonok * g.sima)); // 천기 · 지역 · 심마: 받는 선옥
}

/** 판을 시작할 때 수련 효과를 준다 */
export function applyTraining(g, save) {
  const L = (k) => upgradeLevel(save, k);
  g.player.metaHp = L('hp') * U.hp.per;
  g.trainAtk = 1 + L('atk') * U.atk.per; // 장소를 옮겨도 남는다 (places.powerUp)
  g.book.damageMult *= g.trainAtk;
  g.metaMagnet = 1 + L('magnet') * U.magnet.per;
  g.book.effectBonusMs = L('duration') * U.duration.per * 1000;
  if (L('start') >= 1) g.book.learn('thunder', 1);
  if (L('start') >= 2) g.book.learn('flyingSword', 2);
  if (L('start') >= 3) g.book.learn('lotus', 1);
  g.book.applySupports();
  g.player.hp = g.player.maxHp;
}

/** 가장 가까운 다음 목표 한 줄 */
export function nextGoal(save) {
  let best = null;
  for (const key of TRAIN_KEYS) {
    const cost = upgradeCost(save, key);
    if (cost !== null && (!best || cost - save.seonok < best.need)) best = { key, need: cost - save.seonok };
  }
  if (!best) return '수련을 모두 마쳤어요!';
  return best.need <= 0 ? `「수련」에서 ${U[best.key].name} 수련을 할 수 있어요!` : `선옥 ${best.need}개 더 모으면 ${U[best.key].name} 수련`;
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 수련 화면을 연다. 닫으면 onClose(저장) */
export function openTraining(onClose) {
  const draw = () => {
    const s = loadSave();
    $('trainJade').textContent = `선옥 ${s.seonok}개`;
    const list = $('trainList');
    list.replaceChildren();
    for (const key of TRAIN_KEYS) {
      const u = U[key];
      const lv = upgradeLevel(s, key);
      const cost = upgradeCost(s, key);
      const row = el('div', 'row');
      const info = el('div', 'info');
      info.append(el('b', '', `${u.name} ${lv}/${u.max}`), el('span', '', cost === null ? `${u.unit} ${upgradeText(s, key)}` : `${u.unit} ${upgradeText(s, key)} → ${upgradeText(s, key, lv + 1)}`));
      const btn = el('button', '', cost === null ? '끝' : `선옥 ${cost}`);
      btn.disabled = cost === null || s.seonok < cost;
      btn.onclick = () => { const now = loadSave(); if (buyUpgrade(now, key)) { writeSave(now); draw(); } };
      row.append(info, btn);
      list.append(row);
    }
  };
  $('trainClose').onclick = () => { $('train').hidden = true; onClose(loadSave()); };
  draw();
  $('train').hidden = false;
}
