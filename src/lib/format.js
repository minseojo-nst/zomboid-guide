// 표시용 문자열 변환.

const MINUS = '−'; // 숫자 앞 "−" 기호(하이픈보다 읽기 쉬움)

/** 부호를 항상 붙인다: 8 → "+8", -4 → "−4", 0 → "0" */
export function formatSigned(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value ?? '');
  if (n > 0) return `+${n}`;
  if (n < 0) return `${MINUS}${Math.abs(n)}`;
  return '0';
}
