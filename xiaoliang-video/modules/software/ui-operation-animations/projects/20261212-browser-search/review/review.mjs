export { assets } from '../../../runtime/shared-review.mjs';
export const samples = [
  ['start', 0.80, ['', '0', '0', '新标签页']],
  ['suggestions', 3.56, ['PDF', '1', '0', '新标签页']],
  ['result', 6.62, ['PDF 转图片', '0', '1', 'PDF 转图片']],
];
export const state = `([
  document.querySelector('#address-text').textContent,
  ...['#suggestions', '#results'].map(id => getComputedStyle(document.querySelector(id)).opacity),
  document.querySelector('#tab-title').textContent,
])`;
