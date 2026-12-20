export { assets } from '../../../runtime/workflow-review.mjs';

export const samples = [
  ["selection",3.3,["1","0","0","0"]],
  ["drag",4.8,["0","1","0","0"]],
  ["attached",8.1,["0","1","0","0"]],
  ["download",11.35,["0","1","1","0"]],
  ["excel",13.6,["0","1","1","1"]],
];

export const state = `([
  getComputedStyle(document.querySelector('#clipbox')).opacity,
  getComputedStyle(document.querySelector('#snapped')).opacity,
  getComputedStyle(document.querySelector('#output')).opacity,
  getComputedStyle(document.querySelector('#excel')).opacity,
])`;
