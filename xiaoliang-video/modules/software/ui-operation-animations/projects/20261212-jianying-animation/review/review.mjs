export const assets = [['codex-frames.webp', 'image/webp']];

export const samples = [
  ['start', 0.77, ['0', '0', '0', '10', '00:00:00:00', '0']],
  ['drag', 2.86, ['1', '1', '0', '10', '00:00:00:00', '0']],
  ['dropped', 3.53, ['0', '0', '1', '10', '00:00:00:00', '0']],
  ['trimmed', 6.09, ['0', '0', '1', '7.00', '00:00:00:00', '0']],
  ['preview', 8.89, ['0', '0', '1', '7.00', '00:00:06:18', '66']],
];

export const state = `([
  ...['#drag-ghost', '#drop-target', '#clip'].map(id => getComputedStyle(document.querySelector(id)).opacity),
  document.querySelector('#clip').dataset.durationSeconds,
  document.querySelector('#preview-time').textContent,
  document.querySelector('#preview-image').dataset.previewFrame,
])`;
