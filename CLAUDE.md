# CLAUDE.md — Naraspace 좀보이드(Project Zomboid) 생존 매뉴얼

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
│   ├── lib/                  # DOM·localStorage·클립보드 공용 함수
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
- **localStorage 키:** `pz-guide:day1:v1`(1일차 체크리스트), `pz-guide:team:v1`(직업 조합). 구조를 바꾸면 버전 접미사를 올림. 접근 실패 시 메모리 상태로 동작해야 함.
- **디자인 토큰:** 색·서체는 `src/styles.css`의 `:root` 변수로만 관리. 빨강(`--blood`)은 위험 표시 전용, 장식 용도 사용 금지.

## 4. 콘텐츠(데이터) 규칙
- 화면에 보이는 게임 정보 문구는 전부 `data/guide-data.json`에서 가져옴. 코드에는 섹션 제목·버튼 같은 UI 문구만 둠.
- 서버 비밀번호는 JSON·웹 어디에도 기재 금지 (`passwordNote`로 안내만).
- `serverInfo.ip`가 IP·도메인 형식이 아니면 복사 버튼이 비활성화됨 → 실제 주소 확정 시 값만 교체.
- 무들 이미지는 `moodles[].image` 경로에 파일을 두면 자동 표시, 없으면 `emoji`로 대체 표시. 이미지 정리는 `sync-assets` 스킬 사용.
- 내용 수정은 `update-guide` 스킬 사용 → 수정 후 6번의 `npm run test:e2e`로 5번 검증 항목 확인.

## 5. 검증 항목 (변경 시 5가지 모두 통과해야 함)
1. **전 섹션 렌더링:** `guide-data.json`의 모든 섹션이 화면에 표시되고 항목 수가 JSON과 일치.
2. **서버정보 복사:** 포트·IP 복사 버튼 동작 및 결과 안내 표시. IP 미확정 상태에서는 `IP 복사`·`IP:포트 복사` 버튼 비활성 (포트 복사는 유지).
3. **무들 이미지 fallback:** 이미지가 없어도 emoji가 표시되고 깨진 이미지 아이콘이 보이지 않음.
4. **localStorage 유지:** 1일차 체크리스트·직업 조합이 새로고침 후에도 유지되고 초기화 버튼이 동작.
5. **오류 없음 + 반응형:** JS 예외·콘솔 오류 0건(미배치 무들 이미지 404 제외), PC(1440px)·듀얼 모니터 절반(960px)·모바일(390px)에서 가로 스크롤 없음.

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
