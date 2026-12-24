import { PARAMS } from './params.js';

// 홈 화면 앱(PWA): 인터넷이 끊겨도 열리게 하는 public/sw.js 등록 · 설치 창 · 저장 유지 요청

let installEvent = null; // 안드로이드 크롬이 주는 '설치할 수 있음' 신호
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });
window.addEventListener('appinstalled', () => { installEvent = null; });

export function registerApp() {
  if (!import.meta.env.PROD || PARAMS.debug || !('serviceWorker' in navigator)) return;
  const go = () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: `${import.meta.env.BASE_URL}2d/` }).catch(() => {}); // 안 되는 브라우저에서도 게임은 그대로
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
}

/** 홈 화면에서 앱처럼 열었나 */
export function isApp() {
  return navigator.standalone === true || ['fullscreen', 'standalone'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches);
}

/** 어떻게 홈 화면에 추가하는 기기인가: app(이미 앱) · prompt(버튼으로) · inapp(카카오톡 등의 안) · ios · menu */
export function installKind() {
  const ua = navigator.userAgent;
  if (isApp()) return 'app';
  if (installEvent) return 'prompt';
  if (/KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|; wv\)/i.test(ua)) return 'inapp';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return 'menu';
}

/** 브라우저의 설치 창 띄우기 → 추가했으면 true */
export async function promptInstall() {
  const e = installEvent;
  installEvent = null; // 한 번만 쓸 수 있다
  if (!e) return false;
  await e.prompt();
  return (await e.userChoice).outcome === 'accepted';
}

/** 기록을 함부로 지우지 말아 달라고 브라우저에 요청 (첫 판을 마친 뒤, 열 때마다 한 번) */
let asked = false;
export function keepStorage() {
  if (asked || !navigator.storage?.persist) return;
  asked = true;
  navigator.storage.persisted().then((ok) => ok || navigator.storage.persist()).catch(() => {});
}
