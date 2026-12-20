export { assets } from '../../../runtime/workflow-review.mjs';

export const samples = [
  ["models",3.03,["帮我对比这三款耳机","0","0","0"]],
  ["reading",5.82,["帮我对比这三款耳机","0","0","0"]],
  ["collected",11,["帮我对比这三款耳机","1","1","0"]],
  ["table",14.38,["帮我对比这三款耳机","1","1","1"]],
];

export const state = `([
  document.querySelector('#query').textContent,
  getComputedStyle(document.querySelector('#record1')).opacity,
  getComputedStyle(document.querySelector('#compare')).opacity,
  getComputedStyle(document.querySelector('#comparison')).opacity,
])`;
