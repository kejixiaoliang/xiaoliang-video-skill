export const samples = [
  ['desktop', 0.80, ['0', '0', '', '0', '1', '剪辑项目交接检查', '0']],
  ['workbench', 2.32, ['1', '0', '', '0', '1', '剪辑项目交接检查', '0']],
  ['search', 3.50, ['1', '1', '', '0', '1', '剪辑项目交接检查', '0']],
  ['typing', 4.30, ['1', '1', 'termin', '0', '1', '剪辑项目交接检查', '0']],
  ['matches', 5.30, ['1', '1', 'terminal', '1', '1', '剪辑项目交接检查', '0']],
  ['chats', 6.52, ['1', '1', 'terminal', '1', '0', '剪辑项目交接检查', '0']],
  ['opened', 8.64, ['1', '0', 'terminal', '1', '0', 'VS Code Terminal 演示', '1']],
];

export const state = `(() => {
  const opacity = id => getComputedStyle(document.querySelector(id)).opacity;
  const text = id => document.querySelector(id).textContent;
  return [opacity('#desktop-window'), opacity('#search-panel'), text('#query'), opacity('#filtered-results'),
    opacity('#action-results'), text('#thread-title'), opacity('#opened-content')];
})()`;
