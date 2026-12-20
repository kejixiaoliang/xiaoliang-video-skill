export { assets } from '../../../runtime/workflow-review.mjs';

export const samples = [
  ["share",1.94,["1","0","0","0","0","0","","0","0"]],
  ["download",3.95,["1","1","0","0","0","0","","0","0"]],
  ["folder",6.02,["1","1","1","0","0","0","","0","0"]],
  ["drag",8.52,["1","1","1","1","1","0","","0","0"]],
  ["prompt",12.53,["1","1","1","1","0","1","统计报名人数，生成签到表","0","0"]],
  ["result",17.5,["1","1","1","1","0","1","统计报名人数，生成签到表","1","1"]],
];

export const state = `([
  getComputedStyle(document.querySelector('#browser')).opacity,
  getComputedStyle(document.querySelector('#extract')).opacity,
  getComputedStyle(document.querySelector('#folder')).opacity,
  getComputedStyle(document.querySelector('#inside')).opacity,
  getComputedStyle(document.querySelector('#ghost')).opacity,
  getComputedStyle(document.querySelector('#attached')).opacity,
  document.querySelector('#query').textContent,
  getComputedStyle(document.querySelector('#result')).opacity,
  getComputedStyle(document.querySelector('#newfile')).opacity,
])`;
