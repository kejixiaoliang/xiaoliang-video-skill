import { colors, drawMemphisPanel } from './panel.mjs';

export const demoItems = [
  { at: .4, title: '找素材', icon: 'search', color: 'mint' },
  { at: 1.4, title: '归类', icon: 'folder', color: 'yellow' },
  { at: 2.5, title: '复核', icon: 'check', color: 'lilac' },
];

function placeholder(ctx, { x, y, size }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.fillStyle = colors.sky;
  ctx.fillRect(0, 0, 100, 100);
  ctx.fillStyle = colors.blue;
  ctx.beginPath();
  ctx.ellipse(50, 102, 37, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.yellow;
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(50, 43, 22, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = colors.ink;
  for (const x of [44, 56]) {
    ctx.beginPath();
    ctx.arc(x, 42, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const canvas = document.querySelector('canvas');
const aspect = document.querySelector('#aspect'), time = document.querySelector('#time'), play = document.querySelector('#play');
const portrait = { shape: 'rounded', draw: placeholder };
export function demoFrame(ratio, seconds, options = {}) {
  if (ratio === '9:16') [canvas.width, canvas.height] = [540, 960];
  else [canvas.width, canvas.height] = [960, 540];
  const caption = seconds < .4 ? '' : seconds < 1.4 ? '先找素材。' :
    seconds < 2.5 ? '按用途整理成组。' : '最后复核是否可用。';
  drawMemphisPanel(canvas, { aspect: ratio, seconds, items: demoItems, caption, portrait, ...options });
  return canvas;
}
window.demoFrame = demoFrame;
const render = () => demoFrame(aspect.value, Number(time.value));
aspect.addEventListener('change', render);
time.addEventListener('input', render);
let pending = 0, start = 0;
function tick(now) {
  const seconds = (now - start) / 1000;
  time.value = Math.min(4, seconds);
  render();
  pending = seconds < 4 ? requestAnimationFrame(tick) : 0;
  if (!pending) play.textContent = '播放';
}
play.addEventListener('click', () => {
  if (pending) {
    cancelAnimationFrame(pending);
    pending = 0;
    play.textContent = '播放';
  } else {
    start = performance.now() - (Number(time.value) >= 4 ? 0 : Number(time.value) * 1000);
    pending = requestAnimationFrame(tick);
    play.textContent = '暂停';
  }
});
render();
