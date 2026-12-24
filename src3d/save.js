// 저장 (3D 월영 전용, 이 기기 안에만): 최고 점수 · 요황을 봉인한 횟수 · 한 판 수. 2D 월영의 저장과는 따로 둔다.
const KEY = 'wolyoung3d.v1';
const num = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0); // 저장된 값은 믿지 않고 형식을 본다

export function loadSave() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return { best: num(o?.best), clears: num(o?.clears), runs: num(o?.runs) };
  } catch { return { best: 0, clears: 0, runs: 0 }; }
}

/** 한 판의 결과를 적는다 → { best, clears, runs, isBest } */
export function recordRun(score, win) {
  const s = loadSave();
  const isBest = score > s.best;
  const next = { best: Math.max(s.best, num(score)), clears: s.clears + (win ? 1 : 0), runs: s.runs + 1 };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 저장할 수 없는 기기: 이번 판만 보여 준다 */ }
  return { ...next, isBest };
}
