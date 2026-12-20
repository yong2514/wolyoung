import { ADS } from '../config/online.js';
import { sfx } from './audio.js';

// 보상형 광고 (기획서 8번, 선택): 끝까지 보면 true. 꺼져 있으면(지금) 아무것도 하지 않고 광고 파일도 받지 않는다.
// 구글 H5 게임 광고(Ad Placement API)의 adBreak를 쓴다. 실제 광고는 승인을 받은 뒤에만 확인할 수 있다
const TEST = window.__wolyoungOnline?.ad; // 점검용 가짜 광고: () => Promise<boolean>
const ON = ADS.enabled && /^ca-pub-\d{10,20}$/.test(ADS.client);
const LOAD_MS = 6000;
let loading = null;

export function adsOn() { return Boolean(TEST) || ON; }

function load() {
  loading ??= new Promise((ok, no) => {
    window.adsbygoogle = window.adsbygoogle || [];
    const s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS.client}`;
    s.onload = ok;
    s.onerror = () => { loading = null; no(new Error('광고를 받지 못함')); };
    document.head.append(s);
  });
  return loading;
}

/** 광고를 보여 준다 → 끝까지 봤으면 true, 광고가 없거나 닫았으면 false */
export async function showRewardAd() {
  if (TEST) return (await TEST()) === true;
  if (!ON) return false;
  sfx.ctx?.suspend().catch(() => {}); // 광고 소리와 겹치지 않게
  try { return await play(); } finally { sfx.resume(); }
}

async function play() {
  try { await load(); } catch { return false; }
  return new Promise((done) => {
    let shown = false;
    setTimeout(() => { if (!shown) done(false); }, LOAD_MS);
    window.adsbygoogle.push({
      type: 'reward', name: 'revive',
      beforeReward: (show) => { shown = true; show(); },
      adViewed: () => done(true),
      adDismissed: () => done(false),
      adBreakDone: () => done(false), // 앞에서 이미 정해졌으면 무시된다
    });
  });
}
