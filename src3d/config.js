// 3D판에서만 쓰는 수치 (게임 밸런스는 2D와 같은 src/config/balance.js를 그대로 쓴다). 거리 = 게임 단위(2D의 픽셀), 시간 ms
export const C3D = {
  camera: { fov: 45, height: 600, back: 660, lookUp: 30, ahead: 40, follow: 0.18 }, // 주인공 뒤 위에서 비스듬히
  terrain: {
    border: 500,          // 결계 밖으로 더 그리는 땅 (산)
    hillAmp: 26, hillFreq: 0.0022, // 결계 안 언덕 높이·넓이
    mountain: 260, ridgeFreq: 0.004, patchFreq: 0.006,
    colors: [0x2c4a50, 0x3a3e60, 0x636a8c], // 풀 · 흙 · 바위
  },
  light: { sky: 0x93a4ff, ground: 0x1c1634, hemi: 1.25, moon: 0xd4dcff, moonK: 2.4, aura: 0xb9a6e8, auraSize: 300, auraAlpha: 0.5, shadow: 1024, shadowArea: 520 },
  grass: { count: 1800, colors: [0x2e5a52, 0x6fa08a] }, // 풀 포기 수 · 색(어두운~밝은)
  fog: { color: 0x10153a, near: 1000, far: 2300 },
  nav: { cell: 0.3, agentRadius: 0.4, accel: 24, separation: 2.2, retarget: 14 }, // 길 찾기(미터): 격자 · 요괴 몸 · 가속 · 서로 비키기 · 한 걸음에 길을 다시 묻는 요괴 수
  enemyCap: 110,          // 한꺼번에 나오는 요괴 수 (3D는 2D의 150보다 적게)
  spawnDist: 720,         // 주인공에게서 이만큼 떨어져 나온다
  spawnRiseMs: 350,       // 땅에서 솟아오르는 시간
  corpse: { cap: 36, lifeMs: 1500, push: 330, up: 300, spin: 9 }, // 쓰러진 요괴가 물리로 날아감: 수 · 남는 시간 · 밀리는 힘 · 위로 · 구르기
  sword: { height: 28, hitPad: 9 },
  orb: { height: 12, cap: 300 },
  perf: { lowFps: 42, sec: 3 }, // 이 프레임보다 낮은 채로 이만큼 지나면 화질을 한 단계 낮춘다
  particles: 260,
  numbers: 28,
  drag: { unitsPerPx: 1.03 }, // 손가락 1픽셀 = 땅 위 이만큼 (balance.drag.ratio를 더 곱한다)
  growth: { swordEvery: 2, healPerLevel: 4, damagePerLevel: 0.06 }, // (임시) 레벨업: 2레벨마다 비검 단계, 레벨마다 회복·공격력
};
