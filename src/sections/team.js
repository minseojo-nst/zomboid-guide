// 직업 가이드(occupations) → 우리 팀(인원 제한 없음) + 꿀 특성(beginnerTraits).
// - 확정 명단: data/guide-data.json의 teamRoster(이름·직업). 모두에게 같은 명단이 보인다.
// - 내 초안: 이 브라우저에만 저장. 이름을 적고 "명단에 올릴 줄 복사"로 담당자에게 보내면 JSON에 반영한다.
// PC(1200px~): 왼쪽 직업 카드 2단 + 오른쪽 sticky 팀 패널. 768~1199px: 팀 패널을 카드 위에 둠.
// 모바일: [직업 가이드] [우리 팀 (N)] 세그먼트 탭으로 전환.
import { h, clear, list, uid } from '../lib/dom.js';
import { formatSigned } from '../lib/format.js';
import { loadJSON, saveJSON } from '../lib/storage.js';
import { showToast } from '../lib/toast.js';
import { copyText } from '../lib/clipboard.js';
import { moreInfoLink, moreInfoUrlOf } from '../lib/links.js';

const STORAGE_KEY = 'pz-guide:team:v3'; // 내 초안: [{ name, job }] (인원 제한 없음)
const LEGACY_KEYS = ['pz-guide:team:v2', 'pz-guide:team:v1']; // 이전 버전: 직업 id 배열(v1은 빈 칸 '' 포함)
const NAME_MAX = 20;
const BURGLAR_ID = 'burglar'; // 차량 배선 따기 특수 능력을 가진 직업
const COMBAT_ROLE = '전투/파밍';
const ALL = '전체';
const DIFFICULTY_ORDER = { 쉬움: 0, 보통: 1, 어려움: 2 };
const DIFFICULTY_CLASS = { 쉬움: 'is-easy', 보통: 'is-normal', 어려움: 'is-hard' };

/** 포인트 증감 색 클래스. 0이나 숫자가 아닌 값은 중립(빈 문자열) */
function pointsClass(points) {
  const n = Number(points);
  if (!Number.isFinite(n)) return '';
  if (n > 0) return 'is-gain';
  if (n < 0) return 'is-spend';
  return '';
}

function pointsChip(points) {
  return h('span', { class: `points ${pointsClass(points)}`, text: `시작 포인트 ${formatSigned(points)}` });
}

/** "전투/파밍" → "전투" (필터 칩·팀 목록용 짧은 이름) */
function roleShort(role) {
  return String(role ?? '').split('/')[0].trim();
}

function cleanName(value) {
  return String(value ?? '').trim().slice(0, NAME_MAX);
}

/** 내 초안을 복원한다. v3가 없으면 이전 버전(직업 id 배열)에서 옮겨 온다. 알 수 없는 직업은 버린다. */
function restoreDrafts(jobById) {
  const saved = loadJSON(STORAGE_KEY, null);
  if (Array.isArray(saved)) {
    return saved
      .filter((m) => m && typeof m === 'object' && jobById.has(m.job))
      .map((m) => ({ name: cleanName(m.name), job: m.job }));
  }
  for (const key of LEGACY_KEYS) {
    const legacy = loadJSON(key, null);
    if (Array.isArray(legacy)) {
      return legacy.filter((id) => typeof id === 'string' && jobById.has(id)).map((job) => ({ name: '', job }));
    }
  }
  return [];
}

/** JSON 확정 명단. 이름이 없거나 직업이 없는 줄은 버리고, 알 수 없는 직업은 그대로 보여 주되 역할 계산에서 뺀다. */
function readRoster(data) {
  return list(data.teamRoster)
    .filter((m) => m && typeof m === 'object' && cleanName(m.name) !== '' && typeof m.job === 'string')
    .map((m) => ({ name: cleanName(m.name), job: m.job, note: typeof m.note === 'string' ? m.note : '' }));
}

function bulletList(className, items) {
  const values = list(items).filter((value) => typeof value === 'string' && value !== '');
  if (values.length === 0) return h('p', { class: 'job-none', text: '없음' });
  return h('ul', { class: className }, values.map((value) => h('li', { text: value })));
}

function renderTraitGroup(kind, title, note, traits) {
  return h(
    'div',
    { class: 'trait-group', 'data-trait-group': kind },
    h('h4', { text: title }),
    h('p', { class: 'trait-note', text: note }),
    h(
      'ul',
      {},
      traits.map((trait) =>
        h(
          'li',
          { class: 'trait' },
          h(
            'p',
            { class: 'trait-head' },
            h('strong', { class: 'trait-name', text: trait?.name }),
            h('span', { class: `cost ${pointsClass(trait?.cost)}`, text: `${formatSigned(trait?.cost)} 포인트` }),
          ),
          h('p', { class: 'trait-desc', text: trait?.desc }),
        ),
      ),
    ),
  );
}

export function renderTeam(body, data) {
  const jobs = list(data.occupations);
  const jobById = new Map(jobs.map((job) => [job.id, job]));
  // 역할 목록은 데이터에서 동적으로 뽑는다(등장 순서 유지)
  const roles = [...new Set(jobs.map((job) => job.role))];
  const roster = readRoster(data);
  const drafts = restoreDrafts(jobById);
  clear(body);

  // 경고 기준(도둑 id, 전투/파밍 역할)이 데이터에서 사라지면 해당 경고는 조용히 빠지므로 개발자가 알 수 있게 남긴다
  if (!jobById.has(BURGLAR_ID) || !roles.includes(COMBAT_ROLE)) {
    console.warn(
      `경고 기준 직업/역할을 데이터에서 찾지 못함 (id "${BURGLAR_ID}": ${jobById.has(BURGLAR_ID)}, 역할 "${COMBAT_ROLE}": ${roles.includes(COMBAT_ROLE)})`,
    );
  }
  const unknownJobs = roster.filter((m) => !jobById.has(m.job)).map((m) => m.job);
  if (unknownJobs.length > 0) console.warn(`teamRoster에 알 수 없는 직업 id: ${[...new Set(unknownJobs)].join(', ')}`);

  /** 확정 명단 + 내 초안의 직업 id(역할·경고 계산용) */
  const teamJobs = () => [...roster.map((m) => m.job), ...drafts.map((m) => m.job)].filter((id) => jobById.has(id));

  let activeRole = ALL;
  let sortMode = 'pick';

  // ── 모바일 세그먼트 탭 ─────────────────────────────
  const guidePanelId = uid('job-guide');
  const teamPanelId = uid('team-panel');
  const layout = h('div', { class: 'team-layout', 'data-view': 'guide' });
  const tabGuide = h('button', {
    type: 'button',
    role: 'tab',
    class: 'segment-tab',
    id: uid('tab'),
    'aria-controls': guidePanelId,
    'aria-selected': 'true',
    'data-view': 'guide',
    text: '직업 가이드',
  });
  const tabTeam = h('button', {
    type: 'button',
    role: 'tab',
    class: 'segment-tab',
    id: uid('tab'),
    'aria-controls': teamPanelId,
    'aria-selected': 'false',
    'data-view': 'team',
    tabindex: '-1',
  });
  const tabs = [tabGuide, tabTeam];
  function setView(view, { focus = false } = {}) {
    layout.dataset.view = view;
    tabs.forEach((tab) => {
      const selected = tab.dataset.view === view;
      tab.setAttribute('aria-selected', String(selected));
      tab.setAttribute('tabindex', selected ? '0' : '-1');
      if (selected && focus) tab.focus();
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => setView(tab.dataset.view));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      setView(next.dataset.view, { focus: true });
    });
  });
  const segment = h('div', { class: 'segment', role: 'tablist', 'aria-label': '직업 가이드와 우리 팀 전환' }, tabs);

  // ── 직업 카드 ─────────────────────────────────────
  const countBadges = new Map(); // job.id → "팀에 N명"

  const cards = jobs.map((job, index) => {
    const add = h('button', { type: 'button', class: 'btn btn-primary btn-add', text: '+ 우리 팀에 담기' });
    add.addEventListener('click', () => {
      drafts.push({ name: '', job: job.id });
      persist();
      update();
      showToast(`${job.name}을(를) 내 초안에 담음 — 우리 팀에서 이름을 적으세요`);
    });
    const inTeam = h('span', { class: 'job-in-team', hidden: true });
    countBadges.set(job.id, inTeam);

    const card = h(
      'li',
      { class: 'job-card', 'data-id': job.id, 'data-role': job.role },
      h(
        'div',
        { class: 'job-head' },
        h('h3', { class: 'job-name', text: job.name }),
        h('span', { class: 'role-chip', text: job.role }),
      ),
      h(
        'p',
        { class: 'job-badges' },
        job.difficulty
          ? h('span', { class: `badge badge-difficulty ${DIFFICULTY_CLASS[job.difficulty] ?? ''}`, text: `난이도 ${job.difficulty}` })
          : null,
        job.beginnerPick === true ? h('span', { class: 'badge badge-pick', text: '초보 추천' }) : null,
        pointsChip(job.points),
      ),
      job.oneLiner ? h('p', { class: 'job-oneliner', text: job.oneLiner }) : null,
      h(
        'dl',
        { class: 'job-facts' },
        h('div', {}, h('dt', { text: '기술 보너스' }), h('dd', { text: job.bonuses })),
        h('div', {}, h('dt', { text: '특수 능력' }), h('dd', { text: job.special })),
      ),
      h(
        'details',
        { class: 'job-more' },
        h('summary', { text: '상세 보기' }),
        h(
          'div',
          { class: 'job-more-body' },
          h('h4', { text: '추천 특성' }),
          bulletList('trait-tags is-good', job.recommendedTraits),
          h('h4', { text: '피해야 할 특성' }),
          bulletList('trait-tags is-bad', job.avoidTraits),
          h('h4', { text: '초반 할 일' }),
          bulletList('job-tasks', job.earlyTasks),
          h('h4', { text: '팀 활용' }),
          h('p', { class: 'job-tip', text: job.teamTip }),
        ),
      ),
      h('div', { class: 'job-actions' }, add, inTeam),
    );
    card._order = index;
    return card;
  });

  const cardList = h('ul', { class: 'job-list' }, cards);
  const filterChips = [ALL, ...roles].map((role) => {
    const chip = h('button', {
      type: 'button',
      class: 'chip',
      'aria-pressed': role === ALL ? 'true' : 'false',
      'data-role': role,
      text: role === ALL ? ALL : roleShort(role),
    });
    chip.addEventListener('click', () => {
      activeRole = role;
      filterChips.forEach((other) => other.setAttribute('aria-pressed', other === chip ? 'true' : 'false'));
      applyFilter();
    });
    return chip;
  });
  const sortId = uid('job-sort');
  const sortSelect = h(
    'select',
    { id: sortId, class: 'select select-sm' },
    h('option', { value: 'pick', text: '초보자 추천순' }),
    h('option', { value: 'data', text: '기본 순서' }),
  );
  sortSelect.addEventListener('change', () => {
    sortMode = sortSelect.value;
    applyFilter();
  });
  const jobCount = h('p', { class: 'result-count', role: 'status', 'aria-live': 'polite' });

  function sortKey(card) {
    const job = jobById.get(card.dataset.id);
    if (sortMode === 'data') return [card._order];
    return [job?.beginnerPick === true ? 0 : 1, DIFFICULTY_ORDER[job?.difficulty] ?? 3, card._order];
  }
  function applyFilter() {
    const sorted = [...cards].sort((a, b) => {
      const ka = sortKey(a);
      const kb = sortKey(b);
      for (let i = 0; i < ka.length; i += 1) if (ka[i] !== kb[i]) return ka[i] - kb[i];
      return 0;
    });
    cardList.append(...sorted); // 같은 노드를 다시 붙이면 순서만 바뀐다(이벤트·열림 상태 유지)
    let shown = 0;
    for (const card of cards) {
      const visible = activeRole === ALL || card.dataset.role === activeRole;
      card.hidden = !visible;
      if (visible) shown += 1;
    }
    jobCount.textContent = `직업 ${jobs.length}개 중 ${shown}개 표시`;
  }

  const guidePanel = h(
    'div',
    { class: 'guide-panel', id: guidePanelId, role: 'tabpanel', 'aria-labelledby': tabGuide.id },
    h(
      'div',
      { class: 'job-tools' },
      h('div', { class: 'chips', role: 'group', 'aria-label': '역할 필터' }, filterChips),
      h('div', { class: 'field field-inline' }, h('label', { for: sortId, text: '정렬' }), sortSelect),
    ),
    jobCount,
    cardList,
  );

  // ── 우리 팀 패널 ──────────────────────────────────
  const teamCount = h('span', { class: 'team-count' });
  const rosterList = h('ol', { class: 'team-members roster' });
  const draftList = h('ol', { class: 'team-members drafts' });
  const coverageList = h('ul', { class: 'coverage' });
  const warnings = h('div', { class: 'warnings', role: 'status', 'aria-live': 'polite' });
  const copyButton = h('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    text: '명단에 올릴 줄 복사',
    onclick: async () => {
      if (drafts.length === 0) {
        showToast('내 초안이 비어 있음 — 직업 카드에서 먼저 담으세요', { error: true });
        return;
      }
      if (drafts.some((m) => m.name === '')) {
        showToast('이름을 모두 적어야 복사할 수 있음', { error: true });
        draftList.querySelector('input[value=""], input:placeholder-shown')?.focus();
        return;
      }
      // teamRoster 배열에 그대로 붙여 넣을 수 있는 형식
      const lines = drafts.map((m) => `    ${JSON.stringify({ name: m.name, job: m.job })},`).join('\n');
      const ok = await copyText(lines);
      if (ok) showToast(`${drafts.length}줄을 복사함 — 담당자에게 보내 주세요`);
      else showToast('복사하지 못함 — 직접 선택해 복사하세요', { error: true });
    },
  });
  const clearButton = h('button', {
    type: 'button',
    class: 'btn btn-ghost btn-sm',
    text: '초안 비우기',
    onclick: () => {
      drafts.length = 0;
      persist();
      update();
    },
  });
  const teamTitleId = uid('team-title');
  const teamPanel = h(
    'aside',
    { class: 'team-panel', id: teamPanelId, role: 'tabpanel', 'aria-labelledby': teamTitleId },
    h('div', { class: 'team-panel-head' }, h('h3', { id: teamTitleId, text: '우리 팀' }), teamCount),
    h('h4', { class: 'team-sub', text: '확정 명단' }),
    rosterList,
    h('h4', { class: 'team-sub', text: '내 초안 (이 브라우저에만 저장)' }),
    draftList,
    h('div', { class: 'actions' }, copyButton, clearButton),
    h('p', {
      class: 'team-help',
      text: '이름을 적고 [명단에 올릴 줄 복사] → 담당자에게 보내면 guide-data.json의 teamRoster에 추가돼 모두에게 보임.',
    }),
    h('h4', { class: 'team-sub', text: '역할 커버리지 (확정 + 초안)' }),
    coverageList,
    warnings,
  );

  function persist() {
    saveJSON(STORAGE_KEY, drafts);
  }

  function renderRoster() {
    clear(rosterList);
    if (roster.length === 0) {
      rosterList.appendChild(
        h('li', { class: 'team-empty' }, h('p', { text: '아직 확정 명단이 없음. 아래 내 초안에서 이름과 직업을 정해 보내 주세요.' })),
      );
      return;
    }
    roster.forEach((member) => {
      const job = jobById.get(member.job);
      rosterList.appendChild(
        h(
          'li',
          { class: 'team-member is-roster', 'data-job': member.job },
          h('span', { class: 'member-name', text: member.name }),
          h('span', { class: 'member-job', text: job?.name ?? `알 수 없는 직업(${member.job})` }),
          job ? h('span', { class: 'role-chip', text: roleShort(job.role) }) : null,
          member.note ? h('span', { class: 'member-note', text: member.note }) : null,
        ),
      );
    });
  }

  function renderDrafts() {
    clear(draftList);
    if (drafts.length === 0) {
      draftList.appendChild(
        h(
          'li',
          { class: 'team-empty' },
          h('p', { text: '직업 카드의 [+ 우리 팀에 담기]를 누르면 여기에 추가됨. 인원 제한 없음.' }),
          h('button', {
            type: 'button',
            class: 'btn btn-ghost btn-sm team-go-guide',
            text: '직업 가이드 보기',
            onclick: () => setView('guide', { focus: true }),
          }),
        ),
      );
      return;
    }
    drafts.forEach((member, index) => {
      const job = jobById.get(member.job);
      const inputId = uid('member-name');
      const input = h('input', {
        id: inputId,
        class: 'input input-sm member-input',
        type: 'text',
        maxlength: String(NAME_MAX),
        placeholder: '이름',
        autocomplete: 'off',
        value: member.name,
      });
      // 입력할 때마다 저장(화면 전체를 다시 그리지 않아 포커스 유지)
      input.addEventListener('input', () => {
        member.name = cleanName(input.value);
        persist();
      });
      draftList.appendChild(
        h(
          'li',
          { class: 'team-member is-draft', 'data-job': member.job },
          h('label', { class: 'sr-only', for: inputId, text: `${index + 1}번 ${job?.name} 이름` }),
          input,
          h('span', { class: 'member-job', text: job?.name }),
          h('span', { class: 'role-chip', text: roleShort(job?.role) }),
          h('button', {
            type: 'button',
            class: 'btn-remove',
            'aria-label': `${index + 1}번 ${job?.name} 빼기`,
            text: '빼기',
            onclick: () => {
              drafts.splice(index, 1);
              persist();
              update();
            },
          }),
        ),
      );
    });
  }

  function renderCoverage() {
    clear(coverageList);
    const ids = teamJobs();
    for (const role of roles) {
      const count = ids.filter((id) => jobById.get(id)?.role === role).length;
      const filled = count > 0;
      coverageList.appendChild(
        h(
          'li',
          { class: `coverage-item ${filled ? 'is-filled' : 'is-missing'}`, 'data-role': role },
          h('span', { class: 'coverage-role', text: role }),
          h('span', { class: 'coverage-state', text: filled ? `${count}명` : '없음' }),
        ),
      );
    }
  }

  function renderWarnings() {
    clear(warnings);
    const ids = teamJobs();
    if (ids.length === 0) {
      warnings.appendChild(h('p', { class: 'warnings-hint', text: '직업을 담으면 팀에 빠진 역할을 알려 줌' }));
      return;
    }
    const burglar = jobById.get(BURGLAR_ID);
    if (burglar && !ids.includes(BURGLAR_ID)) {
      warnings.appendChild(
        h(
          'p',
          { class: 'warning', 'data-warning': 'burglar' },
          h('span', { class: 'badge badge-danger', text: '경고' }),
          h('strong', { text: '차량 배선을 딸 사람이 없음' }),
          h('span', { class: 'warning-detail', text: `${burglar.name}: ${burglar.teamTip}` }),
        ),
      );
    }
    if (roles.includes(COMBAT_ROLE) && !ids.some((id) => jobById.get(id)?.role === COMBAT_ROLE)) {
      const names = jobs.filter((job) => job.role === COMBAT_ROLE).map((job) => job.name).join(', ');
      warnings.appendChild(
        h(
          'p',
          { class: 'warning', 'data-warning': 'combat' },
          h('span', { class: 'badge badge-danger', text: '경고' }),
          h('strong', { text: `${COMBAT_ROLE} 담당이 없음` }),
          h('span', { class: 'warning-detail', text: `좀비를 상대할 사람이 필요함 (${names} 중에서 고르세요)` }),
        ),
      );
    }
    if (warnings.childElementCount === 0) {
      warnings.appendChild(h('p', { class: 'warnings-ok', text: '빠진 핵심 역할이 없음' }));
    }
  }

  function update() {
    const total = roster.length + drafts.length;
    teamCount.textContent = `확정 ${roster.length} · 초안 ${drafts.length}`;
    tabTeam.textContent = `우리 팀 (${total})`;
    const ids = teamJobs();
    countBadges.forEach((badge, id) => {
      const n = ids.filter((member) => member === id).length;
      badge.hidden = n === 0;
      badge.textContent = n > 0 ? `팀에 ${n}명` : '';
    });
    renderRoster();
    renderDrafts();
    renderCoverage();
    renderWarnings();
  }

  layout.append(segment, teamPanel, guidePanel);

  const good = list(data.beginnerTraits?.good);
  const bad = list(data.beginnerTraits?.freePointBad);

  body.append(
    h('p', {
      class: 'lead',
      text: '나에게 맞는 직업을 고르고 [+ 우리 팀에 담기]로 담은 뒤 이름을 적으세요. 인원 제한은 없고, 빠진 역할이 있으면 알려 줍니다.',
    }),
    layout,
    h(
      'div',
      { class: 'sub-head' },
      h('h3', { class: 'sub-title', text: '꿀 특성' }),
      moreInfoLink(moreInfoUrlOf(data, 'beginnerTraits'), '특성'),
    ),
    h(
      'div',
      { class: 'traits' },
      renderTraitGroup('good', '포인트를 쓰고 사는 특성', '포인트가 줄어드는 대신 초반이 편해짐', good),
      renderTraitGroup('freePointBad', '포인트를 얻는 단점', '단점이 있지만 멀티에서는 부담이 작아 포인트를 얻음', bad),
    ),
  );

  applyFilter();
  update();
}
