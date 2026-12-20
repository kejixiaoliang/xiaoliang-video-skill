export { assets } from '../../../runtime/shared-review.mjs';
export const samples = [
  ['start', 0.83, ['0', '0', '0', '方便发一下剪映演示吗？']],
  ['picked', 3.86, ['1', '0', '0', '方便发一下剪映演示吗？']],
  ['draft', 5.41, ['0', '1', '0', '方便发一下剪映演示吗？']],
  ['sent', 7.92, ['0', '0', '1', '[文件] 剪映时间线演示.mp4']],
];
export const state = `([
  ...['#file-dialog','#draft-file','#sent-file'].map(id => getComputedStyle(document.querySelector(id)).opacity),
  document.querySelector('#chat-preview').textContent,
])`;
