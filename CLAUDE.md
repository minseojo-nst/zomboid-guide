# CLAUDE.md — 좀보이드(Project Zomboid) 생존 매뉴얼

## 1. 프로젝트 개요
- **목적:** 회사 동료들과 프로젝트 좀보이드 멀티플레이를 시작할 때, 게임 중 듀얼 모니터나 모바일에 띄워두고 참고하는 초보자용 정적 웹 생존 매뉴얼.
- **배포 환경:** GitHub Pages 또는 Cloudflare Pages (별도 백엔드 없음, 브라우저 `localStorage`만 사용).
- **언어:** 모든 UI 텍스트, 주석, 안내 문구는 자연스러운 한국어로 작성.

## 2. 디렉토리 구조
```text
.
├── CLAUDE.md                 # 프로젝트 규칙서 (현재 파일)
├── .claude/skills/           # 커스텀 스킬 (sync-assets, update-guide)
├── assets/
│   └── images/
│       └── moodles/          # 무들 아이콘 PNG 및 인게임 스크린샷 (없으면 emoji로 대체 표시)
├── data/
│   └── guide-data.json       # 모든 콘텐츠의 단일 진실 공급원 (Single Source of Truth)
├── index.html                # 페이지 셸 (폰트·내비·섹션 컨테이너)
├── src/
│   ├── main.js               # 데이터 로드 → 섹션별 렌더러 호출, 로드 실패 안내
│   ├── lib/                  # DOM·localStorage·클립보드·외부 링크 공용 함수
│   ├── sections/             # 섹션별 렌더러 (서버·직업·체크리스트·단축키·무들·타임라인)
│   └── styles.css            # 디자인 토큰(:root 변수) 및 전체 스타일
├── tests/
│   └── e2e.mjs               # Playwright 검증 스크립트 (5대 검증 항목 + 반응형)
└── package.json              # 로컬 실행·검증 스크립트 (배포물에는 불필요)
```

## 3. 기술 스택 및 코드 규칙
- **빌드 없는 정적 구성:** `index.html` + 네이티브 ES 모듈(`src/*.js`) + CSS. 번들러·프레임워크·런타임 의존성 추가 금지.
- **배포 방식:** 저장소 루트를 그대로 게시. GitHub Pages 하위 경로(`username.github.io/저장소명/`)에서 동작하도록 모든 경로는 상대 경로로 작성 (`/`로 시작하는 절대 경로 금지).
- **데이터 로드:** 런타임에 `fetch('data/guide-data.json')`. `file://`로 직접 열면 로드가 막히므로 반드시 로컬 서버로 확인.
- **안전한 렌더링:** JSON 문자열은 `textContent`·DOM API로만 삽입. `innerHTML`에 데이터 삽입 금지.
- **localStorage 키:** `pz-guide:day1:v1`(1일차 체크리스트), `pz-guide:team:v3`(우리 팀 내 초안 — `[{ name, job }]`, 인원 제한 없음·중복 허용). 이전 `v2`(직업 id 배열)·`v1`(슬롯 6칸)은 읽을 때 이름 없는 초안으로 옮김. 구조를 바꾸면 버전 접미사를 올림. 접근 실패 시 메모리 상태로 동작해야 함.
- **디자인 토큰:** 색·서체는 `src/styles.css`의 `:root` 변수로만 관리. 빨강(`--danger`)은 위험 표시 전용, 장식 용도 사용 금지.
- **서체:** 본문·제목 `Pretendard`(본문 15px, `line-height: 1.6`, 전역 `word-break: keep-all`), 키캡·IP·포트 `JetBrains Mono`. `Black Han Sans`는 히어로 카피와 Q 경고 키캡에만 사용.
- **레이아웃 3구간:** 같은 HTML을 미디어 쿼리로 다르게 구성함.
  - 모바일 `~767px` — 상단 슬림 헤더(제목·지도·[목차]) + 하단 고정 탭바 5개(서버·직업·1일차·단축키·무들), 무들 아코디언, 직업 가이드↔우리 팀 세그먼트 탭
  - 화면 절반 `768~1199px` — 상단 1줄 고정 바. 960px부터 서버·단축키 2단, 무들 그리드
  - PC `1200px~` — 좌측 사이드바 220px + 본문 최대 1120px, 직업 카드 2단 + 우측 sticky 팀 패널
  - JS에서 모바일 판정이 필요하면 `src/lib/dom.js`의 `MOBILE_QUERY`를 사용 (CSS 구간과 값 일치 유지)

## 4. 콘텐츠(데이터) 규칙
- 화면에 보이는 게임 정보 문구는 전부 `data/guide-data.json`에서 가져옴. 코드에는 섹션 제목·버튼 같은 UI 문구만 둠.
- 서버 비밀번호는 JSON·웹 어디에도 기재 금지 (`passwordNote`로 안내만).
- `serverInfo.ip`가 IP·도메인 형식이 아니면 복사 버튼이 비활성화됨 → 실제 주소 확정 시 값만 교체.
- 무들 이미지는 `moodles[].image` 경로에 파일을 두면 자동 표시, 없으면 `emoji`로 대체 표시. 이미지 정리는 `sync-assets` 스킬 사용.
- 내용 수정은 `update-guide` 스킬 사용 → 수정 후 6번의 `npm run test:e2e`로 5번 검증 항목 확인.
- **게임 수치 기준:** 직업 포인트·스킬 보너스·특성 비용은 Build 42.18 게임 스크립트(`character_professions.txt`·`character_traits.txt`) 기준. 빌드가 바뀌면 같은 파일로 재확인하고 `meta.gameVersion`에 기준 빌드를 적음. 확인되지 않은 수치·효과는 화면 문구에 쓰지 않음.
- **분량 기준:** 초보자가 게임 중 3초 안에 읽고 따라 할 수 있게 씀 — 직업 `oneLiner` 25자 이내, 무들 `fix` 60자 이내(1~2문장), 직업 `earlyTasks` 한 줄씩 2~3개.
- **직업 가이드 필드:** `occupations[]`에 `difficulty`(쉬움·보통·어려움), `beginnerPick`, `oneLiner`, `recommendedTraits`, `avoidTraits`, `earlyTasks`. 초보자 추천순 정렬은 `beginnerPick` → `difficulty` → 데이터 순서.
- **우리 팀 명단:** 최상위 `teamRoster` 배열(`{ "name": "이름", "job": "직업 id", "note": "선택" }`)이 모두에게 보이는 확정 명단. 동료가 페이지의 [명단에 올릴 줄 복사]로 보낸 줄을 그대로 붙여 넣고 커밋함. 인원 제한 없음.
- **게임 목표·지도·차량·무기:** `gameGoal`(인용·요약·단기/중기/장기 단계), `townMap`(지도 이미지 + 번호 핀), `vehicleGuide`(번호 단계·열쇠 없을 때·기름 넣기·주의·운전 키), `vehicleTypes`(차종 비교), `weaponGuide`(무기 분류·총기·추천).
  - `townMap.image`는 `assets/images/map/`의 지도 이미지, `places[].px`·`py`는 그 이미지의 픽셀 좌표(`imageWidth`·`imageHeight` 기준 백분율로 핀 배치). 핀은 이미지에 라벨이 또렷한 장소에만 둠. 이미지를 바꾸면 핀 좌표도 다시 맞춤.
  - 차량 키·메뉴는 B42.22 기본 키 기준(`keyBinding.lua`). 무기·차종 수치는 B42.18 게임 스크립트(`weapon.txt`·`vehicles/*.txt`) 원문 값. 차종 `trunkIsPart: true`는 차량에 값이 없어 기본 트렁크 부품 용량을 쓴 것(화면에 * 표시).
  - 확인 안 된 동작·수치(충돌 피해, 연료 탱크 용량 등)는 쓰지 않음.
- **더 자세히 보기 링크:** 최상위 `moreInfoUrl` 객체에 섹션 키(`serverInfo`·`occupations`·`beginnerTraits`·`day1Checklist`·`keybindings`·`moodles`·`survivalTimeline`)별 주소를 넣으면 해당 섹션 제목 오른쪽에 `더 자세히 보기 ↗`가 표시됨. http(s) 주소만 허용.

## 5. 검증 항목 (변경 시 5가지 모두 통과해야 함)
1. **전 섹션 렌더링:** `guide-data.json`의 모든 섹션이 화면에 표시되고 항목 수가 JSON과 일치.
2. **서버정보 복사:** 포트·IP 복사 버튼 동작 및 결과 안내 표시. IP 미확정 상태에서는 `IP 복사`·`IP:포트 복사` 버튼 비활성 (포트 복사는 유지).
3. **무들 이미지 fallback:** 이미지가 없어도 emoji가 표시되고 깨진 이미지 아이콘이 보이지 않음.
4. **localStorage 유지:** 1일차 체크리스트·직업 조합이 새로고침 후에도 유지되고 초기화 버튼이 동작.
5. **오류 없음 + 반응형:** JS 예외·콘솔 오류 0건(미배치 무들 이미지 404·외부 글꼴 로드 실패 제외), PC(1440px)·듀얼 모니터 절반(960px)·모바일(390px·360px)에서 가로 스크롤 없음. 구간별 레이아웃(3번 「레이아웃 3구간」)이 의도대로 바뀌는지 확인.

## 6. 실행 및 검증 명령어
```bash
# 로컬 미리보기 (둘 중 하나) → http://localhost:8000
npm run serve                  # = python -m http.server 8000
npx --yes serve -l 8000 .      # Python이 없을 때

# 검증 도구 설치 (최초 1회, 검증 전용 — 배포에는 불필요)
npm install
npx playwright install chromium

# 5대 검증 항목 + 반응형 자동 검증 (자체 정적 서버 기동, 스크린샷 test-results/ 저장)
npm run test:e2e               # = node tests/e2e.mjs, 하나라도 실패하면 exit code 1
```
- **GitHub Pages 배포:** 저장소 Settings → Pages → Source를 `Deploy from a branch`, 브랜치 `main` / 폴더 `/ (root)`로 지정. 빌드 단계 없음.
- **Cloudflare Pages 배포:** Build command 비움, Build output directory `/`.
