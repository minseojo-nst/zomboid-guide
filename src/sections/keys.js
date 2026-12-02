// 단축키(keybindings). danger:true 항목은 맨 위 풀폭 경고 블록, 나머지는 category별 묶음.
// PC(960px~): 카테고리 묶음 2단 그리드. 모바일: 좌측 고정폭 키캡 + 우측 동작·설명의 2열 표.
import { h, clear, list, append } from '../lib/dom.js';

/** 대문자 2자 이상(WASD)은 글자별 키캡으로 나누고, 그 외("Space", "우클릭 (유지)")는 넓은 키캡 하나 */
function keycaps(key, large = false) {
  const text = String(key ?? '');
  const size = large ? ' keycap-display' : '';
  if (/^[A-Z]{2,}$/.test(text)) {
    return h(
      'span',
      { class: 'keycaps keycaps-split' },
      [...text].map((letter) => h('kbd', { class: `keycap${size}`, text: letter })),
    );
  }
  const wide = [...text].length > 1 ? ' keycap-wide' : '';
  return h('span', { class: 'keycaps' }, h('kbd', { class: `keycap${wide}${size}`, text }));
}

function dangerBlock(item) {
  return h(
    'article',
    { class: 'key-entry danger-block' },
    h('div', { class: 'danger-caps' }, keycaps(item.key, true)),
    h(
      'div',
      { class: 'danger-text' },
      h(
        'p',
        { class: 'danger-head' },
        h('span', { class: 'badge badge-danger', text: item.category }),
        h('strong', { class: 'danger-action', text: item.action }),
      ),
      h('p', { class: 'key-note', text: item.note }),
    ),
  );
}

function keyRow(item) {
  return h(
    'li',
    { class: 'key-entry key-row' },
    h('div', { class: 'key-caps' }, keycaps(item.key)),
    h(
      'div',
      { class: 'key-text' },
      h('strong', { class: 'key-action', text: item.action }),
      h('span', { class: 'key-note', text: item.note }),
    ),
  );
}

export function renderKeys(body, data) {
  const keys = list(data.keybindings);
  clear(body);

  const dangers = keys.filter((item) => item.danger === true);
  const normals = keys.filter((item) => item.danger !== true);
  // category는 처음 나온 순서를 유지한다
  const categories = [...new Set(normals.map((item) => item.category))];

  append(body, [
    dangers.length > 0 ? h('div', { class: 'danger-zone' }, dangers.map(dangerBlock)) : null,
    h(
      'div',
      { class: 'key-groups' },
      categories.map((category) =>
        h(
          'div',
          { class: 'key-group', 'data-category': category },
          h('h3', { class: 'sub-title', text: category }),
          h(
            'ul',
            { class: 'key-list' },
            normals.filter((item) => item.category === category).map(keyRow),
          ),
        ),
      ),
    ),
  ]);
}
