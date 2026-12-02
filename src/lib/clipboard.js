// 클립보드 복사. navigator.clipboard를 먼저 쓰고, 안 되면(비보안 컨텍스트·권한 거부) execCommand로 대체한다.

/** 복사에 성공하면 true */
export async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 권한 거부 등: 아래 대체 방식으로 시도
    }
  }
  return legacyCopy(text);
}

function legacyCopy(text) {
  const previous = document.activeElement;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0;';
  document.body.appendChild(area);
  let ok = false;
  try {
    area.select();
    area.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    area.remove();
    if (previous && typeof previous.focus === 'function') previous.focus();
  }
  return ok;
}
