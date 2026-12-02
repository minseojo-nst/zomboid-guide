// 무들 응급사전(moodles): 검색 + 카테고리 필터. 이미지가 없으면 emoji를 그대로 보여 준다.
import { h, clear, list, uid } from '../lib/dom.js';

const LEVEL_LABEL = { low: '낮음', medium: '주의', high: '위험', critical: '치명' };
const ALL = '전체';

/**
 * 아이콘 칸. 기본은 emoji, 이미지는 불러오기에 성공했을 때만 emoji 위로 보인다.
 * img는 opacity 0으로 자리만 차지하고 있다가(그래야 loading="lazy"가 동작함)
 * load 성공 시 has-image 클래스로 교체하고, error 시 img를 제거한다.
 */
function moodleIcon(item) {
  const icon = h(
    'span',
    { class: 'moodle-icon' },
    h('span', { class: 'moodle-emoji', 'aria-hidden': 'true', text: item.emoji }),
  );
  if (item.image) {
    const img = document.createElement('img');
    img.alt = ''; // 장식 이미지: 바로 옆 제목(h3)과 중복해서 읽지 않게 함
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('load', () => {
      if (img.naturalWidth > 0) icon.classList.add('has-image');
      else img.remove();
    });
    img.addEventListener('error', () => img.remove());
    img.src = item.image; // 리스너를 먼저 붙인 뒤 src를 지정한다
    icon.appendChild(img);
  }
  return icon;
}

function moodleCard(item) {
  const level = Object.hasOwn(LEVEL_LABEL, item.dangerLevel) ? item.dangerLevel : 'unknown';
  const card = h(
    'li',
    { class: 'moodle', 'data-level': level, 'data-category': item.category, 'data-id': item.id },
    moodleIcon(item),
    h(
      'div',
      { class: 'moodle-main' },
      h(
        'div',
        { class: 'moodle-head' },
        h('h3', { class: 'moodle-name', text: item.name }),
        h('span', {
          class: `badge badge-level level-${level}`,
          text: LEVEL_LABEL[item.dangerLevel] ?? String(item.dangerLevel ?? ''),
        }),
        h('span', { class: 'badge badge-category', text: item.category }),
      ),
      h(
        'dl',
        { class: 'moodle-body' },
        h('div', {}, h('dt', { text: '원인' }), h('dd', { text: item.cause })),
        h('div', {}, h('dt', { text: '대처' }), h('dd', { text: item.fix })),
      ),
    ),
  );
  // 검색용 문자열(이름·원인·대처)
  card._search = `${item.name ?? ''}\n${item.cause ?? ''}\n${item.fix ?? ''}`.toLowerCase();
  return card;
}

export function renderMoodles(body, data) {
  const moodles = list(data.moodles);
  const categories = [...new Set(moodles.map((item) => item.category))];
  clear(body);

  let activeCategory = ALL;
  let query = '';

  const searchId = uid('moodle-search');
  const input = h('input', {
    id: searchId,
    class: 'input',
    type: 'search',
    placeholder: '이름·원인·대처로 검색',
    autocomplete: 'off',
  });

  const chips = [ALL, ...categories].map((category) => {
    const chip = h('button', {
      type: 'button',
      class: 'chip',
      'aria-pressed': category === ALL ? 'true' : 'false',
      'data-category': category,
      text: category,
    });
    chip.addEventListener('click', () => {
      activeCategory = category;
      chips.forEach((other) => other.setAttribute('aria-pressed', other === chip ? 'true' : 'false'));
      apply();
    });
    return chip;
  });

  const cards = moodles.map(moodleCard);
  const listEl = h('ul', { class: 'moodle-list' }, cards);
  const count = h('p', { class: 'result-count', role: 'status', 'aria-live': 'polite' });
  const empty = h(
    'div',
    { class: 'empty', hidden: true },
    h('p', { text: '찾는 무들이 없습니다. 검색어를 줄이거나 카테고리를 바꿔 보세요.' }),
    h('button', {
      type: 'button',
      class: 'btn btn-ghost',
      text: '검색 초기화',
      onclick: () => {
        input.value = '';
        query = '';
        chips[0].click();
        input.focus();
      },
    }),
  );

  function apply() {
    let shown = 0;
    for (const card of cards) {
      const matchCategory = activeCategory === ALL || card.dataset.category === activeCategory;
      const matchQuery = query === '' || card._search.includes(query);
      const visible = matchCategory && matchQuery;
      card.hidden = !visible;
      if (visible) shown += 1;
    }
    count.textContent = `${cards.length}개 중 ${shown}개 표시`;
    empty.hidden = shown !== 0;
  }

  input.addEventListener('input', () => {
    query = input.value.trim().toLowerCase();
    apply();
  });

  body.append(
    h('p', { class: 'lead', text: '화면에 뜬 상태 아이콘이 무슨 뜻인지 찾아보세요. 왼쪽 띠 색이 위험도입니다.' }),
    h(
      'div',
      { class: 'moodle-tools' },
      h('div', { class: 'field' }, h('label', { for: searchId, text: '무들 검색' }), input),
      h('div', { class: 'chips', role: 'group', 'aria-label': '카테고리 필터' }, chips),
      count,
    ),
    listEl,
    empty,
  );
  apply();
}
