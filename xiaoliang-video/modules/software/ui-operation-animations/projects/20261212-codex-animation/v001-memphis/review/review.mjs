export const samples = [
  ['desktop', 0.81, ['0', '0', '', '4 条会话', '新会话', '0']],
  ['search', 3.64, ['1', '1', '', '4 条会话', '新会话', '0']],
  ['typing', 4.76, ['1', '1', 'VS ', '2 条会话', '新会话', '0']],
  ['filtered', 6.94, ['1', '1', 'VS Code', '1 条会话', '新会话', '0']],
  ['opened', 8.78, ['1', '0', 'VS Code', '1 条会话', 'VS Code 终端动画', '1']],
];

export const state = `([
  getComputedStyle(document.querySelector('#codex-window')).opacity,
  getComputedStyle(document.querySelector('#search-dialog')).opacity,
  ...['#query', '#result-count', '#chat-title'].map(id => document.querySelector(id).textContent),
  getComputedStyle(document.querySelector('#conversation')).opacity,
])`;
