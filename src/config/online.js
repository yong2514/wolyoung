// 인터넷 기능 (10단계, 선택). 비어 있거나 꺼져 있으면 그 기능은 화면에 나오지 않고 게임은 그대로 된다.
// 만드는 방법: docs/주간순위_만들기.md

/** 주간 순위 (Supabase). key에는 '공개 키'(publishable 또는 anon)만. 비밀 키(secret·service_role)는 절대 넣지 않는다 */
export const RANKING = {
  url: '', // 예: https://abcdefgh.supabase.co
  key: '', // 예: sb_publishable_…
  timeoutMs: 8000,
  rows: 20, // 순위 화면에 보이는 줄 수
};

/** 보상형 광고 부활 (혼등이 없을 때 두 번째 부활). 광고 회사 승인을 받은 뒤 client를 넣고 enabled를 켠다 */
export const ADS = { enabled: false, client: '' }; // client 예: ca-pub-0000000000000000
