export { assets } from '../../../runtime/workflow-review.mjs';

export const samples = [
  ["repo",0.6,["0","0","0","0","0","0","","","0","0","1"]],
  ["code",2.6,["1","0","0","0","0","0","","","0","0","1"]],
  ["zip",4.6,["0","1","0","0","0","0","","","0","0","1"]],
  ["extract",7.2,["0","0","1","1","0","0","","","0","0","1"]],
  ["folder",9.2,["0","0","1","0","0","0","","","0","0","1"]],
  ["context",11.7,["0","0","1","0","1","0","","","0","0","1"]],
  ["install",14.1,["0","0","1","0","1","1","npm install","","0","0","1"]],
  ["installed",16.2,["0","0","1","0","1","1","npm install","","0","0","1"]],
  ["dev",17.8,["0","0","1","0","1","1","npm install","npm run dev","0","0","1"]],
  ["link",20.6,["0","0","1","0","1","1","npm install","npm run dev","1","0","1"]],
  ["board",22.37,["0","0","1","0","1","1","npm install","npm run dev","1","1","1"]],
  ["move",23.28,["0","0","1","0","1","1","npm install","npm run dev","1","1","1"]],
  ["result",25.3,["0","0","1","0","1","1","npm install","npm run dev","1","1","2"]],
];

export const state = `([
  getComputedStyle(document.querySelector('#clone')).opacity,
  getComputedStyle(document.querySelector('#download')).opacity,
  getComputedStyle(document.querySelector('#files')).opacity,
  getComputedStyle(document.querySelector('#dialog')).opacity,
  getComputedStyle(document.querySelector('#sources')).opacity,
  getComputedStyle(document.querySelector('#terminal')).opacity,
  document.querySelector('#install').textContent,
  document.querySelector('#dev').textContent,
  getComputedStyle(document.querySelector('#live')).opacity,
  getComputedStyle(document.querySelector('#board')).opacity,
  document.querySelector('#finished').textContent,
])`;
