import { BALANCE } from '../src/config/balance.js';
import { COMPANIONS, COMPANION_KEYS } from '../src/data/companions.js';
import { loadSave, writeSave } from './save.js';
import { bondText } from './progress.js';
import { regionLine } from './bossPatterns.js';

// 동료 고르기 (시작 화면): 요황을 봉인한 횟수로 새 동료를 만난다 (2D와 같은 값: balance companion.unlockClears). 고른 동료의 카드가 판에 나온다.
const $ = (id) => document.getElementById(id);
const need = (k) => BALANCE.companion.unlockClears[k];
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;

export const met = (clears, k) => clears >= need(k);

/** 이번 봉인으로 새로 만난 동료 이름들 */
export function newlyMet(before, after) {
  return COMPANION_KEYS.filter((k) => !met(before, k) && met(after, k)).map((k) => COMPANIONS[k].name);
}

/** 고른 동료 (아직 못 만난 동료면 서하) */
export function chosen(save) { return met(save.clears, save.companion) ? save.companion : 'seoha'; }

/** 동료 줄을 그린다. 한 판도 안 했으면 숨긴다 (첫 판이 끝날 때까지 메뉴 없음) */
export function drawRoster() {
  const s = loadSave();
  const box = $('roster');
  box.hidden = s.runs === 0;
  const row = $('rosterRow');
  row.replaceChildren();
  const pick = chosen(s);
  for (const k of COMPANION_KEYS) {
    const d = COMPANIONS[k];
    const ok = met(s.clears, k);
    const b = document.createElement('button');
    b.textContent = ok ? `${d.name} ${s.bonds[k]}` : `봉인 ${need(k)}번`; // 이름 + 인연 단계
    b.disabled = !ok;
    if (ok) b.style.borderColor = css(d.color);
    if (k === pick) b.className = 'on';
    b.onclick = () => { const now = loadSave(); now.companion = k; writeSave(now); drawRoster(); };
    row.append(b);
  }
  const d = COMPANIONS[pick];
  drawRegions(s);
  $('rosterText').textContent = `함께할 동료: ${d.name} · ${d.skill} — ${d.skillDesc}\n${bondText(s, pick)}`;
}

/** 지역을 여는 데 필요한 봉인 횟수 (기억 조각 10개마다) · 고른 지역 */
const regionNeed = (i) => i * BALANCE.shard.perRegion;
export function chosenRegion(save) { return save.clears >= regionNeed(save.region) ? save.region : 0; }

/** 지역 줄: 두 번째 지역이 열린 뒤부터 보인다 */
function drawRegions(s) {
  const row = $('regionRow');
  row.replaceChildren();
  const open = s.clears >= regionNeed(1);
  row.hidden = $('regionText').hidden = !open;
  if (!open) return;
  const pick = chosenRegion(s);
  BALANCE.regions.forEach((r, i) => {
    const ok = s.clears >= regionNeed(i);
    const b = document.createElement('button');
    b.textContent = ok ? r.name : `봉인 ${regionNeed(i)}번`;
    b.disabled = !ok;
    if (ok) b.style.borderColor = css(r.color);
    if (i === pick) b.className = 'on';
    b.onclick = () => { const now = loadSave(); now.region = i; writeSave(now); drawRoster(); };
    row.append(b);
  });
  $('regionText').textContent = regionLine(BALANCE.regions[pick]);
}
