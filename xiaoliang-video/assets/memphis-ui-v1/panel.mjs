import profile from './style_profile.json' with { type: 'json' };

export const colors = Object.freeze(profile.colors);
const C = colors;
const font = '"Noto Sans SC","Microsoft YaHei",sans-serif';
const smooth = (time, duration) => 1 - (1 - Math.max(0, Math.min(1, time / duration))) ** 3;

function card(ctx, x, y, width, height, radius, fill, stroke, shadow = 0) {
  if (shadow) card(ctx, x + shadow, y + shadow, width, height, radius, C.ink, 0);
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = stroke;
    ctx.strokeStyle = C.ink;
    ctx.stroke();
  }
}

function circle(ctx, x, y, radius, fill, stroke = 0) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = stroke;
    ctx.strokeStyle = C.ink;
    ctx.stroke();
  }
}

function path(ctx, points, width = 6, color = C.ink, fill) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.stroke();
}

const icon = {
  interface(ctx) {
    card(ctx, -27, -23, 54, 43, 7, C.white, 5);
    path(ctx, [[-24, -11], [24, -11]], 4);
    circle(ctx, -16, -17, 2.5, C.ink);
  },
  speed(ctx) {
    path(ctx, [[-25, 16], [-11, 0], [0, 9], [24, -20]], 6);
    path(ctx, [[10, -20], [24, -20], [24, -5]], 5);
  },
  database(ctx) {
    for (const y of [11, 0, -11]) {
      ctx.beginPath();
      ctx.ellipse(0, y, 25, 9, 0, 0, Math.PI * 2);
      ctx.fillStyle = C.white;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = C.ink;
      ctx.stroke();
    }
  },
  alert(ctx) {
    path(ctx, [[0, -25], [25, 21], [-25, 21]], 5, C.ink, C.white);
    path(ctx, [[0, -8], [0, 3]], 5);
    circle(ctx, 0, 11, 3, C.ink);
  },
  devices(ctx) {
    card(ctx, -30, -19, 45, 35, 5, C.white, 5);
    card(ctx, 5, -8, 24, 33, 4, C.orange, 5);
    path(ctx, [[-20, 23], [-4, 23]], 4);
  },
  search(ctx) {
    circle(ctx, -7, -7, 18, C.white, 5);
    path(ctx, [[8, 8], [25, 25]], 6);
  },
  folder(ctx) {
    path(ctx, [[-28, 19], [-28, -20], [-8, -20], [0, -12], [28, -12], [28, 19]], 5, C.ink, C.white);
  },
  check(ctx) {
    circle(ctx, 0, 0, 23, C.white, 5);
    path(ctx, [[-10, 0], [-3, 8], [12, -8]], 5);
  },
};

function symbol(ctx, key, x, y, zoom = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(zoom, zoom);
  icon[key](ctx);
  ctx.restore();
}

function text(ctx, content, x, y, { size, weight = 750, align = 'left', fill = C.ink, face = font }) {
  ctx.font = `${weight} ${size}px ${face}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  ctx.fillStyle = fill;
  ctx.fillText(content, x, y);
}

function stripe(ctx, x, y, width, height, fill) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 16);
  ctx.clip();
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
  ctx.beginPath();
  for (let i = -height; i < width; i += 25) {
    ctx.moveTo(x + i, y + height);
    ctx.lineTo(x + i + height, y);
  }
  ctx.strokeStyle = '#15151526';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();
}

function stage(ctx, width, height) {
  ctx.fillStyle = C.ivory;
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  for (let y = 22; y < height; y += 31) {
    for (let x = 18; x < width; x += 31) {
      ctx.moveTo(x + 1.9, y);
      ctx.arc(x, y, 1.9, 0, Math.PI * 2);
    }
  }
  ctx.fillStyle = '#15151528';
  ctx.fill();
}

function composePanel(ctx, seconds, entries) {
  const count = entries.filter(entry => seconds >= entry.at).length;
  const focus = entries[Math.max(count - 1, 0)];
  const banner = focus.fill;
  const rows = Math.ceil(entries.length / 2);
  ctx.save();
  ctx.translate(0, (1 - smooth(seconds, .2)) * 46);
  card(ctx, 65, 181, 927, 550 + rows * 127, 41, C.white, 7, 13);
  [C.yellow, C.pink, C.turquoise, C.blue].forEach((fill, i) => {
    ctx.fillStyle = fill;
    ctx.fillRect(105 + i * 211, 212, 211, 10);
  });
  card(ctx, 101, 259, 854, 363, 33, banner, 6, 9);
  stripe(ctx, 126, 282, 804, 111, banner);
  if (entries.length > 1) {
    card(ctx, 135, 307, 150, 58, 27, C.ink, 0);
    const padded = value => String(value).padStart(2, '0');
    text(ctx, `${padded(count)} / ${padded(entries.length)}`, 210, 336,
      { size: 26, align: 'center', fill: C.white, face: 'Arial' });
  }
  if (count) symbol(ctx, focus.icon, 528, 493, 2.54 + .31 * Math.sin(smooth(seconds - focus.at, .24) * Math.PI));
  const segment = 795 / entries.length;
  for (let i = 0; i < entries.length; i++) {
    card(ctx, 133 + i * segment, 580, segment - 17, 11, 5, i < count ? C.blue : '#ffffffa3', 0);
  }
  entries.forEach(({ at, title, icon: key, fill }, i) => {
    const x = i % 2 ? 545 : 104;
    const y = 661 + Math.floor(i / 2) * 127 - 12 * Math.sin(smooth(seconds - at, .19) * Math.PI);
    const w = entries.length % 2 && i === entries.length - 1 ? 848 : i % 2 ? 407 : 400;
    const active = seconds >= at;
    card(ctx, x, y, w, 91, 25, active ? fill : C.ivory, 5, 7);
    circle(ctx, x + w - 25, y + 23, 6, active ? C.blue : C.white, 3);
    if (active) {
      symbol(ctx, key, x + 52, y + 48);
      text(ctx, title, x + 96, y + 49, { size: 33 });
    } else {
      path(ctx, [[x + 28, y + 49], [x + w - 41, y + 49]], 4, '#15151539');
    }
  });
  ctx.restore();
}

export function drawMemphisPanel(canvas, { aspect, seconds, items, caption = '', portrait } = {}) {
  if (!profile.preview_aspects.includes(aspect) || !Number.isFinite(seconds) || seconds < 0 ||
      !Array.isArray(items) || items.length < 1 || items.length > 5) {
    throw new TypeError('Specify 9:16 or 16:9, nonnegative seconds, and 1–5 panel items');
  }
  const tall = aspect === '9:16';
  const width = tall ? 1080 : 1920, height = tall ? 1920 : 1080;
  if (canvas.width * height !== canvas.height * width || !canvas.width) throw new RangeError('Canvas does not match aspect');
  const entries = items.map(({ at, title, icon: key, color }, i) => {
    const paint = color ?? profile.state_palette[i];
    if (!Number.isFinite(at) || at < 0 || i > 0 && at <= items[i - 1].at ||
        typeof title !== 'string' || !title.trim() || /[\r\n]/u.test(title) || !Object.hasOwn(icon, key) ||
        ![...profile.state_palette, 'orange', 'turquoise'].includes(paint)) {
      throw new TypeError(`Invalid item at index ${i}`);
    }
    return { at, title, icon: key, fill: C[paint] };
  });
  if (typeof caption !== 'string' || /[\r\n]/u.test(caption)) throw new TypeError('Caption must be a single line');
  if (portrait && (typeof portrait.draw !== 'function' || !['rounded', 'circle'].includes(portrait.shape))) {
    throw new TypeError('Portrait requires a draw callback and a rounded or circle shape');
  }
  const ctx = canvas.getContext('2d');
  ctx.save();
  try {
    ctx.scale(canvas.width / width, canvas.height / height);
    ctx.font = `750 33px ${font}`;
    if (entries.some(({ title }) => ctx.measureText(title).width > 252)) throw new RangeError('Shorten panel labels');
    const { center_x: cx, center_y: cy, max_text_width: max, font_size: size, weight } = profile.caption_9x16;
    const subtitle = tall ? { x: cx, y: cy, max, size } : { x: 960, y: 945, max: 1450, size: 48 };
    ctx.font = `${weight} ${subtitle.size}px ${font}`;
    const capWidth = Math.ceil(ctx.measureText(caption).width);
    if (capWidth > subtitle.max) throw new RangeError('Resegment caption to fit on one line');
    stage(ctx, width, height);
    ctx.save();
    if (!tall) {
      const rowCount = Math.ceil(entries.length / 2);
      ctx.translate(portrait ? 62 : 486, -52 + (3 - rowCount) * 46);
      ctx.scale(.88, .81);
    }
    composePanel(ctx, seconds, entries);
    ctx.restore();
    if (portrait) {
      const frame = tall ? profile.portrait_9x16 : { x: 1163, y: 209, size: 575, radius: 72 };
      const { x, y, size, radius } = frame;
      const clipping = portrait.shape === 'circle' ? size / 2 : radius;
      card(ctx, x - 8, y - 8, size + 16, size + 16, clipping + 8, C.lilac, 5, 9);
      ctx.save();
      try {
        ctx.beginPath();
        ctx.roundRect(x, y, size, size, clipping);
        ctx.clip();
        portrait.draw(ctx, { ...frame });
      } finally {
        ctx.restore();
      }
    }
    if (caption) {
      const { x, y, size } = subtitle;
      card(ctx, x - (capWidth + 68) / 2, y - 42, capWidth + 68, 86, 26, C.white, 3, 5);
      text(ctx, caption, x, y, { size, weight, align: 'center' });
    }
  } finally {
    ctx.restore();
  }
}
