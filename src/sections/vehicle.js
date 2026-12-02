// 차량 타기(vehicleGuide): 번호 단계 + 열쇠 없을 때·주유 순서 + 주의 사항 + 운전 키.
import { h, clear, list } from '../lib/dom.js';

function caps(keys) {
  const values = list(keys).filter((key) => typeof key === 'string' && key !== '');
  if (values.length === 0) return null;
  return h('span', { class: 'keycaps' }, values.map((key) => h('kbd', { class: `keycap${[...key].length > 1 ? ' keycap-wide' : ''}`, text: key })));
}

function numberedBox(className, title, items) {
  const values = list(items).filter((item) => typeof item === 'string' && item !== '');
  if (values.length === 0) return null;
  return h(
    'div',
    { class: `vehicle-box ${className}` },
    h('h3', { class: 'vehicle-box-title', text: title }),
    h('ol', { class: 'vehicle-sublist' }, values.map((item) => h('li', { text: item }))),
  );
}

export function renderVehicle(body, data) {
  const guide = data.vehicleGuide ?? {};
  clear(body);

  const steps = list(guide.steps);
  const controls = list(guide.controls);
  const warnings = list(guide.warnings).filter((w) => typeof w === 'string' && w !== '');

  body.append(
    guide.intro ? h('p', { class: 'lead', text: guide.intro }) : null,
    h(
      'ol',
      { class: 'vehicle-steps' },
      steps.map((step, index) =>
        h(
          'li',
          { class: 'vehicle-step' },
          h('span', { class: 'vehicle-no', text: step.step ?? String(index + 1) }),
          h(
            'div',
            { class: 'vehicle-step-text' },
            h('p', { class: 'vehicle-step-head' }, h('strong', { class: 'vehicle-step-title', text: step.title }), caps(step.keys)),
            h('p', { class: 'vehicle-step-detail', text: step.detail }),
          ),
        ),
      ),
    ),
    h(
      'div',
      { class: 'vehicle-boxes' },
      numberedBox('is-nokey', '열쇠가 없을 때', guide.noKey),
      numberedBox('is-fuel', '기름 넣기', guide.fuel),
    ),
    warnings.length > 0
      ? h(
          'div',
          { class: 'vehicle-warnings' },
          h('h3', { class: 'vehicle-box-title', text: '운전 중 주의' }),
          h('ul', {}, warnings.map((w) => h('li', { text: w }))),
        )
      : null,
    controls.length > 0
      ? h(
          'div',
          { class: 'vehicle-controls' },
          h('h3', { class: 'sub-title', text: '운전 키' }),
          h(
            'ul',
            { class: 'control-list' },
            controls.map((c) => h('li', { class: 'control-item' }, caps([c.key]), h('span', { class: 'control-action', text: c.action }))),
          ),
        )
      : null,
    renderVehicleTypes(data.vehicleTypes),
  );
}

/** 차종 비교: 추천·비추천 + 좌석·트렁크·최고 속도 표. 수치는 게임 스크립트 원문 값. */
function renderVehicleTypes(types) {
  const cars = list(types?.vehicles);
  if (cars.length === 0) return null;
  const pick = list(types.pick);
  const avoid = list(types.avoid);
  const tips = list(types.tips).filter((t) => typeof t === 'string' && t !== '');
  const reasonList = (className, title, items) =>
    items.length > 0
      ? h(
          'div',
          { class: `pick-box ${className}` },
          h('h4', { class: 'pick-title', text: title }),
          h('ul', { class: 'pick-list' }, items.map((t) => h('li', {}, h('strong', { text: t.name }), h('span', { class: 'pick-reason', text: t.reason })))),
        )
      : null;

  return h(
    'div',
    { class: 'vehicle-types' },
    h('h3', { class: 'sub-title', text: '차종 고르기' }),
    types.intro ? h('p', { class: 'weapon-group-summary', text: types.intro }) : null,
    h('div', { class: 'pick-pair' }, reasonList('is-good', '초보자 추천', pick), reasonList('is-bad', '피하면 좋은 차', avoid)),
    h(
      'div',
      { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': '차종 표 (가로로 밀어서 보기)' },
      h(
        'table',
        { class: 'data-table' },
        h('thead', {}, h('tr', {}, ['차종', '모델', '좌석', '트렁크', '최고 속도', '특징'].map((th) => h('th', { scope: 'col', text: th })))),
        h(
          'tbody',
          {},
          cars.map((car) =>
            h(
              'tr',
              { class: 'car' },
              h('th', { scope: 'row', text: car.kind }),
              h('td', { class: 'car-model', text: car.model }),
              h('td', { class: 'num', text: car.seats ?? '—' }),
              h('td', { class: 'num', text: car.trunk == null ? '—' : `${car.trunk}${car.trunkIsPart ? '*' : ''}` }),
              h('td', { class: 'num', text: car.maxSpeed ?? '—' }),
              h('td', { text: car.note }),
            ),
          ),
        ),
      ),
    ),
    tips.length > 0 ? h('ul', { class: 'car-tips' }, tips.map((t) => h('li', { text: t }))) : null,
    types.source
      ? h(
          'p',
          { class: 'data-source' },
          `수치 기준: ${types.build ?? ''} 게임 스크립트 `,
          h('a', { href: types.source, target: '_blank', rel: 'noopener noreferrer', text: '원문 보기' }),
        )
      : null,
  );
}
