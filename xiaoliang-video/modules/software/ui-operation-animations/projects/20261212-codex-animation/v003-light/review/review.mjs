export const samples = [
  ['landing', 0.50, ['1', '', '', '0', '0', '0', '0']],
  ['focus', 1.50, ['1', '', '', '1', '0', '0', '0']],
  ['ime', 2.68, ['1', '', 'shengcheng', '1', '1', '0', '0']],
  ['typed', 5.45, ['1', '生成文件清单', '', '1', '0', '0', '0']],
  ['sent', 6.58, ['0', '', '', '0', '0', '1', '0']],
  ['outputs', 10.15, ['0', '', '', '0', '0', '1', '1']],
];

export const state = `(() => {
  const opacity = id => getComputedStyle(document.querySelector(id)).opacity;
  const text = id => document.querySelector(id).textContent;
  return [opacity('#landing'), text('#text'), text('#phonetic'), opacity('#input-caret'),
    opacity('#candidates'), opacity('#thread'), opacity('#output-panel')];
})()`;
