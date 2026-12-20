function startWorkflow() {
  const demo = createDemo();
  const { timeline, point, click, move } = demo;
  const timing = JSON.parse(document.querySelector('#click-timing').textContent);
  timeline.set(demo.cursor, { x: 1110, y: 738 }, 0);

  function tap(name, selector, duration = 0.6, offsetX, offsetY) {
    const at = timing[name];
    const target = point(selector, offsetX, offsetY);
    move(target, at - duration - 0.14, duration);
    click(name, target);
    timeline.to(selector, { scale: 0.97, duration: 0.07, yoyo: true, repeat: 1, ease: 'sine.out' }, at);
  }

  function appear(selector, at, duration = 0.31) {
    timeline.fromTo(selector, { y: 16, scale: 0.978, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration, ease: 'power3.out', immediateRender: false }, at);
  }

  function write(selector, phrase, at, seconds) {
    const characters = Array.from(phrase);
    const pauses = characters.map((char, index) => /[，。、]/u.test(char) ? 1.85 : [1, 0.76, 1.2, 0.83][index % 4]);
    const total = pauses.reduce((sum, pause) => sum + pause, 0);
    let elapsed = 0;
    const times = pauses.map(pause => {
      const time = at + elapsed * seconds / total;
      elapsed += pause;
      return time;
    });
    demo.type(selector, phrase, times);
  }

  return { ...demo, tap, appear, write };
}
