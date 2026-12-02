// 입력값 형식 판별. 앱(src/sections/server.js)과 E2E 테스트가 같은 함수를 쓴다.

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

/** IPv4 또는 도메인 형식인지 판별한다. "팀장님께 확인 후 입력" 같은 안내 문구는 false */
export function isValidHost(value) {
  const text = String(value ?? '').trim();
  return IPV4.test(text) || DOMAIN.test(text);
}

/** 1~65535 범위의 숫자 문자열인지 판별한다. */
export function isValidPort(value) {
  const text = String(value ?? '').trim();
  return /^\d{1,5}$/.test(text) && Number(text) >= 1 && Number(text) <= 65535;
}
