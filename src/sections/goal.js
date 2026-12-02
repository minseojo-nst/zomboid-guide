// 이 게임의 목표(gameGoal): 엔딩이 없는 생존 게임에서 팀이 잡을 단계별 목표.
import { h, clear, list } from '../lib/dom.js';

export function renderGoal(body, data) {
  const goal = data.gameGoal ?? {};
  clear(body);

  body.append(
    goal.quote
      ? h(
          'figure',
          { class: 'goal-quote' },
          h('blockquote', {}, h('p', { text: goal.quote })),
          goal.quoteNote ? h('figcaption', { text: goal.quoteNote }) : null,
        )
      : null,
    h('ul', { class: 'goal-summary' }, list(goal.summary).map((line) => h('li', { text: line }))),
    h(
      'ol',
      { class: 'goal-stages' },
      list(goal.stages).map((stage, index) =>
        h(
          'li',
          { class: 'goal-stage' },
          h('span', { class: 'goal-no', 'aria-hidden': 'true', text: String(index + 1) }),
          h('p', { class: 'goal-period', text: stage.period }),
          h('h3', { class: 'goal-title', text: stage.title }),
          h('ul', { class: 'goal-items' }, list(stage.items).map((item) => h('li', { text: item }))),
        ),
      ),
    ),
    goal.teamTip ? h('p', { class: 'goal-tip', text: goal.teamTip }) : null,
  );
}
