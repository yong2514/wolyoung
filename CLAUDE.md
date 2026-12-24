# 월영 — 모바일 웹 게임

"죽는 순간, 인연이 너를 다시 일으킨다." 선협 판타지 한 손 생존 로그라이트(4분 한 판) + 동료 인연 스토리.
사용자는 프로그래밍 초보. 설명은 쉬운 말로, 명령은 Claude가 직접 실행한다. 답은 한국어로.

## 시작할 때
- 새 대화는 이 파일과 PROGRESS.md부터 읽는다. 기획서 `docs/기획서.md`는 그 단계에 필요한 부분만 찾아 읽는다(전문, 고치지 않는다).
- 한 대화 = 한 단계(기획서 15번). 시작 전 만들 것을 3~5줄로 알리고, 끝나면 멈춘다. 사용자가 "다음"이라고 하면 다음 단계.
- 기획에 없는 큰 결정은 먼저 묻고, 작은 결정은 기획서 0번 판단 순서로 정해 보고에 적는다.

## 명령어 (Node는 PATH에 없을 수 있음: `C:\Program Files\nodejs`를 PATH 앞에 붙여 실행)
- `npm run dev` 개발 서버(같은 와이파이 휴대폰: http://<노트북 IP>:5173)
- `npm run check` 빌드 + Playwright 점검(자동 플레이 한 판, 같은 시드 재현, 잡귀 150마리 평균 50프레임은 GPU·2배 화면으로 잼). 단계 끝에 반드시 통과. `ONLY=이름조각,…`으로 일부만
- `node scripts/shot.mjs <png> "<?값>" <ms> ["S.book.learn('lotus')"]` 빌드본 화면 사진(확인용, S=게임 장면). `node scripts/sheet.mjs <png> "그림이름,…" [배율]` 코드로 그린 그림 모아 보기. `node scripts/render3d.mjs ["이름,…"]` 3D 모형을 고친 뒤 다시 찍기(OUT=<폴더>면 미리 보기만)
- `node scripts/profile.mjs`(GPU=1 DPR=2) 느린 곳 찾기, `node scripts/icons.mjs` 앱 아이콘. `node scripts/probe.mjs "<?값>" <초> "<식>"` 3초마다 게임 안 값을 찍기(밸런스 확인용). 모든 node를 끄는 taskkill은 쓰지 않는다(개발 서버도 꺼짐)
- `npm run build` → `dist/`. main에 push하면 GitHub Actions가 GitHub Pages로 배포(`.github/workflows/deploy.yml`)
- 배포 주소: https://yong2514.github.io/wolyoung/ (기본 = 3D 월영, `/2d/` = 2D 월영. Vite base `/wolyoung/`, vite.config.js). gh는 `C:\Program Files\GitHub CLI`

## 기술 규칙 (기획서 12번 요약)
- Phaser 3.90.0 고정, Arcade 물리만, JS ES 모듈, Vite 6.4.6(7·8은 스마트 앱 컨트롤에 막힐 수 있어 올리지 않는다). 기준 화면 390×844 세로, Scale FIT, safe-area 반영. 캔버스는 RENDER_SCALE배(systems/hidpi.js): 좌표는 늘 390×844, 손가락은 pointerX/Y, scale.gameSize·pointer.x 직접 쓰지 않기
- 밸런스 수치는 전부 `src/config/balance.js`(+ `balance_spells.js` 법술·카드, `balance_waves.js` 웨이브·요괴·경지, `balance_boss.js` 보스). 코드에 숫자를 직접 쓰지 않는다
- 무작위는 `src/systems/rng.js` 시드 난수 하나만. Math.random 금지
- 시간은 게임 안 시계 하나(`systems/clock.js`, 일시정지·카드·느려지기 반영). 웨이브·쿨타임·무적에 Date.now 금지
- 게임은 고정 걸음(STEP=1/60초)으로만 진행 → 같은 시드+같은 입력이면 같은 판. 화면 효과 난수는 `rng.fork('fx')`처럼 갈라 써서 게임 흐름에 영향 없게
- 요괴·탄·구슬·숫자·파티클은 오브젝트 풀링. 가까운 적 찾기·충돌은 공간 격자
- 아군 효과는 남색·은색·연보라, 요괴 공격·예고는 붉은·주황만. 위협 공격은 0.5초 이상 예고
- 버튼은 화면 아래 60% 안, 터치 영역 48px 이상. 왼손 모드(좌우 반전)
- 진동은 지원 확인 후, 소리는 첫 터치 때 켬(Web Audio 합성, 동시 재생 수 제한). 배경음 악보 config/music.js → systems/music.js
- 주소로 들어온 값은 정해진 형식만, 화면엔 글자로만(HTML로 넣지 않음)
- 한 파일 300줄 넘으면 나눈다. 다른 작품의 그림·음악·폰트·인물·대사 금지. 확률형 뽑기·행동력 금지
- 하루 기준은 기기 시각 새벽 4시. 저장은 localStorage(버전 번호 + 옛 구조 옮기기)
- `?debug=1` 디버그 버튼, `?debug=1&auto=1` 자동 플레이(점검이 결과 한 줄을 콘솔에서 읽음)
- 자동 점검이 읽는 값: `window.__wolyoung` (game, errors, ready, result, screen, save{load,code,put,write})

## 폴더
- `src/main.js` 게임 시작 설정, `src/config/` balance.js(밸런스), assets.js(소리 경로), display.js(화면 크기·색)
- `src/data/` story.js(동료 대사), spells.js, enemies.js
- `src/scenes/` BootScene(3D 그림을 받고 나머지는 코드로 그림, 도구 systems/paint.js·brush.js: companionPortraits+portraitParts(얼굴)·attack·effect·ground·companion·menu Textures). 주인공·동료·요괴 몸은 3D: 모형 models/(three.js, 개발용만) → scripts/render3d.mjs가 5방향으로 찍음 → src/sprites/*.webp + sheets.json → systems/sheets.js(받기·방향·걸음). 배경 물건도 3D(models/props.js → props.webp, arena.js PROP_FRAME·물건 뒤에 서면 비쳐 보임), 깊이감 꾸밈은 systems/scenery.js(바닥 얼룩·발밑 빛·벽 빛·빛가루). three를 src에서 부르지 않는다 → MainScene(첫 판 뒤·디버그 아님) / GameScene(한 판)
  UpgradeScene(수련)·SettingsScene(설정·저장 코드·개발자 통계)·ReviveScene·DialogScene. 판 끝은 runEnd.js
- 판 밖: systems/meta.js(선옥·혼등·수련, config/balance_meta.js), save.js(v2·저장 코드·형식 검사), stats.js(개발자 통계)
- 동료: companion.js(따라다님·부르기·solo)·companionSkills.js(4가지 법술)·bonds.js(인연·만나기), 대사 data/story/<동료>.js, CompanionScene
- 홈 화면 앱: public/(manifest·sw.js·아이콘)·systems/app.js·ui/installGuide.js, 점검 check_app.mjs. 공유: ui/recordCard.js(기록 카드)·ui/nickname.js·ShareScene, 도전장 주소와 검사 systems/duel.js(판 조건은 GameScene.setupRun), 점검 scripts/check_duel.mjs
- 인터넷(10단계, 비어 있으면 숨김): config/online.js(주소·공개 키만, 비밀 키 금지)·ranking.js·RankScene·supabase/ranking.sql(점수 공식이 바뀌면 함께)·ads.js(광고 부활, 꺼 둠), 점검 check_rank.mjs(진짜 Postgres=pglite)
- 매일: daily.js(날짜→임무·도전·천기)·progress.js(출석·보상·업적)·config/balance_daily.js·data/achievements.js, TodayScene·AchievementScene. 천기 배율은 sc.rule, 오늘의 도전은 sc.daily, 점검 check_daily.mjs
- 지역·심마·기억 조각: regions.js(배율 sc.mults)·config/balance_region.js·data/memories.js, RegionScene·MemoryScene. 무한 모드 scenes/endless.js
- 레벨업 카드는 고르는 화면 없이 바닥에 3장 떨어지고 모두 주울 수 있음(fieldCards). 카드 효과는 45초만(spellbook base+timed). 작은 지도 ui/minimap.js (사용자 요청)
- 판은 결계 벽 안 장소(systems/arena.js) 4곳: 장소마다 30초(placeSec, 웨이브 15초씩) → 그 장소의 대형 요괴(bosses.js) → 이기면 다음 장소(둘 다 강해짐). 장애물(돌아서 감)·은형부. 점프는 뺌.
  주인공은 손가락 이동량의 1.6배(drag.ratio)로 따라 움직인다(ui/joystick.js). 모두 사용자 요청 — 기획서의 웨이브 7개·3:30 요황·조이스틱과 다름
- 요괴: enemies(풀·맞기·죽기)·enemyAI(행동·예고)·enemyBullets·waves(웨이브)·chests·realm(경지 돌파)·bosses(요장·요황)
- `src/systems/` rng·clock·pool·grid·params(주소 값)·settings·audio(합성음)·effects(조각·숫자·flash·흔들림·진동)·enemies·player·perf·autoplay
  - orbs(영기 구슬)·leveling(영기·레벨)·cards(카드 3장 뽑기, cardRng)·spellbook(가진 법술·보조 능력치)
  - `spells/` base(단계별 수치 stat())·공격 9종 파일·fusions(합일 4종). 새 공격 법술 = 여기 클래스 + spellbook ATTACK_CLASSES + data/spells.js + balance_spells
  - 법술이 사라질 수 있으니(합일 재료·호신강기) 화면에 남는 그림이 있으면 destroy()를 둔다
  - 법술마다 최대 단계가 다를 수 있다(balance의 maxLevel → book.maxLevel(key)). 카드 3장은 같은 단계만(사용자 요청)
- `src/ui/` joystick·hud·minimap·button·skillButton·targeting(멸요인)·overlays(판의 끝·일시정지·3초 세기)·debug(HTML 패널)
- `scripts/check.mjs` 자동 점검, `docs/기획서.md` 기획 전문, `PROGRESS.md` 진행 상황(3D판 `index.html`·`src3d/`·굽기 설명도 거기에)

## 작업 방식
- 단계마다(중간에도 잘 돌아가는 지점마다) git 커밋. PROGRESS.md에 끝난 것·다음 할 일·알려진 문제를 적는다.
- 보고: 만든 내용(5줄 이내), 휴대폰 확인 항목(5개 이내), 휴대폰에서 여는 방법, 내가 정한 작은 결정.
