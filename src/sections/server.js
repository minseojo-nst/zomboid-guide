// 서버 접속 정보(serverInfo). 비밀번호는 표시·복사 기능 없이 안내 문구만 보여 준다.
// PC(960px~): 왼쪽 접속 정보 / 오른쪽 규칙·모드 2단. 모바일: IP:포트 복사를 맨 위에 크게, 규칙·모드는 접어 둔다.
import { h, clear, list, foldOnMobile } from '../lib/dom.js';
import { copyText } from '../lib/clipboard.js';
import { showToast } from '../lib/toast.js';
import { isValidHost, isValidPort } from '../lib/validate.js';

function copyButton(label, text, doneMessage, enabled, extraClass = '') {
  const button = h('button', {
    type: 'button',
    class: `btn btn-primary ${extraClass}`.trim(),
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

function fold(title, count, content) {
  const details = h(
    'details',
    { class: 'fold' },
    h('summary', {}, h('span', { class: 'fold-title', text: title }), h('span', { class: 'fold-count', text: `${count}개` })),
    content,
  );
  foldOnMobile(details);
  return details;
}

export function renderServer(body, data) {
  const info = data.serverInfo ?? {};
  clear(body);

  const ip = String(info.ip ?? '').trim();
  const port = String(info.port ?? '').trim();
  const ipOk = isValidHost(ip);
  const portOk = isValidPort(port);
  const bothOk = ipOk && portOk;

  // 맨 위 큰 접속 주소 카드: 게임 접속 창에 붙여 넣을 값
  const addressCard = h(
    'div',
    { class: `address-card${bothOk ? '' : ' is-pending'}` },
    h('p', { class: 'address-label', text: '접속 주소 (IP:포트)' }),
    bothOk
      ? h('p', { class: 'address-value mono', 'data-field': 'address', text: `${ip}:${port}` })
      : h('p', { class: 'address-value is-pending', 'data-field': 'address', text: 'IP가 입력되면 여기에 표시됨' }),
    copyButton('IP:포트 복사', `${ip}:${port}`, 'IP:포트를 복사함', bothOk, 'btn-lg'),
  );

  const facts = h(
    'dl',
    { class: 'facts' },
    fact(
      'IP',
      h('span', { class: ipOk ? 'fact-value mono' : 'fact-value is-pending', 'data-field': 'ip', text: info.ip }),
      ipOk ? null : h('span', { class: 'badge badge-pending', text: '아직 입력 전' }),
      copyButton('IP 복사', ip, 'IP를 복사함', ipOk, 'btn-sm'),
    ),
    fact(
      '포트',
      h('span', { class: 'fact-value mono', 'data-field': 'port', text: info.port }),
      copyButton('포트 복사', port, '포트를 복사함', portOk, 'btn-sm'),
    ),
    fact('비밀번호', h('span', { class: 'fact-value', text: info.passwordNote })),
    fact('시작 마을', h('span', { class: 'fact-value', text: info.spawnTown })),
    fact('수면 설정', h('span', { class: 'fact-value', text: info.sleepSetting })),
  );

  const rules = list(info.rules);
  const mods = list(info.recommendedMods);

  body.append(
    h(
      'div',
      { class: 'server-grid' },
      h('div', { class: 'server-conn' }, h('h3', { class: 'server-name', text: info.serverName }), addressCard, facts),
      h(
        'div',
        { class: 'server-side' },
        fold(
          '서버 규칙',
          rules.length,
          h('ul', { class: 'rules' }, rules.map((rule) => h('li', { class: 'rule-item', text: rule }))),
        ),
        fold(
          '추천 모드',
          mods.length,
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
        ),
      ),
    ),
  );
}
