export { assets } from '../../../runtime/workflow-review.mjs';

export const samples = [
  ["desktop",0.53,["0","","0","正在读取桌面…"]],
  ["prompt",4.68,["1","帮我把桌面文件按照类型分类整理。","0","正在读取桌面…"]],
  ["flying",8.47,["1","帮我把桌面文件按照类型分类整理。","0","正在归类文档…"]],
  ["done",11.3,["1","帮我把桌面文件按照类型分类整理。","1","已整理 24 个文件"]],
];

export const state = `([
  getComputedStyle(document.querySelector('#assistant')).opacity,
  document.querySelector('#typed').textContent,
  getComputedStyle(document.querySelector('#row2')).opacity,
  document.querySelector('#status').textContent,
])`;
