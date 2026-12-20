export { assets } from '../../../runtime/shared-review.mjs';
export const samples = [
  ['start', 0.81, ['A1', '', '', '', '', '']],
  ['formula', 2.98, ['D2', '=B2*C2', '=B2*C2', '', '', '']],
  ['first-value', 4.08, ['D3', '', '37.50', '', '', '']],
  ['filled', 7.66, ['D2:D5', '=B2*C2', '37.50', '20.00', '36.00', '26.00']],
];
export const state = "['#name-box','#formula','#d2','#d3','#d4','#d5'].map(id => document.querySelector(id).textContent)";
