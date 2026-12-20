export { assets } from '../../../runtime/shared-review.mjs';
export const samples = [
  ['start', 0.78, ['下载', '6 个项目', '0', '1', '0']],
  ['selected', 3.09, ['下载', '已选择 3 个项目', '0', '1', '0']],
  ['moved', 5.87, ['下载', '3 个项目', '0', '0', '0']],
  ['folder', 7.95, ['教程素材', '3 个项目', '0', '0', '1']],
];
export const state = `([
  ...['#folder-name', '#selection-status'].map(id => document.querySelector(id).textContent),
  ...['#file-ghost', '#moving-files', '#target-list'].map(id => getComputedStyle(document.querySelector(id)).opacity),
])`;
