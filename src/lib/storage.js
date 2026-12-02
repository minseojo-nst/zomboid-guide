// localStorage 안전 래퍼.
// 사생활 보호 모드 등으로 접근 자체가 예외를 던지면 메모리 상태로 동작한다(콘솔 에러 없음).

const memory = new Map();

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null; // 접근만 해도 SecurityError가 나는 환경
  }
}

/** JSON을 읽는다. 없거나 깨졌거나 접근 불가면 메모리 값, 그것도 없으면 fallback */
export function loadJSON(key, fallback) {
  try {
    const storage = getStorage();
    const raw = storage ? storage.getItem(key) : null;
    if (raw !== null && raw !== undefined) return JSON.parse(raw);
  } catch {
    // 파싱 실패·접근 오류는 아래 메모리 값으로 넘어간다
  }
  if (memory.has(key)) {
    try {
      return JSON.parse(memory.get(key));
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/** JSON을 저장한다. 항상 메모리에 남기고, localStorage 기록 성공 여부를 반환한다. */
export function saveJSON(key, value) {
  const text = JSON.stringify(value);
  memory.set(key, text);
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(key, text);
    return true;
  } catch {
    return false; // 용량 초과·차단: 메모리 상태로만 유지
  }
}
