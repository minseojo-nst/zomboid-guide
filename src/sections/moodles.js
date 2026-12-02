// 무들 응급사전(moodles): 검색 + 카테고리 필터. 이미지가 없으면 emoji를 그대로 보여 준다.
// PC(960px~): 카드 그리드, 원인·대처 모두 표시. 모바일: 아이콘·이름·위험도·대처 1줄만 보이고, 탭하면 원인까지 펼침.
import { h, clear, list, uid, isMobile } from '../lib/dom.js';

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
  const causeId = uid('moodle-cause');

  // 모바일 전용 펼침 버튼(768px 이상에서는 CSS로 숨김 → 탭 순서에서도 빠짐)
  const toggle = h('button', {
    type: 'button',
    class: 'moodle-more',
    'aria-expanded': 'false',
    'aria-controls': causeId,
    text: '원인 보기',
  });

  const card = h(
    'li',
    { class: 'moodle', 'data-level': level, 'data-category': item.category, 'data-id': item.id },
    h(
      'div',
      { class: 'moodle-head' },
      moodleIcon(item),
      h(
        'div',
        { class: 'moodle-title' },
        h('h3', { class: 'moodle-name', text: item.name }),
        h(
          'p',
          { class: 'moodle-badges' },
          h('span', {
            class: `badge badge-level level-${level}`,
            text: LEVEL_LABEL[item.dangerLevel] ?? String(item.dangerLevel ?? ''),
          }),
          h('span', { class: 'badge badge-category', text: item.category }),
        ),
      ),
      toggle,
    ),
    // 대처가 먼저: 게임 중에는 "지금 뭘 해야 하는지"가 우선
    h(
      'div',
      { class: 'moodle-fix' },
      h('span', { class: 'moodle-label', text: '대처' }),
      h('p', { class: 'moodle-fix-text', text: item.fix }),
    ),
    h(
      'div',
      { class: 'moodle-cause', id: causeId },
      h('span', { class: 'moodle-label', text: '원인' }),
      h('p', { class: 'moodle-cause-text', text: item.cause }),
    ),
  );

  function setOpen(open) {
    card.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '접기' : '원인 보기';
  }
  toggle.addEventListener('click', (event) => {
    event.stopPropagation();
    setOpen(!card.classList.contains('is-open'));
  });
  // 모바일에서는 카드 머리 어디를 눌러도 펼쳐지게(손가락 표적 확대)
  card.querySelector('.moodle-head').addEventListener('click', () => {
    if (isMobile()) setOpen(!card.classList.contains('is-open'));
  });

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
    h('p', { class: 'lead', text: '화면에 뜬 상태 아이콘을 찾아 대처법부터 따라 하세요. 왼쪽 띠 색이 위험도입니다.' }),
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
