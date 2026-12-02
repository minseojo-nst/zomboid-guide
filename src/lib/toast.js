// 화면 아래 알림(aria-live). index.html의 #toast 요소를 사용한다.

let timer = 0;

export function showToast(message, { error = false } = {}) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  window.clearTimeout(timer);
  // 같은 문구를 연달아 띄워도 스크린리더가 다시 읽도록 한 번 비운다
  toast.textContent = '';
  toast.classList.toggle('is-error', error);
  window.setTimeout(() => {
    toast.textContent = message;
    toast.classList.add('is-visible');
  }, 20);
  timer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
    toast.textContent = '';
  }, 3200);
}
