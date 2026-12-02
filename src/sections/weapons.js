// 무기 종류(weaponGuide): 초보 추천 → 근접 무기 분류별 카드 → 총기 → 팁. 수치는 게임 스크립트 원문 값.
import { h, clear, list } from '../lib/dom.js';

const fmt = (n) => (Number.isFinite(Number(n)) ? String(Number(n)) : '—');
const range = (pair) => (Array.isArray(pair) && pair.length === 2 ? `${fmt(pair[0])}~${fmt(pair[1])}` : '—');

function stat(label, value) {
  return h('div', { class: 'stat' }, h('dt', { text: label }), h('dd', { text: value }));
}

export function renderWeapons(body, data) {
  const guide = data.weaponGuide ?? {};
  clear(body);

  const top = list(guide.top);
  const categories = list(guide.categories);
  const firearms = list(guide.firearms);
  const tips = list(guide.tips).filter((t) => typeof t === 'string' && t !== '');

  body.append(
    guide.intro ? h('p', { class: 'lead', text: guide.intro }) : null,
    top.length > 0
      ? h(
          'div',
          { class: 'pick-box' },
          h('h3', { class: 'pick-title', text: '초보자 추천 무기' }),
          h(
            'ol',
            { class: 'pick-list' },
            top.map((t) => h('li', {}, h('strong', { text: t.name }), h('span', { class: 'pick-reason', text: t.reason }))),
          ),
        )
      : null,
    h(
      'div',
      { class: 'weapon-groups' },
      categories.map((category) =>
        h(
          'section',
          { class: 'weapon-group', 'data-category': category.id, 'aria-label': category.name },
          h('h3', { class: 'weapon-group-title', text: category.name }),
          category.summary ? h('p', { class: 'weapon-group-summary', text: category.summary }) : null,
          h(
            'ul',
            { class: 'weapon-list' },
            list(category.weapons).map((weapon) =>
              h(
                'li',
                { class: 'weapon' },
                h(
                  'p',
                  { class: 'weapon-head' },
                  h('strong', { class: 'weapon-name', text: weapon.name }),
                  weapon.nameEn ? h('span', { class: 'weapon-en', text: weapon.nameEn }) : null,
                  h('span', { class: `badge badge-hands${weapon.hands === '양손' ? ' is-two' : ''}`, text: weapon.hands }),
                ),
                h(
                  'dl',
                  { class: 'weapon-stats' },
                  stat('대미지', range(weapon.damage)),
                  stat('내구', fmt(weapon.condition)),
                  stat('무게', fmt(weapon.weight)),
                ),
                weapon.note ? h('p', { class: 'weapon-note', text: weapon.note }) : null,
              ),
            ),
          ),
        ),
      ),
    ),
    firearms.length > 0
      ? h(
          'div',
          { class: 'firearms' },
          h('h3', { class: 'sub-title', text: '총기' }),
          h('p', { class: 'weapon-group-summary', text: '소리가 커서 좀비를 부름. 초반엔 근접 무기 위주로 쓰고 총은 아껴 두기.' }),
          h(
            'div',
            { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': '총기 표 (가로로 밀어서 보기)' },
            h(
              'table',
              { class: 'data-table' },
              h(
                'thead',
                {},
                h('tr', {}, ['이름', '종류', '대미지', '사거리', '소음 반경', '탄약', '무게'].map((th) => h('th', { scope: 'col', text: th }))),
              ),
              h(
                'tbody',
                {},
                firearms.map((gun) =>
                  h(
                    'tr',
                    { class: 'firearm' },
                    h('th', { scope: 'row', text: gun.name }),
                    h('td', { text: gun.type }),
                    h('td', { class: 'num', text: range(gun.damage) }),
                    h('td', { class: 'num', text: fmt(gun.range) }),
                    h('td', { class: 'num', text: fmt(gun.sound) }),
                    h('td', { text: gun.ammo }),
                    h('td', { class: 'num', text: fmt(gun.weight) }),
                  ),
                ),
              ),
            ),
          ),
        )
      : null,
    tips.length > 0
      ? h('div', { class: 'tip-box' }, h('h3', { class: 'vehicle-box-title', text: '알아 두면 좋은 점' }), h('ul', {}, tips.map((t) => h('li', { text: t }))))
      : null,
    guide.build || guide.source
      ? h(
          'p',
          { class: 'data-source' },
          `수치 기준: ${guide.build ?? ''} 게임 스크립트 `,
          guide.source ? h('a', { href: guide.source, target: '_blank', rel: 'noopener noreferrer', text: '원문 보기' }) : null,
        )
      : null,
  );
}
