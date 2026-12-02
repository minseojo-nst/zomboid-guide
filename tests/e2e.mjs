// E2E 검증 스크립트 (Playwright 라이브러리 직접 사용).
// 저장소 루트를 임시 정적 서버로 띄우고, 항목별 PASS/FAIL을 출력한다. 하나라도 FAIL이면 종료 코드 1.
//
// 실행: npm run test:e2e   (또는 node tests/e2e.mjs)
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { isValidHost } from '../src/lib/validate.js'; // 앱과 같은 IP 판별 함수

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'test-results');
const data = JSON.parse(await fs.readFile(path.join(ROOT, 'data', 'guide-data.json'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

// ---------- 정적 서버 ----------
const server = http.createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(ROOT)) throw new Error('forbidden');
    const stat = await fs.stat(file);
    if (stat.isDirectory()) file = path.join(file, 'index.html');
    const body = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ---------- 결과 수집 ----------
const results = [];
async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true });
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`FAIL  ${name}\n      ${String(error.message ?? error).split('\n').join('\n      ')}`);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
/** 값 전체를 JSON으로 정확 비교한다(배열·객체 순서까지 포함). */
function same(actual, expected, label) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  assert(a === e, `${label} 불일치\n  기대: ${e}\n  실제: ${a}`);
}
/** 시작 포인트·특성 비용 표기: +8 / −4 / 0 (앱의 formatSigned와 같은 규칙을 테스트 쪽에서 독립 구현) */
function signed(n) {
  return n > 0 ? `+${n}` : n < 0 ? `\u2212${Math.abs(n)}` : '0';
}
function assertEqual(actual, expected, label) {
  assert(actual === expected, `${label}: 기대 ${JSON.stringify(expected)}, 실제 ${JSON.stringify(actual)}`);
}

// 의도된 상태(무들 이미지 파일 없음 → 404)로 생기는 리소스 로드 오류와,
// 테스트 환경의 외부 글꼴 서버 접속 실패는 앱 오류가 아니므로 제외한다.
const IGNORED_URL = [/\/assets\/images\/moodles\//, /fonts\.googleapis\.com/, /fonts\.gstatic\.com/, /cdn\.jsdelivr\.net/];
const pageErrors = [];
const consoleErrors = [];

const browser = await chromium.launch();

async function openPage({ contextOptions = {}, initScript, route, track = true } = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
    ...contextOptions,
  });
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  if (track) {
    page.on('pageerror', (error) => pageErrors.push(`${error.message}`));
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const url = msg.location()?.url ?? '';
      if (IGNORED_URL.some((re) => re.test(url))) return;
      consoleErrors.push(`${msg.text()} (${url})`);
    });
  }
  if (route) await route(page);
  await page.goto(BASE);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 10000 });
  return { page, context };
}

/** JSON을 일부 수정해서 응답하는 route */
function overrideData(mutate) {
  return async (page) => {
    await page.route('**/data/guide-data.json', async (route) => {
      const copy = structuredClone(data);
      mutate(copy);
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(copy) });
    });
  };
}

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

try {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // ===== 1. JSON 전 섹션 렌더링·항목 수·필드 일치 =====
  // 필드는 요소 범위를 한정해 정확 일치로 비교하고, 화면에 실제로 보이는지(레이아웃 박스 유무)도 함께 확인한다.
  await check('1. JSON 전 섹션 렌더링·항목 수·필드 일치', async () => {
    const { page, context } = await openPage();
    const count = (selector) => page.locator(selector).count();
    const counts = {
      타임라인: [await count('#timeline .timeline-item'), data.survivalTimeline.length],
      단축키: [await count('#keys .key-entry'), data.keybindings.length],
      무들: [await count('#moodles .moodle'), data.moodles.length],
      체크리스트: [await count('#checklist .check-input'), data.day1Checklist.length],
      서버규칙: [await count('#server .rule-item'), data.serverInfo.rules.length],
      추천모드: [await count('#server .mod-item'), data.serverInfo.recommendedMods.length],
      '꿀 특성': [await count('#team [data-trait-group="good"] .trait'), data.beginnerTraits.good.length],
      '공짜 포인트 단점': [await count('#team [data-trait-group="freePointBad"] .trait'), data.beginnerTraits.freePointBad.length],
      직업카드: [await count('#team .job-card'), data.occupations.length],
      게임목표단계: [await count('#goal .goal-stage'), (data.gameGoal?.stages ?? []).length],
      약도장소: [await count('#map .place'), (data.townMap?.places ?? []).length],
      약도핀: [await count('#map .map-pin'), (data.townMap?.places ?? []).length],
      차량단계: [await count('#vehicle .vehicle-step'), (data.vehicleGuide?.steps ?? []).length],
      확정명단: [await count('#team .team-member.is-roster'), (data.teamRoster ?? []).length],
      근접무기: [await count('#weapons .weapon'), (data.weaponGuide?.categories ?? []).reduce((n, c) => n + c.weapons.length, 0)],
      총기: [await count('#weapons .firearm'), (data.weaponGuide?.firearms ?? []).length],
      차종: [await count('#vehicle .car'), (data.vehicleTypes?.vehicles ?? []).length],
    };
    for (const [label, [actual, expected]] of Object.entries(counts)) assertEqual(actual, expected, label);

    // 접힌 직업 상세(details)는 펼친 뒤 화면 값을 수집한다
    await page.$$eval('#team .job-more', (els) => els.forEach((el) => { el.open = true; }));
    const dom = await page.evaluate(() => {
      const vis = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      // 보이는 요소의 글자만 그대로 반환한다(숨겨져 있으면 표시를 붙여 비교가 실패하게 함)
      const t = (el) => (el ? (vis(el) ? el.textContent.trim() : `[숨김] ${el.textContent.trim()}`) : '[없음]');
      const all = (root, sel) => [...root.querySelectorAll(sel)];
      const $ = (sel, root = document) => root.querySelector(sel);
      const row = (root, term) =>
        t(all(root, '.fact, .job-facts > div').find((r) => r.querySelector('dt')?.textContent.trim() === term)?.querySelector('dd'));
      const hero = $('#hero');
      const server = $('#server');
      return {
        hero: { title: t($('#hero-title')), headline: t($('.notice-headline', hero)), version: t($('.notice-version', hero)) },
        server: {
          name: t($('.server-name', server)),
          ip: t($('[data-field="ip"]', server)),
          port: t($('[data-field="port"]', server)),
          password: row(server, '비밀번호'),
          spawn: row(server, '시작 마을'),
          sleep: row(server, '수면 설정'),
        },
        rules: all(server, '.rule-item').map(t),
        mods: all(server, '.mod-item').map((el) => [t($('.mod-name', el)), t($('.mod-desc', el))]),
        timeline: all($('#timeline'), '.timeline-item').map((el) => ({
          period: t($('.timeline-period', el)),
          title: t($('.timeline-title', el)),
          desc: t($('.timeline-desc', el)),
        })),
        keys: all($('#keys'), '.key-entry').map((el) => {
          const danger = el.classList.contains('danger-block');
          const group = el.closest('.key-group');
          return {
            danger,
            caps: all(el, '.keycap').map(t),
            action: t($(danger ? '.danger-action' : '.key-action', el)),
            note: t($('.key-note', el)),
            category: danger ? t($('.badge-danger', el)) : t($('h3', group)),
            groupKey: group?.dataset.category ?? null,
          };
        }),
        moodles: all($('#moodles'), '.moodle').map((el) => ({
          id: el.dataset.id,
          name: t($('.moodle-name', el)),
          emoji: t($('.moodle-emoji', el)),
          category: t($('.badge-category', el)),
          level: t($('.badge-level', el)),
          cause: t($('.moodle-cause-text', el)),
          fix: t($('.moodle-fix-text', el)),
        })),
        checklist: all($('#checklist'), '.check-row').map((el) => ({
          id: $('input', el).dataset.id,
          step: t($('.check-step', el)),
          title: t($('.check-title', el)),
          detail: t($('.check-detail', el)),
        })),
        jobs: all($('#team'), '.job-card').map((el) => {
          const lists = all(el, '.job-more-body > ul, .job-more-body > ol').map((ul) => all(ul, 'li').map(t));
          return {
            id: el.dataset.id,
            role: t($('.job-head .role-chip', el)),
            name: t($('.job-name', el)),
            difficulty: $('.badge-difficulty', el) ? t($('.badge-difficulty', el)) : null,
            pick: !!$('.badge-pick', el) && t($('.badge-pick', el)) === '초보 추천',
            points: t($('.points', el)),
            oneLiner: $('.job-oneliner', el) ? t($('.job-oneliner', el)) : null,
            bonuses: row(el, '기술 보너스'),
            special: row(el, '특수 능력'),
            recommended: lists[0] ?? [],
            avoid: lists[1] ?? [],
            tasks: lists[2] ?? [],
            tip: t($('.job-tip', el)),
          };
        }),
        traits: Object.fromEntries(
          all($('#team'), '[data-trait-group]').map((g) => [
            g.dataset.traitGroup,
            all(g, '.trait').map((el) => ({ name: t($('.trait-name', el)), cost: t($('.cost', el)), desc: t($('.trait-desc', el)) })),
          ]),
        ),
      };
    });

    // 무기 카드 값: 이름·대미지 범위·내구·무게가 JSON(스크립트 원문 값)과 같아야 함
    const fmtN = (n) => String(Number(n));
    same(
      await page.$$eval('#weapons .weapon', (els) =>
        els.map((el) => [el.querySelector('.weapon-name').textContent, ...[...el.querySelectorAll('.stat dd')].map((d) => d.textContent)]),
      ),
      data.weaponGuide.categories.flatMap((c) =>
        c.weapons.map((x) => [x.name, `${fmtN(x.damage[0])}~${fmtN(x.damage[1])}`, fmtN(x.condition), fmtN(x.weight)]),
      ),
      '무기 수치(대미지·내구·무게)',
    );
    same(
      await page.$$eval('#vehicle .car', (els) => els.map((el) => [...el.children].slice(0, 5).map((c) => c.textContent))),
      data.vehicleTypes.vehicles.map((v) => [
        v.kind,
        v.model,
        String(v.seats),
        v.trunk == null ? '—' : `${v.trunk}${v.trunkIsPart ? '*' : ''}`,
        String(v.maxSpeed),
      ]),
      '차종 수치(좌석·트렁크·속도)',
    );

    // 히어로
    same(dom.hero, { title: data.meta.title, headline: data.meta.subtitle, version: data.meta.gameVersion }, '히어로(title/subtitle/gameVersion)');
    // 서버 정보
    const sv = data.serverInfo;
    same(
      dom.server,
      { name: sv.serverName, ip: sv.ip, port: sv.port, password: sv.passwordNote, spawn: sv.spawnTown, sleep: sv.sleepSetting },
      '서버 정보 필드',
    );
    same(dom.rules, sv.rules, '서버 규칙');
    same(dom.mods, sv.recommendedMods.map((m) => [m.name, m.desc]), '추천 모드(name·desc)');
    // 타임라인
    same(dom.timeline, data.survivalTimeline.map((e) => ({ period: e.period, title: e.title, desc: e.desc })), '타임라인');
    // 단축키: 위험 항목이 맨 위, 나머지는 category 처음 등장 순서로 묶임
    const dangerKeys = data.keybindings.filter((k) => k.danger);
    const normalKeys = data.keybindings.filter((k) => !k.danger);
    const categories = [...new Set(normalKeys.map((k) => k.category))];
    const capsOf = (key) => (/^[A-Z]{2,}$/.test(key) ? [...key] : [key]);
    const expectedKeys = [
      ...dangerKeys.map((k) => ({ danger: true, caps: capsOf(k.key), action: k.action, note: k.note, category: k.category, groupKey: null })),
      ...categories.flatMap((c) =>
        normalKeys.filter((k) => k.category === c).map((k) => ({ danger: false, caps: capsOf(k.key), action: k.action, note: k.note, category: c, groupKey: c })),
      ),
    ];
    same(dom.keys, expectedKeys, '단축키(키캡·action·note·category)');
    // 무들
    const levelLabel = { low: '낮음', medium: '주의', high: '위험', critical: '치명' };
    same(
      dom.moodles,
      data.moodles.map((m) => ({ id: m.id, name: m.name, emoji: m.emoji, category: m.category, level: levelLabel[m.dangerLevel], cause: m.cause, fix: m.fix })),
      '무들(name·emoji·category·dangerLevel·cause·fix)',
    );
    // 체크리스트
    same(dom.checklist, data.day1Checklist.map((c) => ({ id: c.id, step: c.step, title: c.title, detail: c.detail })), '체크리스트(step·title·detail)');
    // 직업 가이드 카드(정렬과 무관하게 id 기준 비교)
    const byId = (arr) => [...arr].sort((a, b) => a.id.localeCompare(b.id));
    same(
      byId(dom.jobs),
      byId(
        data.occupations.map((o) => ({
          id: o.id,
          role: o.role,
          name: o.name,
          difficulty: o.difficulty ? `난이도 ${o.difficulty}` : null,
          pick: o.beginnerPick === true,
          points: `시작 포인트 ${signed(o.points)}`,
          oneLiner: o.oneLiner ?? null,
          bonuses: o.bonuses,
          special: o.special,
          recommended: o.recommendedTraits ?? [],
          avoid: o.avoidTraits ?? [],
          tasks: o.earlyTasks ?? [],
          tip: o.teamTip,
        })),
      ),
      '직업 카드(role·name·난이도·초보 추천·points·oneLiner·bonuses·special·특성·초반 할 일·teamTip)',
    );

    // 초보자 추천순 정렬: 초보 추천 → 난이도 쉬운 순 → 데이터 순서
    const diff = { 쉬움: 0, 보통: 1, 어려움: 2 };
    const expectedOrder = data.occupations
      .map((o, i) => ({ id: o.id, k: [o.beginnerPick === true ? 0 : 1, diff[o.difficulty] ?? 3, i] }))
      .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2])
      .map((x) => x.id);
    same(await page.$$eval('#team .job-card', (els) => els.map((el) => el.dataset.id)), expectedOrder, '초보자 추천순 정렬');
    // 역할 필터: 칩 하나를 누르면 그 역할 카드만 보임
    const firstRole = data.occupations[0].role;
    await page.locator('#team .job-tools .chip', { hasText: firstRole.split('/')[0] }).click();
    assertEqual(
      await page.locator('#team .job-card:visible').count(),
      data.occupations.filter((o) => o.role === firstRole).length,
      `역할 필터(${firstRole})`,
    );
    await page.locator('#team .job-tools .chip', { hasText: '전체' }).click();
    assertEqual(await page.locator('#team .job-card:visible').count(), data.occupations.length, '역할 필터 해제');

    // "더 자세히 보기 ↗" 링크: moreInfoUrl에 있는 섹션만, 새 탭으로
    const moreLinks = await page.$$eval('a.more-info', (as) =>
      as.map((a) => [a.getAttribute('href'), a.getAttribute('target'), a.textContent.trim()]),
    );
    const expectedMore = Object.values(data.moreInfoUrl ?? {}).filter((u) => /^https?:/.test(String(u)));
    assertEqual(moreLinks.length, expectedMore.length, '더 자세히 보기 링크 수');
    for (const [href, target, text] of moreLinks) {
      assert(expectedMore.some((u) => new URL(u).href === href), `알 수 없는 더 보기 링크 ${href}`);
      assert(target === '_blank' && text === '더 자세히 보기 ↗', `더 보기 링크 속성·문구 ${href}`);
    }
    // 특성
    const traitView = (arr) => arr.map((x) => ({ name: x.name, cost: `${signed(x.cost)} 포인트`, desc: x.desc }));
    same(dom.traits.good, traitView(data.beginnerTraits.good), '꿀 특성(name·cost·desc)');
    same(dom.traits.freePointBad, traitView(data.beginnerTraits.freePointBad), '공짜 포인트 단점(name·cost·desc)');

    // 외부 지도 링크(문구·속성)
    const link = page.locator('#hero a.notice-link');
    assertEqual(await link.getAttribute('href'), data.meta.externalMapUrl, '지도 링크 href');
    assertEqual(await link.getAttribute('target'), '_blank', '지도 링크 target');
    const rel = (await link.getAttribute('rel')) ?? '';
    assert(rel.includes('noopener') && rel.includes('noreferrer'), '지도 링크 rel');
    const linkText = await link.textContent();
    assert(linkText.includes('지도 열기') && !linkText.includes('B42'), '지도 링크 문구는 버전 중립');

    // 앵커 내비: 링크 7개, 모두 대응 섹션 존재
    const hrefs = await page.$$eval('.site-nav a', (as) => as.map((a) => a.getAttribute('href')));
    assertEqual(hrefs.length, await count('main > section'), '내비 링크 수 = 섹션 수');
    for (const href of hrefs) assertEqual(await count(href), 1, `내비 대상 ${href}`);

    await context.close();
    return `타임라인 ${counts.타임라인[0]}, 키 ${counts.단축키[0]}, 무들 ${counts.무들[0]}, 직업 ${data.occupations.length}, 체크 ${counts.체크리스트[0]}, 규칙 ${counts.서버규칙[0]}, 모드 ${counts.추천모드[0]}, 특성 ${counts['꿀 특성'][0]}+${counts['공짜 포인트 단점'][0]} (요소별 정확 일치·가시성)`;
  });

  // ===== 2. 서버정보 복사 =====
  await check('2. 서버정보 복사', async () => {
    const info = data.serverInfo;
    const notes = [];
    const btn = (page, name) => page.getByRole('button', { name, exact: true });
    const toastShown = (page, text) => page.locator('#toast').filter({ hasText: text }).waitFor({ state: 'visible', timeout: 3000 });
    const clip = (page) => page.evaluate(() => navigator.clipboard.readText());

    // 앱과 같은 판별 함수로 "실제 데이터"의 IP 유효 여부를 정하고, 그 분기를 실제로 검증한다
    const realValid = isValidHost(info.ip);
    const real = await openPage();
    if (realValid) {
      assert(await btn(real.page, 'IP 복사').isEnabled(), '유효 IP: IP 복사 활성');
      assert(await btn(real.page, 'IP:포트 복사').isEnabled(), '유효 IP: IP:포트 복사 활성');
      assertEqual(await real.page.locator('#server .badge-pending').count(), 0, '유효 IP: "아직 입력 전" 없음');
      await btn(real.page, 'IP 복사').click();
      await toastShown(real.page, 'IP를 복사함');
      assertEqual(await clip(real.page), info.ip.trim(), '클립보드 값(IP)');
      await btn(real.page, 'IP:포트 복사').click();
      await toastShown(real.page, 'IP:포트를 복사함');
      assertEqual(await clip(real.page), `${info.ip.trim()}:${info.port}`, '클립보드 값(IP:포트)');
      notes.push('실제 데이터: 유효 IP → IP·IP:포트 복사 검증');
    } else {
      assert(await btn(real.page, 'IP 복사').isDisabled(), '무효 IP: IP 복사 비활성');
      assert(await btn(real.page, 'IP:포트 복사').isDisabled(), '무효 IP: IP:포트 복사 비활성');
      assertEqual((await real.page.locator('#server [data-field="ip"]').textContent()).trim(), info.ip, 'IP 원문 표시');
      assert(await real.page.locator('#server .badge-pending', { hasText: '아직 입력 전' }).isVisible(), '"아직 입력 전" 표시');
      notes.push('실제 데이터: 무효 IP → 복사 비활성');
    }
    // 포트 복사는 IP와 무관하게 동작해야 한다
    await btn(real.page, '포트 복사').click();
    await toastShown(real.page, '포트를 복사함');
    assertEqual(await clip(real.page), info.port, '클립보드 값(포트)');
    notes.push('포트 복사 + 토스트');
    // 비밀번호는 표시·복사 기능이 없어야 한다
    assertEqual(await real.page.locator('#server button', { hasText: '비밀번호' }).count(), 0, '비밀번호 복사 버튼 없음');
    await real.context.close();

    // 반대 분기: 응답 JSON의 ip를 반대 유효성 값으로 바꿔 한 번 더 검증한다
    const flipped = await openPage({
      route: overrideData((d) => {
        d.serverInfo.ip = realValid ? '팀장님께 확인 후 입력' : '192.168.0.10';
      }),
    });
    if (realValid) {
      assert(await btn(flipped.page, 'IP 복사').isDisabled(), '반대 분기(무효 IP): IP 복사 비활성');
      assert(await btn(flipped.page, 'IP:포트 복사').isDisabled(), '반대 분기(무효 IP): IP:포트 복사 비활성');
      assert(await flipped.page.locator('#server .badge-pending', { hasText: '아직 입력 전' }).isVisible(), '반대 분기: "아직 입력 전" 표시');
      notes.push('반대 분기: 무효 IP 비활성');
    } else {
      assert(await btn(flipped.page, 'IP 복사').isEnabled(), '반대 분기(유효 IP): IP 복사 활성');
      await btn(flipped.page, 'IP 복사').click();
      await toastShown(flipped.page, 'IP를 복사함');
      assertEqual(await clip(flipped.page), '192.168.0.10', '클립보드 값(IP)');
      await btn(flipped.page, 'IP:포트 복사').click();
      await toastShown(flipped.page, 'IP:포트를 복사함');
      assertEqual(await clip(flipped.page), `192.168.0.10:${info.port}`, '클립보드 값(IP:포트)');
      assertEqual(await flipped.page.locator('#server .badge-pending').count(), 0, '유효 IP에서는 "아직 입력 전" 없음');
      notes.push('반대 분기: 유효 IP 복사');
    }
    await flipped.context.close();

    // navigator.clipboard 실패 → execCommand 대체 경로
    const legacy = await openPage({
      initScript: () => {
        Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new Error('denied')) });
      },
    });
    await btn(legacy.page, '포트 복사').click();
    await toastShown(legacy.page, '포트를 복사함');
    assertEqual(await clip(legacy.page), info.port, '대체 방식 클립보드 값');
    await legacy.context.close();
    notes.push('execCommand 대체 경로');

    // 둘 다 실패 → 실패 토스트
    const failing = await openPage({
      initScript: () => {
        Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new Error('denied')) });
        document.execCommand = () => false;
      },
    });
    await btn(failing.page, '포트 복사').click();
    await toastShown(failing.page, '복사하지 못함 — 직접 선택해 복사하세요');
    await failing.context.close();
    notes.push('실패 토스트');
    return notes.join(', ');
  });

  // ===== 3. 무들 이미지 없음 상태 =====
  await check('3. 무들 이미지 없음 → emoji 표시, 깨진 img 0개', async () => {
    const { page, context } = await openPage();
    // lazy 이미지가 시도되도록 끝까지 스크롤
    await page.locator('#moodles .moodle').first().scrollIntoViewIfNeeded();
    await page.evaluate(async () => {
      for (let y = 0; y < document.scrollingElement.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 30));
      }
    });
    await page.waitForTimeout(500);

    const emojiVisible = await page.$$eval('#moodles .moodle', (cards) =>
      cards.filter((card) => {
        const el = card.querySelector('.moodle-emoji');
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && style.visibility === 'visible' && el.textContent.trim() !== '';
      }).length,
    );
    assertEqual(emojiVisible, data.moodles.length, 'emoji가 보이는 카드 수');

    const broken = await page.$$eval('img', (imgs) =>
      imgs.filter((img) => {
        const style = getComputedStyle(img);
        const r = img.getBoundingClientRect();
        const visible = style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && r.width > 0;
        return visible && img.naturalWidth === 0;
      }).length,
    );
    assertEqual(broken, 0, '깨진 img(보이는데 naturalWidth 0)');
    await context.close();

    // 이미지가 나중에 추가되면 자동으로 이미지가 보여야 한다
    const target = data.moodles[0];
    const withImage = await openPage({
      route: async (p) => {
        await p.route(`**/${target.image}`, (route) => route.fulfill({ contentType: 'image/png', body: PNG_1PX }));
      },
    });
    await withImage.page.locator(`#moodles .moodle[data-id="${target.id}"]`).scrollIntoViewIfNeeded();
    await withImage.page.locator(`#moodles .moodle[data-id="${target.id}"] .moodle-icon.has-image`).waitFor({ timeout: 3000 });
    const imgNode = withImage.page.locator(`#moodles .moodle[data-id="${target.id}"] img`);
    assertEqual(await imgNode.getAttribute('src'), target.image, '무들 이미지 경로(JSON image)');
    assertEqual(await imgNode.getAttribute('alt'), '', '장식 이미지 alt는 빈 문자열(제목과 중복 낭독 방지)');
    const emojiHidden = await withImage.page.locator(`#moodles .moodle[data-id="${target.id}"] .moodle-emoji`).evaluate((el) => getComputedStyle(el).visibility === 'hidden');
    assert(emojiHidden, '이미지 로드 후 emoji가 숨겨져야 함');
    await withImage.context.close();
    return `emoji ${emojiVisible}/${data.moodles.length}, 이미지 추가 시 교체 확인`;
  });

  // ===== 4. 체크리스트·직업 조합 저장 =====
  await check('4. 체크리스트·직업 조합 저장(reload 유지)', async () => {
    const total = data.day1Checklist.length;
    const { page, context } = await openPage();
    const progress = () => page.locator('#checklist .progress-count').textContent();
    assertEqual(await progress(), `0 / ${total}`, '초기 진행도');

    const boxes = page.locator('#checklist .check-input');
    await boxes.nth(0).check();
    await boxes.nth(2).check();
    assertEqual(await progress(), `2 / ${total}`, '2개 체크 후 진행도');
    await page.reload();
    await page.waitForSelector('body[data-ready="true"]');
    assertEqual(await progress(), `2 / ${total}`, 'reload 후 진행도');
    assertEqual(await boxes.nth(0).isChecked(), true, 'reload 후 1번 체크');
    assertEqual(await boxes.nth(2).isChecked(), true, 'reload 후 3번 체크');
    assertEqual(await boxes.nth(1).isChecked(), false, 'reload 후 2번 미체크');

    await page.getByRole('button', { name: '체크 초기화' }).click();
    assertEqual(await progress(), `0 / ${total}`, '초기화 후 진행도');
    await page.reload();
    await page.waitForSelector('body[data-ready="true"]');
    assertEqual(await progress(), `0 / ${total}`, '초기화 후 reload 진행도');

    // JSON에서 사라진 id는 무시
    await page.evaluate((id) => localStorage.setItem('pz-guide:day1:v1', JSON.stringify([id, 'chk_removed', 42])), data.day1Checklist[0].id);
    await page.reload();
    await page.waitForSelector('body[data-ready="true"]');
    assertEqual(await progress(), `1 / ${total}`, '알 수 없는 id 무시');

    // ---- 직업 조합(담기) ----
    const add = (id) => page.locator(`#team .job-card[data-id="${id}"] .btn-add`).click();
    const members = () => page.$$eval('#team .team-member.is-draft', (els) => els.map((el) => el.dataset.job));
    const rosterCount = (data.teamRoster ?? []).length;
    const burglarWarning = page.locator('#team .warning[data-warning="burglar"]');
    await add('fireofficer');
    // 담은 직업에 이름 적기 → 새로고침해도 유지
    await page.getByLabel('1번 소방관 이름').fill('김생존');
    await burglarWarning.waitFor({ state: 'visible' });
    await page.reload();
    await page.waitForSelector('body[data-ready="true"]');
    same(await members(), ['fireofficer'], 'reload 후 팀 구성');
    assertEqual(await page.getByLabel('1번 소방관 이름').inputValue(), '김생존', 'reload 후 이름 유지');
    assertEqual((await page.locator('#team .team-count').textContent()).trim(), `확정 ${rosterCount} · 초안 1`, '팀 인원 표시');
    // 명단에 올릴 줄 복사: teamRoster 배열에 붙여 넣을 JSON 한 줄
    await page.getByRole('button', { name: '명단에 올릴 줄 복사' }).click();
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).trim().replace(/,$/, '');
    same(JSON.parse(copied), { name: '김생존', job: 'fireofficer' }, '명단용 줄 복사');
    assert(await burglarWarning.isVisible(), '도둑 미포함 경고 노출');
    assert((await burglarWarning.textContent()).includes('차량 배선을 딸 사람이 없음'), '경고 문구');

    await add('burglar');
    assertEqual(await burglarWarning.count(), 0, '도둑 포함 시 경고 사라짐');
    await add('burglar'); // 중복 담기 허용
    same(await members(), ['fireofficer', 'burglar', 'burglar'], '중복 담기 허용');
    assertEqual(
      (await page.locator('#team .job-card[data-id="burglar"] .job-in-team').textContent()).trim(),
      '팀에 2명',
      '카드의 담긴 인원',
    );

    // 역할 커버리지: 역할 목록은 JSON에서 추출
    const roles = [...new Set(data.occupations.map((o) => o.role))];
    assertEqual(await page.locator('#team .coverage-item').count(), roles.length, '커버리지 역할 수');
    assert(await page.locator('#team .coverage-item.is-filled', { hasText: '차량/기동' }).count() === 1, '차량/기동 충족 표시');
    assert(await page.locator('#team .coverage-item.is-missing', { hasText: '생활/지원' }).count() === 1, '생활/지원 미충족 표시');

    // 전투/파밍이 0명이면 경고(1번 소방관 빼기)
    await page.getByRole('button', { name: '1번 소방관 빼기' }).click();
    assert(await page.locator('#team .warning[data-warning="combat"]').isVisible(), '전투/파밍 0명 경고');

    // 인원 제한 없음: 7명 이상 담아도 담기 버튼이 계속 동작
    for (const id of ['chef', 'doctor', 'carpenter', 'mechanic', 'farmer', 'veteran']) await add(id);
    assertEqual(await page.locator('#team .team-member.is-draft').count(), 8, '8명 담김(제한 없음)');
    assertEqual(await page.locator('#team .btn-add[disabled]').count(), 0, '담기 버튼 비활성 없음');
    // 이름이 빈 사람이 있으면 복사하지 않고 안내
    await page.getByRole('button', { name: '명단에 올릴 줄 복사' }).click();
    await page.locator('#toast', { hasText: '이름을 모두 적어야' }).waitFor({ timeout: 2000 });

    // 이전 버전 저장값(v2: 직업 id 배열 / v1: 빈 칸 포함 슬롯)은 이름 없는 초안으로 옮기고 알 수 없는 id는 버림
    await page.evaluate(() => {
      localStorage.removeItem('pz-guide:team:v3');
      localStorage.removeItem('pz-guide:team:v2');
      localStorage.setItem('pz-guide:team:v1', JSON.stringify(['', 'nobody', 'chef', 7, null, 'doctor']));
    });
    await page.reload();
    await page.waitForSelector('body[data-ready="true"]');
    same(await members(), ['chef', 'doctor'], 'v1 저장값 이전');

    await page.getByRole('button', { name: '초안 비우기' }).click();
    assertEqual(await page.locator('#team .team-member.is-draft').count(), 0, '초안 비우기');
    await page.reload();
    await page.waitForSelector('body[data-ready="true"]');
    assertEqual(await page.locator('#team .team-member.is-draft').count(), 0, '비운 뒤 reload');
    await context.close();

    // localStorage 접근이 예외를 던지는 환경(사생활 모드 등): 메모리로 동작하고 에러가 없어야 한다
    const before = pageErrors.length + consoleErrors.length;
    const blocked = await openPage({
      initScript: () => {
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('denied', 'SecurityError');
          },
        });
      },
    });
    await blocked.page.locator('#checklist .check-input').nth(0).check();
    await blocked.page.locator('#team .job-card[data-id="doctor"] .btn-add').click();
    assertEqual(await blocked.page.locator('#checklist .progress-count').textContent(), `1 / ${total}`, 'localStorage 차단 시 진행도');
    assertEqual(pageErrors.length + consoleErrors.length, before, 'localStorage 차단 시 에러 없음');
    await blocked.context.close();
    return 'localStorage 차단 환경 포함';
  });

  // ===== 무들 검색·필터 (보조 확인) =====
  await check('4-2. 무들 검색·카테고리 필터', async () => {
    const { page, context } = await openPage();
    const cards = page.locator('#moodles .moodle:visible');
    await page.getByLabel('무들 검색').fill(data.moodles[0].name.slice(0, 2));
    assert((await cards.count()) >= 1, '이름 검색 결과');
    await page.getByLabel('무들 검색').fill('존재하지-않는-검색어');
    assertEqual(await cards.count(), 0, '결과 0건');
    assert(await page.locator('#moodles .empty').isVisible(), '0건 안내 문구');
    await page.getByRole('button', { name: '검색 초기화' }).click();
    assertEqual(await cards.count(), data.moodles.length, '검색 초기화 후 전체');

    const categories = [...new Set(data.moodles.map((m) => m.category))];
    assertEqual(await page.locator('#moodles .chip').count(), categories.length + 1, '카테고리 칩 수(전체 포함)');
    const target = categories[0];
    await page.locator('#moodles .chip', { hasText: target }).click();
    assertEqual(await cards.count(), data.moodles.filter((m) => m.category === target).length, `${target} 필터`);

    // 위험도 한글 배지
    await page.locator('#moodles .chip', { hasText: '전체' }).click();
    const labels = { low: '낮음', medium: '주의', high: '위험', critical: '치명' };
    for (const m of data.moodles) {
      const badge = await page.locator(`#moodles .moodle[data-id="${m.id}"] .badge-level`).textContent();
      assertEqual(badge, labels[m.dangerLevel], `${m.id} 위험도 배지`);
    }
    await context.close();
  });

  // ===== 5(선택). file:// 안내 =====
  await check('file:// 로 열면 오류 안내 표시', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
    const box = page.locator('#load-error');
    await box.waitFor({ state: 'visible', timeout: 3000 });
    assert((await box.textContent()).includes('python -m http.server 8000'), '해결 명령 안내');
    await context.close();
  });

  // ===== 스크립트 로드 실패 =====
  await check('main.js 로드 실패(404) 시 오류 안내 표시, "불러오는 중" 고착 없음', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.route('**/src/main.js', (route) => route.fulfill({ status: 404, body: 'not found' }));
    await page.goto(BASE);
    const box = page.locator('#load-error');
    await box.waitFor({ state: 'visible', timeout: 5000 });
    const text = await box.textContent();
    assert(text.includes('스크립트') && text.includes('새로고침') && text.includes('최신 브라우저'), `원인·해결 안내 문구: ${text.trim().slice(0, 80)}`);
    assertEqual(await page.locator('#loading').isVisible(), false, '"불러오는 중" 문구가 남지 않아야 함');
    await context.close();
  });

  await check('main.js가 정상 로드되면 오류 안내가 나타나지 않음(8초 감시 오탐 없음)', async () => {
    const { page, context } = await openPage();
    await page.waitForTimeout(8600); // 감시 타이머(8초)가 지난 뒤에도 안내가 없어야 함
    assertEqual(await page.locator('#load-error').isVisible(), false, '오류 안내 오탐');
    assertEqual(await page.locator('#app').isVisible(), true, '본문 표시');
    await context.close();
  });

  // ===== 6. 반응형 =====
  const viewports = [
    { name: '1440x900', options: { viewport: { width: 1440, height: 900 } } },
    { name: '960x1000', options: { viewport: { width: 960, height: 1000 } } },
    { name: '390x844', options: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: '360x740', options: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true } },
  ];
  for (const vp of viewports) {
    await check(`6. 반응형 ${vp.name}: 가로 스크롤 없음 + 스크린샷`, async () => {
      const { page, context } = await openPage({ contextOptions: vp.options });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      // 직업 상세를 펼치고 몇 명 담아 경고·팀 영역도 화면에 나오게 한다
      await page.$$eval('#team .job-more', (els) => els.forEach((el) => { el.open = true; }));
      await page.locator('#team .job-card[data-id="fireofficer"] .btn-add').click();
      await page.locator('#team .job-card[data-id="unemployed"] .btn-add').click();
      await page.locator('#checklist .check-input').nth(0).check();
      // 기준은 clientWidth(세로 스크롤바 폭을 뺀 실제 레이아웃 폭). innerWidth는 스크롤바 폭을 포함해 판정이 느슨해진다.
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.scrollingElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      await page.screenshot({ path: path.join(OUT_DIR, `responsive-${vp.name}.png`), fullPage: true });
      await context.close();
      assert(scrollWidth <= clientWidth, `가로 스크롤 발생: scrollWidth ${scrollWidth} > clientWidth ${clientWidth}`);
      return `scrollWidth ${scrollWidth} <= clientWidth ${clientWidth}`;
    });
  }

  // ===== 경고 기준 누락 시 console.warn =====
  await check('경고 기준(도둑 id) 데이터 누락 시 console.warn만 남기고 화면은 정상', async () => {
    const warnings = [];
    const mutate = overrideData((d) => {
      d.occupations = d.occupations.filter((o) => o.id !== 'burglar');
    });
    const { page, context } = await openPage({
      route: async (p) => {
        p.on('console', (msg) => msg.type() === 'warning' && warnings.push(msg.text()));
        await mutate(p);
      },
    });
    assert(warnings.some((w) => w.includes('경고 기준 직업/역할을 데이터에서 찾지 못함')), `console.warn 없음: ${JSON.stringify(warnings)}`);
    await page.locator('#team .job-card[data-id="fireofficer"] .btn-add').click();
    assertEqual(await page.locator('#team .warning[data-warning="burglar"]').count(), 0, '도둑 데이터가 없으면 도둑 경고 생략');
    await context.close();
  });

  // ===== 확정 명단(teamRoster)·약도·차량 가이드 =====
  await check('확정 명단(JSON) 표시·약도 마커↔목록 연결·차량 가이드 단계', async () => {
    const roster = [
      { name: '김생존', job: 'burglar' },
      { name: '이목수', job: 'carpenter', note: '거점 담당' },
    ];
    const { page, context } = await openPage({ route: overrideData((d) => { d.teamRoster = roster; }) });
    const rows = await page.$$eval('#team .team-member.is-roster', (els) =>
      els.map((el) => [el.querySelector('.member-name').textContent, el.querySelector('.member-job').textContent]),
    );
    same(rows, [['김생존', '도둑'], ['이목수', '목수']], '확정 명단 이름·직업');
    assertEqual(await page.locator('#team .warning[data-warning="burglar"]').count(), 0, '명단에 도둑이 있으면 도둑 경고 없음');
    assertEqual((await page.locator('#team .team-count').textContent()).trim(), '확정 2 · 초안 0', '확정 인원 표시');
    assert(await page.locator('#team .coverage-item.is-filled', { hasText: '거점/제작' }).count() === 1, '명단 직업이 역할 커버리지에 반영');
    await context.close();

    // 약도: 장소 이름·번호가 JSON과 같고, 마커를 누르면 해당 장소가 강조됨
    const mapView = await openPage({ contextOptions: { viewport: { width: 1440, height: 900 } } });
    const places = data.townMap?.places ?? [];
    same(
      await mapView.page.$$eval('#map .place', (els) => els.map((el) => [el.dataset.no, el.querySelector('.place-name').textContent])),
      places.map((p, i) => [String(p.no ?? i + 1), p.name]),
      '약도 장소 목록',
    );
    if (places.length > 1) {
      const target = places[1];
      await mapView.page.locator(`#map .map-pin[data-no="${target.no}"]`).click();
      assert(await mapView.page.locator(`#map .place.is-active[data-no="${target.no}"]`).isVisible(), '핀 클릭 → 장소 강조');
      // 지도 이미지가 실제로 로드됨(깨진 이미지 아님)
      const loaded = await mapView.page.$eval('#map .map-image', (img) => img.complete && img.naturalWidth > 0);
      assert(loaded, '지도 이미지 로드');
    }
    // 차량 가이드: 단계 제목이 JSON 순서대로
    same(
      await mapView.page.$$eval('#vehicle .vehicle-step-title', (els) => els.map((el) => el.textContent)),
      (data.vehicleGuide?.steps ?? []).map((s) => s.title),
      '차량 단계 제목',
    );
    await mapView.context.close();
    return `명단 ${roster.length}명 렌더링, 약도 ${places.length}곳, 차량 ${(data.vehicleGuide?.steps ?? []).length}단계`;
  });

  // ===== 모바일 전용 레이아웃 =====
  await check('모바일 390px: 상단 헤더·하단 탭바 5개·무들 아코디언·직업↔팀 탭 전환', async () => {
    const { page, context } = await openPage({
      contextOptions: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    });
    assertEqual(await page.locator('.site-nav').isVisible(), false, '모바일에서 상단 칩 내비 숨김');
    assert(await page.locator('.topbar').isVisible(), '상단 슬림 헤더 표시');
    // 히어로 공지문이 상단 헤더에 가려지지 않음
    const gap = await page.evaluate(() => {
      const bar = document.querySelector('.topbar').getBoundingClientRect();
      const notice = document.querySelector('.notice').getBoundingClientRect();
      return notice.top - bar.bottom;
    });
    assert(gap >= 0, `히어로가 상단 헤더에 가려짐(${gap}px)`);

    // 하단 탭바: 5개, 높이 56px 이상, 탭하면 해당 섹션으로 이동하고 활성 표시
    assertEqual(await page.locator('.tabbar a').count(), 5, '하단 탭 수');
    const barHeight = await page.locator('.tabbar').evaluate((el) => el.getBoundingClientRect().height);
    assert(barHeight >= 56, `탭바 높이 ${barHeight}`);
    for (const id of ['moodles', 'keys', 'server']) {
      await page.locator(`.tabbar a[href="#${id}"]`).tap();
      await page.waitForFunction(
        (sid) => document.querySelector(`.tabbar a[href="#${sid}"]`)?.getAttribute('aria-current') === 'location',
        id,
        { timeout: 4000 },
      );
      // 부드러운 스크롤이 끝나 섹션 머리가 상단 헤더 바로 아래에 올 때까지 기다린다
      const settled = await page
        .waitForFunction(
          (sid) => {
            const top = document.getElementById(sid).getBoundingClientRect().top;
            return top >= 0 && top < 120;
          },
          id,
          { timeout: 4000 },
        )
        .then(() => true, () => false);
      const top = await page.locator(`#${id}`).evaluate((el) => Math.round(el.getBoundingClientRect().top));
      assert(settled, `#${id} 탭 이동 후 섹션 위치 ${top}`);
    }

    // 무들 아코디언: 기본은 원인 숨김·대처 1줄, "원인 보기"로 펼침
    const card = page.locator('#moodles .moodle').first();
    await card.scrollIntoViewIfNeeded();
    assertEqual(await card.locator('.moodle-cause').isVisible(), false, '접힌 상태에서 원인 숨김');
    assert(await card.locator('.moodle-fix-text').isVisible(), '접힌 상태에서도 대처 표시');
    await card.getByRole('button', { name: '원인 보기' }).tap();
    assert(await card.locator('.moodle-cause').isVisible(), '펼치면 원인 표시');
    assertEqual(await card.locator('.moodle-more').getAttribute('aria-expanded'), 'true', 'aria-expanded');
    const othersFolded = await page.evaluate(() =>
      [...document.querySelectorAll('#moodles .moodle')]
        .slice(1)
        .every((c) => getComputedStyle(c.querySelector('.moodle-cause')).display === 'none'),
    );
    assert(othersFolded, '나머지 카드는 접힌 상태 유지');

    // 직업 가이드 ↔ 팀 조합 세그먼트 탭
    await page.locator('#team').scrollIntoViewIfNeeded();
    const guide = page.locator('#team .guide-panel');
    const panel = page.locator('#team .team-panel');
    assert(await guide.isVisible(), '기본은 직업 가이드');
    assertEqual(await panel.isVisible(), false, '기본은 팀 패널 숨김');
    await page.locator('#team .job-card[data-id="burglar"] .btn-add').tap();
    const expectedTab = `우리 팀 (${(data.teamRoster ?? []).length + 1})`;
    const teamTab = page.getByRole('tab', { name: /우리 팀/ });
    assertEqual((await teamTab.textContent()).trim(), expectedTab, '탭에 인원 표시');
    await teamTab.tap();
    assert(await panel.isVisible(), '우리 팀 탭 전환');
    assertEqual(await guide.isVisible(), false, '직업 가이드 숨김');
    same(await page.$$eval('#team .team-member.is-draft', (els) => els.map((el) => el.dataset.job)), ['burglar'], '담은 직업 표시');
    await page.reload();
    await page.waitForSelector('body[data-ready="true"]');
    assertEqual((await page.getByRole('tab', { name: /우리 팀/ }).textContent()).trim(), expectedTab, 'reload 후 localStorage 유지');
    await page.getByRole('tab', { name: /우리 팀/ }).tap();
    await page.getByRole('tab', { name: '직업 가이드' }).tap();
    assert(await page.locator('#team .guide-panel').isVisible(), '직업 가이드로 복귀');

    // 상단 [목차]: 전체 섹션 목록을 펼치고, 항목을 누르면 이동 후 닫힘
    await page.getByRole('button', { name: '목차' }).tap();
    const toc = page.locator('#toc-sheet');
    assert(await toc.isVisible(), '목차 펼침');
    assertEqual(await toc.locator('a').count(), await page.locator('.site-nav a').count(), '목차 항목 수 = 전체 섹션 수');
    await toc.getByRole('link', { name: '차량 타기' }).tap();
    assertEqual(await toc.isVisible(), false, '항목 선택 후 목차 닫힘');
    await page.waitForFunction(() => location.hash === '#vehicle');

    const wide = await page.evaluate(() => document.scrollingElement.scrollWidth > document.documentElement.clientWidth);
    assertEqual(wide, false, '페이지 가로 스크롤');
    await context.close();
  });

  await check('PC 1440px: 좌측 사이드바 220px·우측 sticky 팀 패널 / 960px: 상단 1줄 바·2단', async () => {
    const wideView = await openPage({ contextOptions: { viewport: { width: 1440, height: 900 } } });
    let page = wideView.page;
    const navBox = await page.locator('.site-nav').boundingBox();
    assert(Math.round(navBox.width) === 220, `사이드바 폭 ${navBox.width}`);
    assertEqual(await page.locator('.tabbar').isVisible(), false, 'PC에서 탭바 숨김');
    assertEqual(await page.locator('#team .segment').isVisible(), false, 'PC에서 세그먼트 탭 숨김');
    await page.locator('#team .job-card').nth(6).scrollIntoViewIfNeeded();
    const pos = await page.evaluate(() => {
      const panelEl = document.querySelector('#team .team-panel');
      const listEl = document.querySelector('#team .job-list');
      const panel = panelEl.getBoundingClientRect();
      const list = listEl.getBoundingClientRect();
      return {
        panelLeft: Math.round(panel.left),
        listRight: Math.round(list.right),
        panelTop: Math.round(panel.top),
        cols: getComputedStyle(listEl).gridTemplateColumns.split(' ').length,
        position: getComputedStyle(panelEl).position,
      };
    });
    assert(pos.position === 'sticky' && pos.panelLeft >= pos.listRight, `팀 패널이 오른쪽 sticky가 아님 ${JSON.stringify(pos)}`);
    assert(pos.panelTop >= 0 && pos.panelTop < 100, `스크롤해도 팀 패널이 화면에 붙어 있어야 함(top ${pos.panelTop})`);
    assertEqual(pos.cols, 2, '직업 카드 2단');
    const moodleCols = await page.$eval('#moodles .moodle-list', (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert(moodleCols >= 2, `무들 ${moodleCols}단`);
    await wideView.context.close();

    const half = await openPage({ contextOptions: { viewport: { width: 960, height: 900 } } });
    page = half.page;
    const bar = await page.locator('.site-nav').boundingBox();
    assert(bar.y === 0 && bar.width >= 900 && bar.height <= 60, `960px 상단 1줄 바 ${JSON.stringify(bar)}`);
    const serverCols = await page.$eval('#server .server-grid', (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assertEqual(serverCols, 2, '960px 서버 2단');
    const keyCols = await page.$eval('#keys .key-groups', (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assertEqual(keyCols, 2, '960px 단축키 2단');
    await half.context.close();
    return `PC 직업 ${pos.cols}단·무들 ${moodleCols}단, 960px 서버·단축키 2단`;
  });

  // ===== 스타일: 색은 :root 토큰으로만 =====
  await check('styles.css: :root 밖에 색 리터럴 없음', async () => {
    const css = await fs.readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8');
    const start = css.indexOf(':root');
    const end = css.indexOf('}', start);
    const outside = (css.slice(0, start) + css.slice(end + 1)).replace(/\/\*[\s\S]*?\*\//g, '');
    const hits = outside.match(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g) ?? [];
    assert(hits.length === 0, `:root 밖 색 리터럴 ${hits.length}건: ${hits.join(', ')}`);
  });

  // ===== 5. pageerror / console error =====
  await check('5. pageerror·console error 0건', async () => {
    assert(pageErrors.length === 0, `pageerror ${pageErrors.length}건: ${pageErrors.join(' | ')}`);
    assert(consoleErrors.length === 0, `console error ${consoleErrors.length}건: ${consoleErrors.join(' | ')}`);
    return '무들 이미지 404·외부 글꼴(Google Fonts·jsDelivr) 로드 오류 제외';
  });
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과${failed.length ? `, 실패 ${failed.length}건` : ''}`);
process.exit(failed.length > 0 ? 1 : 0);
