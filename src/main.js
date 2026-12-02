// 진입점: 데이터를 불러와 각 섹션을 그린다.
import { renderHero } from './sections/hero.js';
import { renderServer } from './sections/server.js';
import { renderTeam } from './sections/team.js';
import { renderChecklist } from './sections/checklist.js';
import { renderKeys } from './sections/keys.js';
import { renderMoodles } from './sections/moodles.js';
import { renderTimeline } from './sections/timeline.js';
import { renderGoal } from './sections/goal.js';
import { renderMap } from './sections/map.js';
import { renderVehicle } from './sections/vehicle.js';
import { renderWeapons } from './sections/weapons.js';
import { h } from './lib/dom.js';
import { moreInfoLink, moreInfoUrlOf } from './lib/links.js';

// 상대 경로: GitHub Pages의 하위 경로(/저장소명/)에서도 동작한다
const DATA_URL = 'data/guide-data.json';

// 섹션 id → moreInfoUrl 키("더 자세히 보기 ↗" 링크). 꿀 특성(beginnerTraits)은 team.js가 직접 붙인다.
const MORE_INFO = {
  server: ['serverInfo', '서버 접속'],
  team: ['occupations', '직업'],
  goal: ['gameGoal', '게임 목표'],
  checklist: ['day1Checklist', '1일차 준비'],
  map: ['townMap', '마을 지도'],
  vehicle: ['vehicleGuide', '차량'],
  keys: ['keybindings', '단축키'],
  moodles: ['moodles', '무들'],
  timeline: ['survivalTimeline', '생존 타임라인'],
};

/** 섹션 제목 오른쪽에 "더 자세히 보기 ↗" 링크를 붙인다(주소가 있을 때만). */
function attachMoreInfo(data) {
  for (const [id, [key, topic]] of Object.entries(MORE_INFO)) {
    const link = moreInfoLink(moreInfoUrlOf(data, key), topic);
    const title = document.getElementById(`${id}-title`);
    if (!link || !title) continue;
    const head = h('div', { class: 'section-head' });
    title.replaceWith(head);
    head.append(title, link);
  }
}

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

/** 지금 보고 있는 섹션의 내비 링크(사이드바·상단 바·모바일 탭바)를 강조한다. */
function watchSections() {
  if (!('IntersectionObserver' in window)) return;
  const nav = document.querySelector('.site-nav');
  const allLinks = [...document.querySelectorAll('.site-nav a, .tabbar a')];
  const ids = [...new Set(allLinks.map((a) => a.getAttribute('href').slice(1)))];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of allLinks) {
          if (link.getAttribute('href').slice(1) === entry.target.id) {
            link.setAttribute('aria-current', 'location');
            if (nav.contains(link)) revealChip(nav, link);
          } else link.removeAttribute('aria-current');
        }
      }
    },
    { rootMargin: '-25% 0px -65% 0px' },
  );
  ids.forEach((id) => {
    const section = document.getElementById(id);
    if (section) observer.observe(section);
  });
}

/** 모바일 상단 헤더의 [목차] 버튼: 전체 섹션 목록을 펼치고, 링크를 누르거나 Esc·바깥을 누르면 닫는다. */
function setupTocSheet() {
  const button = document.querySelector('.topbar-menu');
  const sheet = document.getElementById('toc-sheet');
  if (!button || !sheet) return;
  const setOpen = (open) => {
    sheet.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? '닫기' : '목차';
  };
  button.addEventListener('click', () => setOpen(sheet.hidden));
  sheet.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !sheet.hidden) {
      setOpen(false);
      button.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!sheet.hidden && !sheet.contains(event.target) && !button.contains(event.target)) setOpen(false);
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
  safeRender('goal', renderGoal, data);
  safeRender('server', renderServer, data);
  safeRender('team', renderTeam, data);
  safeRender('checklist', renderChecklist, data);
  safeRender('map', renderMap, data);
  safeRender('vehicle', renderVehicle, data);
  safeRender('weapons', renderWeapons, data);
  safeRender('keys', renderKeys, data);
  safeRender('moodles', renderMoodles, data);
  safeRender('timeline', renderTimeline, data);
  attachMoreInfo(data);

  document.getElementById('loading')?.remove();
  watchSections();
  setupTocSheet();
  document.body.dataset.ready = 'true';

  // 주소에 #섹션이 붙어 들어온 경우, 렌더링이 끝난 뒤 위치를 다시 맞춘다
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

main();
