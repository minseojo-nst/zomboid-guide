// 외부 링크 도우미.
import { h } from './dom.js';

/** http(s) 주소만 허용한다. javascript: 같은 값이 JSON에 들어와도 링크로 만들지 않는다. */
export function safeHttpUrl(value) {
  if (value === null || value === undefined || value === '') return null;
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * 섹션 우측 상단에 붙는 "더 자세히 보기 ↗" 링크. 주소가 없거나 안전하지 않으면 null.
 * topic은 스크린리더용 설명(예: "직업")이다.
 */
export function moreInfoLink(url, topic) {
  const href = safeHttpUrl(url);
  if (!href) return null;
  return h('a', {
    class: 'more-info',
    href,
    target: '_blank',
    rel: 'noopener noreferrer',
    'aria-label': `${topic} 더 자세히 보기 (새 탭)`,
    text: '더 자세히 보기 ↗',
  });
}

/** 데이터의 moreInfoUrl 묶음에서 key에 해당하는 주소를 꺼낸다. */
export function moreInfoUrlOf(data, key) {
  const map = data?.moreInfoUrl;
  return map && typeof map === 'object' ? map[key] : null;
}
