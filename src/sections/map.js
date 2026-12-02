// 마을 지도(townMap): 지도 이미지 위에 번호 핀을 얹고, 아래에 번호별 장소 설명을 둔다.
// 핀 위치는 이미지 픽셀 좌표(px·py)를 백분율로 바꿔 배치하므로 화면 폭이 바뀌어도 따라간다.
import { h, clear, list } from '../lib/dom.js';

const KIND_LABEL = { base: '거점 후보', loot: '파밍', fuel: '주유', danger: '위험' };

export function renderMap(body, data) {
  const map = data.townMap ?? {};
  clear(body);

  const width = Number(map.imageWidth);
  const height = Number(map.imageHeight);
  const hasImage = typeof map.image === 'string' && map.image !== '' && width > 0 && height > 0;
  const places = list(map.places).filter((p) => Number.isFinite(Number(p?.px)) && Number.isFinite(Number(p?.py)));

  const items = new Map();
  const pins = new Map();
  function focusPlace(no, { scroll = false } = {}) {
    pins.forEach((pin, key) => pin.classList.toggle('is-active', key === no));
    items.forEach((item, key) => item.classList.toggle('is-active', key === no));
    if (scroll) items.get(no)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  let figure = null;
  if (hasImage) {
    const canvas = h('div', { class: 'map-canvas', style: `aspect-ratio: ${width} / ${height}` });
    const img = h('img', {
      class: 'map-image',
      src: map.image,
      alt: map.imageAlt ?? map.name ?? '마을 지도',
      width: String(width),
      height: String(height),
      decoding: 'async',
    });
    img.addEventListener('error', () => {
      canvas.replaceChildren(
        h('p', { class: 'map-missing', text: `지도 이미지(${map.image})를 불러오지 못했습니다. 아래 목록을 참고하세요.` }),
      );
    });
    canvas.appendChild(img);

    places.forEach((place, index) => {
      const no = String(place.no ?? index + 1);
      const kind = Object.hasOwn(KIND_LABEL, place.kind) ? place.kind : 'loot';
      const pin = h('button', {
        type: 'button',
        class: `map-pin kind-${kind}`,
        style: `left: ${(Number(place.px) / width) * 100}%; top: ${(Number(place.py) / height) * 100}%`,
        'aria-label': `${no}번 ${place.name}`,
        'data-no': no,
        text: no,
      });
      pin.addEventListener('click', () => focusPlace(no, { scroll: true }));
      pins.set(no, pin);
      canvas.appendChild(pin);
    });

    figure = h(
      'figure',
      { class: 'map-figure' },
      // 모바일에서는 지도를 넓게 펼치고 가로로 밀어 보게 한다(페이지 전체 가로 스크롤은 생기지 않음)
      h('div', { class: 'map-scroll', tabindex: '0', role: 'region', 'aria-label': '지도 (가로로 밀어서 보기)' }, canvas),
      h(
        'figcaption',
        { class: 'map-caption' },
        map.imageSource ? h('span', { text: `지도: ${map.imageSource}` }) : null,
        h('a', { href: map.image, target: '_blank', rel: 'noopener noreferrer', text: '원본 크게 보기' }),
      ),
    );
  }

  const placeList = h(
    'ol',
    { class: 'place-list' },
    places.map((place, index) => {
      const no = String(place.no ?? index + 1);
      const kind = Object.hasOwn(KIND_LABEL, place.kind) ? place.kind : 'loot';
      const loot = list(place.loot).filter((x) => typeof x === 'string' && x !== '');
      const item = h(
        'li',
        { class: `place kind-${kind}`, 'data-no': no, 'data-id': place.id },
        h('span', { class: 'place-no', 'aria-hidden': 'true', text: no }),
        h(
          'div',
          { class: 'place-body' },
          h(
            'p',
            { class: 'place-head' },
            h('strong', { class: 'place-name', text: place.name }),
            h('span', { class: `badge badge-kind kind-${kind}`, text: KIND_LABEL[kind] }),
          ),
          loot.length > 0 ? h('ul', { class: 'trait-tags is-loot' }, loot.map((x) => h('li', { text: x }))) : null,
          place.tip ? h('p', { class: 'place-tip', text: place.tip }) : null,
          place.how ? h('p', { class: 'place-how', text: place.how }) : null,
        ),
      );
      item.addEventListener('click', () => focusPlace(no));
      items.set(no, item);
      return item;
    }),
  );

  body.append(map.note ? h('p', { class: 'lead', text: map.note }) : null, h('div', { class: 'map-layout' }, figure, placeList));

  // 지도가 화면보다 넓으면(모바일) 첫 장소(거점)가 가운데 오도록 가로 위치를 맞춘다
  const scroller = figure?.querySelector('.map-scroll');
  const anchor = places[0];
  if (scroller && anchor) {
    requestAnimationFrame(() => {
      const canvasWidth = scroller.scrollWidth;
      if (canvasWidth <= scroller.clientWidth + 1) return;
      scroller.scrollLeft = canvasWidth * (Number(anchor.px) / width) - scroller.clientWidth / 2;
    });
  }
}
