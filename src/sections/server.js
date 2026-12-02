// 서버 접속 정보(serverInfo). 비밀번호는 표시·복사 기능 없이 안내 문구만 보여 준다.
import { h, clear, list } from '../lib/dom.js';
import { copyText } from '../lib/clipboard.js';
import { showToast } from '../lib/toast.js';
import { isValidHost, isValidPort } from '../lib/validate.js';

function copyButton(label, text, doneMessage, enabled) {
  const button = h('button', {
    type: 'button',
    class: 'btn btn-primary',
    text: label,
    disabled: !enabled,
  });
  if (enabled) {
    button.addEventListener('click', async () => {
      const ok = await copyText(text);
      if (ok) showToast(doneMessage);
      else showToast('복사하지 못함 — 직접 선택해 복사하세요', { error: true });
    });
  }
  return button;
}

function fact(term, ...valueNodes) {
  return h('div', { class: 'fact' }, h('dt', { text: term }), h('dd', {}, ...valueNodes));
}

export function renderServer(body, data) {
  const info = data.serverInfo ?? {};
  clear(body);

  const ip = String(info.ip ?? '').trim();
  const port = String(info.port ?? '').trim();
  const ipOk = isValidHost(ip);
  const portOk = isValidPort(port);
  const bothOk = ipOk && portOk;

  const ipCell = [
    h('span', { class: ipOk ? 'fact-value' : 'fact-value is-pending', 'data-field': 'ip', text: info.ip }),
    ipOk ? null : h('span', { class: 'badge badge-pending', text: '아직 입력 전' }),
    copyButton('IP 복사', ip, 'IP를 복사함', ipOk),
  ];
  const portCell = [
    h('span', { class: 'fact-value', 'data-field': 'port', text: info.port }),
    copyButton('포트 복사', port, '포트를 복사함', portOk),
  ];
  const addressCell = [
    bothOk
      ? h('span', { class: 'fact-value', 'data-field': 'address', text: `${ip}:${port}` })
      : h('span', { class: 'fact-value is-pending', 'data-field': 'address', text: 'IP가 입력되면 여기에 표시됨' }),
    copyButton('IP:포트 복사', `${ip}:${port}`, 'IP:포트를 복사함', bothOk),
  ];

  const facts = h(
    'dl',
    { class: 'facts' },
    fact('IP', ...ipCell),
    fact('포트', ...portCell),
    fact('접속 주소', ...addressCell),
    fact('비밀번호', h('span', { class: 'fact-value', text: info.passwordNote })),
    fact('시작 마을', h('span', { class: 'fact-value', text: info.spawnTown })),
    fact('수면 설정', h('span', { class: 'fact-value', text: info.sleepSetting })),
  );

  const rules = list(info.rules);
  const mods = list(info.recommendedMods);

  body.append(
    h('h3', { class: 'server-name', text: info.serverName }),
    facts,
    h('h3', { class: 'sub-title', text: '서버 규칙' }),
    h(
      'ul',
      { class: 'rules' },
      rules.map((rule) => h('li', { class: 'rule-item', text: rule })),
    ),
    h('h3', { class: 'sub-title', text: '추천 모드' }),
    h(
      'ul',
      { class: 'mods' },
      mods.map((mod) =>
        h(
          'li',
          { class: 'mod-item' },
          h('strong', { class: 'mod-name', text: mod?.name }),
          h('span', { class: 'mod-desc', text: mod?.desc }),
        ),
      ),
    ),
  );
}
