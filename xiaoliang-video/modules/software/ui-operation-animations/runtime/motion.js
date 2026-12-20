function createDemo() {
  const scene = document.querySelector('#scene');
  const timing = JSON.parse(document.querySelector('#click-timing').textContent);
  const timeline = gsap.timeline({ paused: true });
  const id = scene.dataset.compositionId;
  const audio = document.querySelector('#mouse-clicks');
  scene.insertAdjacentHTML('afterbegin', '<div class="wallpaper" aria-hidden="true" data-layout-ignore><div class="wall-orbit"></div><div class="wall-band"></div><div class="wall-disc"></div></div>');
  scene.insertAdjacentHTML('beforeend', '<div id="pointer" class="pointer" aria-hidden="true" data-layout-ignore><i></i></div>');
  const cursor = document.querySelector('#pointer');
  window.__timelines = { [id]: timeline };

  const point = (selector, x, y) => {
    const box = document.querySelector(selector).getBoundingClientRect();
    const origin = scene.getBoundingClientRect();
    return { x: box.left - origin.left + (x ?? box.width / 2), y: box.top - origin.top + (y ?? box.height / 2) };
  };
  const move = (position, at, duration, ease = 'power2.inOut') => timeline.to(cursor, { ...position, duration, ease }, at);
  const click = (name, position) => {
    const at = timing[name];
    const ring = document.createElement('div');
    ring.className = 'click-ring';
    ring.setAttribute('data-layout-ignore', '');
    ring.setAttribute('aria-hidden', 'true');
    scene.append(ring);
    timeline.fromTo(ring, { ...position, scale: 0.38, opacity: 0.78 },
      { ...position, scale: 1.25, opacity: 0, duration: 0.27, ease: 'power2.out', immediateRender: false }, at);
    timeline.to(cursor, { scale: 0.86, duration: 0.044 }, at);
    timeline.to(cursor, { scale: 1, duration: 0.082, ease: 'power2.out' }, at + 0.046);
  };
  const type = (targets, text, timestamps) => {
    Array.from(text).forEach((_, index) => {
      timeline.set(targets, { textContent: Array.from(text).slice(0, index + 1).join('') }, timestamps[index]);
    });
  };
  const show = (target, at, duration = 0.16) => timeline.to(target, { opacity: 1, duration, ease: 'sine.out' }, at);
  const hide = (target, at, duration = 0.13) => timeline.to(target, { opacity: 0, duration, ease: 'sine.in' }, at);
  const finish = () => {
    if (location.protocol !== 'file:') return;
    document.body.classList.add('local-preview');
    const fit = () => scene.style.setProperty('--preview-scale', Math.min(innerWidth / 1920, innerHeight / 1080));
    const sync = () => timeline.time(audio.currentTime);
    const stop = () => gsap.ticker.remove(sync);
    const play = seconds => {
      timeline.pause(seconds);
      audio.currentTime = seconds;
      audio.play().catch(() => timeline.play(seconds));
    };
    audio.addEventListener('playing', () => gsap.ticker.add(sync));
    audio.addEventListener('pause', stop);
    audio.addEventListener('ended', stop);
    fit();
    addEventListener('resize', fit);
    scene.addEventListener('click', () => play(0));
    addEventListener('keydown', event => {
      if (event.code !== 'Space') return;
      event.preventDefault();
      if (!audio.paused) audio.pause();
      else if (timeline.progress() === 1) play(0);
      else if (timeline.paused()) play(timeline.time());
      else timeline.pause();
    });
    timeline.play(0);
  };

  return { timeline, cursor, point, move, click, type, show, hide, finish };
}
