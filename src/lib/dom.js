// DOM 생성 도우미.
// JSON에서 온 문자열은 항상 텍스트 노드(textContent)로만 넣는다. innerHTML은 쓰지 않는다.

/**
 * 요소를 만든다.
 * props: class, text, dataset, on이벤트(함수), 그 외는 속성으로 설정(true는 빈 속성, false/null은 생략)
 * children: 문자열(텍스트 노드), 노드, 배열(재귀), null/false(무시)
 */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  append(node, children);
  return node;
}

export function append(parent, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(parent, child);
    else if (child instanceof Node) parent.appendChild(child);
    else parent.appendChild(document.createTextNode(String(child)));
  }
  return parent;
}

/** 자식을 모두 비운다. */
export function clear(node) {
  node.replaceChildren();
  return node;
}

let uidSeq = 0;
/** 라벨 연결 등에 쓰는 문서 내 고유 id */
export function uid(prefix) {
  uidSeq += 1;
  return `${prefix}-${uidSeq}`;
}

/** 모바일 기준 폭(CSS의 ~767px 구간과 같아야 함) */
export const MOBILE_QUERY = '(max-width: 767px)';

/** 모바일이면 true. matchMedia가 없는 환경은 데스크톱으로 본다. */
export function isMobile() {
  return typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_QUERY).matches;
}

/**
 * <details>를 모바일에서는 접고, 768px 이상에서는 펼쳐 둔다.
 * 화면 폭이 구간을 넘나들 때만 다시 맞추고, 같은 구간 안에서 사용자가 연 상태는 건드리지 않는다.
 */
export function foldOnMobile(details) {
  details.open = !isMobile();
  if (typeof window.matchMedia !== 'function') return details;
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener?.('change', (event) => {
    details.open = !event.matches;
  });
  return details;
}

/** 값이 배열이 아니면 빈 배열로 취급한다(JSON을 손으로 고쳐도 화면이 죽지 않게). */
export function list(value) {
  return Array.isArray(value) ? value : [];
}
