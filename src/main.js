// 진입점: 데이터를 불러와 각 섹션을 그린다.
import { renderHero } from './sections/hero.js';
import { renderServer } from './sections/server.js';
import { renderTeam } from './sections/team.js';
import { renderChecklist } from './sections/checklist.js';
import { renderKeys } from './sections/keys.js';
import { renderMoodles } from './sections/moodles.js';
import { renderTimeline } from './sections/timeline.js';
import { h } from './lib/dom.js';

// 상대 경로: GitHub Pages의 하위 경로(/저장소명/)에서도 동작한다
const DATA_URL = 'data/guide-data.json';

async function loadData() {
  let response;
  try {
    response = await fetch(DATA_URL, { cache: 'no-cache' });
  } catch (error) {
    throw new Error(`데이터 파일(${DATA_URL})에 접근하지 못했습니다. (${error.message})`);
  }
  if (!response.ok) {
    throw new Error(`데이터 파일(${DATA_URL})을 찾지 못했습니다. (HTTP ${response.status})`);
  }
  try {
    return await response.json();
  } catch (error) {
    throw new Error(`데이터 파일(${DATA_URL})의 JSON 문법이 잘못됐습니다. (${error.message})`);
  }
}

function showLoadError(message) {
  document.getElementById('app').hidden = true;
  const box = document.getElementById('load-error');
  box.querySelector('[data-error-reason]').textContent = message;
  box.hidden = false;
}

/** 한 섹션이 깨져도 나머지는 보이도록, 섹션별로 오류를 가둔다. */
function safeRender(id, renderer, data) {
  const section = document.getElementById(id);
  const target = id === 'hero' ? section : section.querySelector('[data-body]');
  try {
    renderer(target, data);
  } catch (error) {
    console.error(`[${id}] 섹션을 그리지 못했습니다.`, error);
    target.replaceChildren(
      h('p', {
        class: 'section-error',
        text: `이 구역을 표시하지 못했습니다. data/guide-data.json 내용을 확인하세요. (${error.message})`,
      }),
    );
  }
}

/**
 * 가로로 스크롤되는 내비(모바일 칩 줄)에서 활성 칩이 화면 밖이면 내비 안에서만 가로로 옮겨 보이게 한다.
 * scrollIntoView는 페이지 세로 스크롤까지 흔들 수 있어 쓰지 않는다.
 */
function revealChip(nav, link) {
  if (nav.scrollWidth <= nav.clientWidth + 1) return; // 가로 스크롤이 없는 레이아웃(데스크톱 세로 목차)
  const navRect = nav.getBoundingClientRect();
  const linkRect = link.getBoundingClientRect();
  const margin = 12;
  if (linkRect.left >= navRect.left + margin && linkRect.right <= navRect.right - margin) return; // 이미 보임
  const centered = nav.scrollLeft + (linkRect.left - navRect.left) - (nav.clientWidth - linkRect.width) / 2;
  const left = Math.max(0, Math.min(centered, nav.scrollWidth - nav.clientWidth));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  nav.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
}

/** 지금 보고 있는 섹션의 내비 링크를 강조한다. */
function watchSections() {
  if (!('IntersectionObserver' in window)) return;
  const nav = document.querySelector('.site-nav');
  const links = new Map(
    [...document.querySelectorAll('.site-nav a')].map((a) => [a.getAttribute('href').slice(1), a]),
  );
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        links.forEach((link, id) => {
          if (id === entry.target.id) {
            link.setAttribute('aria-current', 'location');
            revealChip(nav, link);
          } else link.removeAttribute('aria-current');
        });
      }
    },
    { rootMargin: '-25% 0px -65% 0px' },
  );
  links.forEach((_, id) => {
    const section = document.getElementById(id);
    if (section) observer.observe(section);
  });
}

async function main() {
  // 스크립트가 실행됐음을 알린다(index.html의 로드 실패 감시용). 감시가 먼저 오류를 띄웠더라도 되돌린다.
  document.body.dataset.boot = 'started';
  document.getElementById('app').hidden = false;
  document.getElementById('load-error').hidden = true;

  let data;
  try {
    data = await loadData();
  } catch (error) {
    showLoadError(error.message);
    return;
  }

  safeRender('hero', renderHero, data);
  safeRender('server', renderServer, data);
  safeRender('team', renderTeam, data);
  safeRender('checklist', renderChecklist, data);
  safeRender('keys', renderKeys, data);
  safeRender('moodles', renderMoodles, data);
  safeRender('timeline', renderTimeline, data);

  document.getElementById('loading')?.remove();
  watchSections();
  document.body.dataset.ready = 'true';

  // 주소에 #섹션이 붙어 들어온 경우, 렌더링이 끝난 뒤 위치를 다시 맞춘다
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

main();
