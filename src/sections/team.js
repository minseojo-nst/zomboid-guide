// 캐릭터 만들기: 6인 직업 조합 시뮬레이터(occupations) + 꿀 특성(beginnerTraits).
import { h, clear, list, uid } from '../lib/dom.js';
import { formatSigned } from '../lib/format.js';
import { loadJSON, saveJSON } from '../lib/storage.js';

const STORAGE_KEY = 'pz-guide:team:v1';
const SLOT_COUNT = 6;
const BURGLAR_ID = 'burglar'; // 차량 배선 따기 특수 능력을 가진 직업
const COMBAT_ROLE = '전투/파밍';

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

/** 저장된 조합을 복원한다. 배열이 아니거나 알 수 없는 id는 빈 슬롯으로 버린다. */
function restoreSlots(jobById) {
  const saved = loadJSON(STORAGE_KEY, []);
  const source = Array.isArray(saved) ? saved : [];
  return Array.from({ length: SLOT_COUNT }, (_, i) =>
    typeof source[i] === 'string' && jobById.has(source[i]) ? source[i] : '',
  );
}

function detailRow(term, value) {
  return h('div', { class: 'detail-row' }, h('dt', { text: term }), h('dd', { text: value }));
}

function jobDetails(job) {
  return h(
    'dl',
    { class: 'details' },
    detailRow('기술 보너스', job.bonuses),
    detailRow('특수 능력', job.special),
    detailRow('팀 활용', job.teamTip),
  );
}

function fillDetail(panel, job) {
  clear(panel);
  if (!job) {
    panel.appendChild(h('p', { class: 'slot-empty', text: '직업을 고르면 여기에 설명이 나옴' }));
    return;
  }
  panel.append(
    h('p', { class: 'slot-head' }, h('span', { class: 'role-chip', text: job.role }), pointsChip(job.points)),
    jobDetails(job),
  );
}

function renderJobCatalog(jobs, roles) {
  const groups = roles.map((role) =>
    h(
      'div',
      { class: 'catalog-group' },
      h('h4', { text: role }),
      h(
        'ul',
        {},
        jobs
          .filter((job) => job.role === role)
          .map((job) =>
            h(
              'li',
              { class: 'catalog-job', 'data-id': job.id },
              h('p', { class: 'catalog-name' }, h('strong', { text: job.name }), pointsChip(job.points)),
              jobDetails(job),
            ),
          ),
      ),
    ),
  );
  return h(
    'details',
    { class: 'catalog' },
    h('summary', { text: `직업 전체 목록 보기 (${jobs.length}개)` }),
    h('div', { class: 'catalog-body' }, groups),
  );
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
  const slots = restoreSlots(jobById);
  clear(body);

  // 경고 기준(도둑 id, 전투/파밍 역할)이 데이터에서 사라지면 해당 경고는 조용히 빠지므로 개발자가 알 수 있게 남긴다
  if (!jobById.has(BURGLAR_ID) || !roles.includes(COMBAT_ROLE)) {
    console.warn(
      `경고 기준 직업/역할을 데이터에서 찾지 못함 (id "${BURGLAR_ID}": ${jobById.has(BURGLAR_ID)}, 역할 "${COMBAT_ROLE}": ${roles.includes(COMBAT_ROLE)})`,
    );
  }

  const detailPanels = [];
  const selects = [];

  const slotCards = slots.map((_, index) => {
    const selectId = uid('slot');
    const select = h(
      'select',
      { id: selectId, class: 'select' },
      h('option', { value: '', text: '비어 있음' }),
      jobs.map((job) => h('option', { value: job.id, text: job.name })),
    );
    select.value = slots[index];
    select.addEventListener('change', () => {
      slots[index] = select.value;
      saveJSON(STORAGE_KEY, slots);
      update();
    });
    const panel = h('div', { class: 'slot-detail' });
    selects.push(select);
    detailPanels.push(panel);
    return h(
      'li',
      { class: 'slot' },
      h('label', { for: selectId, class: 'slot-label', text: `${index + 1}번 팀원` }),
      select,
      panel,
    );
  });

  const coverageList = h('ul', { class: 'coverage' });
  const warnings = h('div', { class: 'warnings', role: 'status', 'aria-live': 'polite' });
  const resetButton = h('button', {
    type: 'button',
    class: 'btn btn-ghost',
    text: '조합 초기화',
    onclick: () => {
      slots.fill('');
      selects.forEach((select) => {
        select.value = '';
      });
      saveJSON(STORAGE_KEY, slots);
      update();
    },
  });

  function renderCoverage() {
    clear(coverageList);
    for (const role of roles) {
      const count = slots.filter((id) => jobById.get(id)?.role === role).length;
      const filled = count > 0;
      coverageList.appendChild(
        h(
          'li',
          { class: `coverage-item ${filled ? 'is-filled' : 'is-missing'}`, 'data-role': role },
          h('span', { class: 'coverage-role', text: role }),
          h('span', { class: 'coverage-state', text: filled ? `충족 (${count}명)` : '미충족' }),
        ),
      );
    }
  }

  function renderWarnings() {
    clear(warnings);
    const picked = slots.filter(Boolean);
    if (picked.length === 0) {
      warnings.appendChild(h('p', { class: 'warnings-hint', text: '직업을 고르면 팀에 빠진 역할을 알려 줌' }));
      return;
    }
    const burglar = jobById.get(BURGLAR_ID);
    if (burglar && !picked.includes(BURGLAR_ID)) {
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
    if (roles.includes(COMBAT_ROLE) && !picked.some((id) => jobById.get(id)?.role === COMBAT_ROLE)) {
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
  }

  function update() {
    detailPanels.forEach((panel, index) => fillDetail(panel, jobById.get(slots[index])));
    renderCoverage();
    renderWarnings();
  }

  const good = list(data.beginnerTraits?.good);
  const bad = list(data.beginnerTraits?.freePointBad);

  body.append(
    h('p', {
      class: 'lead',
      text: '6인 팀의 직업을 골라 빠진 역할이 없는지 확인하세요. 같은 직업을 여러 명 골라도 됩니다. 고른 조합은 이 브라우저에 저장됩니다.',
    }),
    h('ol', { class: 'slots' }, slotCards),
    h(
      'div',
      { class: 'team-report' },
      h('h3', { class: 'sub-title', text: '역할 커버리지' }),
      coverageList,
      warnings,
      h('div', { class: 'actions' }, resetButton),
    ),
    renderJobCatalog(jobs, roles),
    h('h3', { class: 'sub-title', text: '꿀 특성' }),
    h(
      'div',
      { class: 'traits' },
      renderTraitGroup('good', '포인트를 쓰고 사는 특성', '포인트가 줄어드는 대신 초반이 편해짐', good),
      renderTraitGroup('freePointBad', '공짜 포인트가 되는 단점', '단점이 있지만 멀티에서는 부담이 작아 포인트를 얻음', bad),
    ),
  );

  update();
}
