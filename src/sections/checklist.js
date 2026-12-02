// 1일차 체크리스트(day1Checklist). 체크 상태는 localStorage에 id 배열로 저장한다.
import { h, clear, list, uid } from '../lib/dom.js';
import { loadJSON, saveJSON } from '../lib/storage.js';

const STORAGE_KEY = 'pz-guide:day1:v1';

export function renderChecklist(body, data) {
  const items = list(data.day1Checklist);
  const validIds = new Set(items.map((item) => item.id));
  // JSON에서 사라진 id나 문자열이 아닌 값은 버린다
  const saved = loadJSON(STORAGE_KEY, []);
  const checked = new Set(
    (Array.isArray(saved) ? saved : []).filter((id) => typeof id === 'string' && validIds.has(id)),
  );
  clear(body);

  const count = h('span', { class: 'progress-count', 'aria-hidden': 'true' });
  const fill = h('div', { class: 'progress-fill' });
  const bar = h(
    'div',
    {
      class: 'progress-bar',
      role: 'progressbar',
      'aria-label': '1일차 준비 진행도',
      'aria-valuemin': 0,
      'aria-valuemax': items.length,
    },
    fill,
  );
  const summary = h('span', { class: 'sr-only', 'aria-live': 'polite' });

  const inputs = [];

  function persist() {
    saveJSON(
      STORAGE_KEY,
      items.filter((item) => checked.has(item.id)).map((item) => item.id),
    );
  }

  function updateProgress() {
    const done = checked.size;
    const total = items.length;
    count.textContent = `${done} / ${total}`;
    summary.textContent = `${total}개 중 ${done}개 완료`;
    bar.setAttribute('aria-valuenow', String(done));
    bar.setAttribute('aria-valuetext', `${total}개 중 ${done}개 완료`);
    fill.style.width = total === 0 ? '0%' : `${(done / total) * 100}%`;
  }

  const rows = items.map((item) => {
    const id = uid('chk');
    const input = h('input', { id, type: 'checkbox', class: 'check-input', 'data-id': item.id });
    input.checked = checked.has(item.id);
    input.addEventListener('change', () => {
      if (input.checked) checked.add(item.id);
      else checked.delete(item.id);
      input.closest('.check-row')?.classList.toggle('is-done', input.checked);
      persist();
      updateProgress();
    });
    inputs.push(input);
    return h(
      'li',
      { class: 'check-item' },
      h(
        'label',
        { class: `check-row${input.checked ? ' is-done' : ''}`, for: id },
        input,
        h('span', { class: 'check-step', text: item.step }),
        h(
          'span',
          { class: 'check-text' },
          h('strong', { class: 'check-title', text: item.title }),
          h('span', { class: 'check-detail', text: item.detail }),
        ),
      ),
    );
  });

  const resetButton = h('button', {
    type: 'button',
    class: 'btn btn-ghost',
    text: '체크 초기화',
    onclick: () => {
      checked.clear();
      inputs.forEach((input) => {
        input.checked = false;
        input.closest('.check-row')?.classList.remove('is-done');
      });
      persist();
      updateProgress();
    },
  });

  body.append(
    h('p', { class: 'lead', text: '게임에 들어가자마자 위에서부터 하나씩 끝내세요. 체크한 내용은 이 브라우저에 저장됩니다.' }),
    h('div', { class: 'progress' }, count, bar, resetButton, summary),
    h('ol', { class: 'checklist' }, rows),
  );
  updateProgress();
}
