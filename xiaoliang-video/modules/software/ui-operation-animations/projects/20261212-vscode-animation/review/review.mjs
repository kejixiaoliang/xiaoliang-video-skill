export const samples = [
  ['desktop', 0.81, ['0', '0', '0', '', '0']],
  ['menu', 3.91, ['1', '1', '0', '', '0']],
  ['typing', 6.36, ['1', '0', '1', 'Get-Loca', '0']],
  ['result', 8.64, ['1', '0', '1', 'Get-Location', '1']],
];

export const state = `([
  ...['#editor', '#dropdown', '#terminal'].map(id => getComputedStyle(document.querySelector(id)).opacity),
  document.querySelector('#command').textContent,
  getComputedStyle(document.querySelector('#result')).opacity,
])`;
