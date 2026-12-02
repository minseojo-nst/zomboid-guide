// 생존 타임라인(survivalTimeline): 시간 순서 세로 타임라인.
import { h, clear, list } from '../lib/dom.js';

export function renderTimeline(body, data) {
  const events = list(data.survivalTimeline);
  clear(body);
  body.appendChild(
    h(
      'ol',
      { class: 'timeline' },
      events.map((event) =>
        h(
          'li',
          { class: 'timeline-item' },
          h('p', { class: 'timeline-period', text: event.period }),
          h('h3', { class: 'timeline-title', text: event.title }),
          h('p', { class: 'timeline-desc', text: event.desc }),
        ),
      ),
    ),
  );
}
