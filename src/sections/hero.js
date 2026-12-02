// 히어로: 덕트테이프로 붙인 비상 공지문(meta). 모바일 상단 헤더의 제목·지도 링크도 함께 채운다.
import { h, clear } from '../lib/dom.js';
import { safeHttpUrl } from '../lib/links.js';

export function renderHero(root, data) {
  const meta = data.meta ?? {};
  clear(root);

  const mapUrl = safeHttpUrl(meta.externalMapUrl);
  const notice = h(
    'div',
    { class: 'notice' },
    // DOM 순서는 문서 구조(h1 먼저), 화면 순서는 CSS order로 헤드라인을 위에 둔다
    h('h1', { id: 'hero-title', class: 'notice-title', text: meta.title }),
    h('p', { class: 'notice-headline', text: meta.subtitle }),
    h('p', { class: 'notice-version', text: meta.gameVersion }),
    mapUrl
      ? h(
          'a',
          { class: 'notice-link', href: mapUrl, target: '_blank', rel: 'noopener noreferrer' },
          '지도 열기',
          // 외부 링크(새 탭)임을 눈으로도, 스크린리더로도 알 수 있게 한다
          h('span', { class: 'notice-link-note', text: '새 탭' }),
        )
      : null,
  );
  root.appendChild(notice);

  // 모바일 상단 슬림 헤더
  const topTitle = document.querySelector('.topbar [data-meta="title"]');
  if (topTitle && meta.title) topTitle.textContent = meta.title;
  const topMap = document.querySelector('.topbar [data-meta="map"]');
  if (topMap) {
    if (mapUrl) {
      topMap.href = mapUrl;
      topMap.setAttribute('aria-label', '지도 열기 (새 탭)');
      topMap.hidden = false;
    } else topMap.hidden = true;
  }

  if (meta.title) document.title = meta.title;
}
