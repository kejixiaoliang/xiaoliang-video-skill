export { assets } from '../../../runtime/workflow-review.mjs';

export const samples = [
  ["prompt",3.7,["做一份周末露营计划，4 页 PPT","0","0","0"]],
  ["outline",6.89,["做一份周末露营计划，4 页 PPT","1","0","0"]],
  ["gear",9.36,["做一份周末露营计划，4 页 PPT","0","0","0"]],
  ["deck",10.69,["做一份周末露营计划，4 页 PPT","0","1","0"]],
  ["screen",13.2,["做一份周末露营计划，4 页 PPT","0","1","1"]],
];

export const state = `([
  document.querySelector('#topic').textContent,
  getComputedStyle(document.querySelector('#outline')).opacity,
  getComputedStyle(document.querySelector('.thumb:last-child')).opacity,
  getComputedStyle(document.querySelector('#screen')).opacity,
])`;
