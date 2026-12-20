import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  ffmpeg: { type: 'string' }, video: { type: 'string' }, shots: { type: 'string' }, fps: { type: 'string' },
  roi: { type: 'string', default: '0,0,1,1' }, exclude: { type: 'string', multiple: true },
  min: { type: 'string', default: '1.2' }, out: { type: 'string' },
} });

if (!values.ffmpeg || !isAbsolute(values.ffmpeg) || !values.video) {
  throw new Error('Usage: scan-pacing.mjs --ffmpeg <absolute path> --video <local path> [--shots <JSON> --fps 30] [--roi x,y,w,h] [--exclude x,y,w,h] [--min 1.2] [--out <new JSON>]');
}

function rectangle(value) {
  const fields = value.split(',');
  const [x, y, w, h] = fields.map(Number);
  if (fields.length !== 4 || fields.some(field => !field.trim()) ||
      ![x, y, w, h].every(Number.isFinite) || x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1 || y + h > 1) {
    throw new Error('Rectangles require normalized x,y,width,height within the picture');
  }
  return { x, y, w, h };
}

function shotRate(value) {
  if (!value || !/^\d+(?:\.\d+|\/\d+)?$/u.test(value)) {
    throw new Error('--fps is required with --shots. Use a number or fraction');
  }
  const [count, unit = 1] = value.split('/').map(Number);
  const rate = count / unit;
  if (!(rate > 0 && rate <= 240)) throw new Error('Invalid shot frame rate');
  return rate;
}

const min = Number(values.min);
if (!(min > 0 && Number.isFinite(min))) throw new Error('--min must be a positive number of seconds');
const rate = values.shots ? shotRate(values.fps) : 1;
const shots = values.shots ? JSON.parse(await readFile(values.shots, 'utf8')) :
  [{ key: 'full_video', start: 0, end: Infinity }];
if (!Array.isArray(shots) || !shots.length) throw new Error('--shots expects a nonempty JSON array');
if (values.shots && shots.some(({ key, start, end }, i) =>
  typeof key !== 'string' || !key.trim() || !Number.isInteger(start) || !Number.isInteger(end) ||
  start < 0 || end <= start || Boolean(i && start < shots[i - 1].end))) {
  throw new Error('Shots require a key and ascending, nonoverlapping integer start/end frames');
}

const width = 180, height = 320, sampleRate = 6, channelDelta = 28, changedFraction = .012;
const frameBytes = width * height * 3;
const roi = rectangle(values.roi);
const exclusions = (values.exclude ?? []).map(rectangle);
const offsets = [];
const contains = (area, x, y) => x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h;
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const px = (x + .5) / width, py = (y + .5) / height;
    if (contains(roi, px, py) && !exclusions.some(area => contains(area, px, py))) {
      offsets.push((y * width + x) * 3);
    }
  }
}
if (offsets.length < 100) throw new Error('The visible review region is too small');

const child = spawn(values.ffmpeg, ['-v', 'error', '-nostdin', '-i', resolve(values.video),
  '-map', '0:v:0', '-an', '-sn', '-dn', '-vf', 'setpts=PTS-STARTPTS,fps=6,scale=180:320:flags=area',
  '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
let diagnostics = '';
child.stderr.on('data', part => { diagnostics = (diagnostics + part).slice(-4000); });
const exited = once(child, 'exit');
exited.catch(() => {});
const candidates = [], longest = new Map(shots.map((shot, i) => [i, { shot: shot.key, seconds: 0 }]));
const frame = Buffer.allocUnsafe(frameBytes);
const anchor = Buffer.allocUnsafe(frameBytes);
const needed = Math.ceil(offsets.length * changedFraction);
const seconds = n => Math.round(n / sampleRate * 1000) / 1000;
let filled = 0, n = 0, shotIndex = 0, active = -1, start = 0;

function finish(end) {
  if (active < 0 || end <= start) return;
  const length = seconds(end - start);
  const interval = { shot: shots[active].key, start: seconds(start), end: seconds(end), seconds: length };
  if (length > longest.get(active).seconds) longest.set(active, interval);
  if (length >= min) candidates.push(interval);
}

function compare(index) {
  const time = index / sampleRate;
  while (shotIndex < shots.length && time >= shots[shotIndex].end / rate) shotIndex++;
  const next = shotIndex < shots.length && time >= shots[shotIndex].start / rate ? shotIndex : -1;
  if (next !== active) {
    finish(index - 1);
    active = next;
    start = index;
    if (active >= 0) frame.copy(anchor);
    return;
  }
  if (active < 0) return;
  let changed = 0;
  for (const i of offsets) {
    if (Math.abs(frame[i] - anchor[i]) > channelDelta || Math.abs(frame[i + 1] - anchor[i + 1]) > channelDelta ||
        Math.abs(frame[i + 2] - anchor[i + 2]) > channelDelta) {
      if (++changed >= needed) {
        finish(index - 1);
        start = index;
        frame.copy(anchor);
        break;
      }
    }
  }
}

try {
  for await (const chunk of child.stdout) {
    for (let offset = 0; offset < chunk.length;) {
      const bytes = Math.min(frameBytes - filled, chunk.length - offset);
      chunk.copy(frame, filled, offset, offset + bytes);
      filled += bytes;
      offset += bytes;
      if (filled === frameBytes) {
        compare(n++);
        filled = 0;
      }
    }
  }
  const [code] = await exited;
  if (code !== 0 || filled || !n) throw new Error(diagnostics || 'No complete frames decoded');
  finish(n - 1);
} finally {
  if (child.exitCode === null) { child.kill(); await exited.catch(() => {}); }
}

const report = {
  method: 'Low visual change between sampled frames and each run’s anchor. Review flags against speech and intended holds.',
  sample_fps: sampleRate, samples: n, channel_delta: channelDelta,
  changed_fraction: changedFraction, roi, exclusions, min_seconds: min,
  candidates: candidates.sort((a, b) => b.seconds - a.seconds || a.start - b.start),
  longest_by_shot: [...longest.values()],
};
const json = JSON.stringify(report, null, 2) + '\n';
if (values.out) await writeFile(values.out, json, { flag: 'wx' });
else process.stdout.write(json);
