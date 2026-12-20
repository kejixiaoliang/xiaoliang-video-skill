import { createInterface } from 'node:readline';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  ffmpeg: { type: 'string' }, video: { type: 'string' }, shots: { type: 'string' }, fps: { type: 'string' },
  timecodes: {type:'string'},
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
const boundaries=values.timecodes?JSON.parse(await readFile(values.timecodes,'utf8')):null;
if(values.timecodes&&(!values.shots||values.fps||!Array.isArray(boundaries)||boundaries.length<2||boundaries[0]!==0||
    boundaries.some((x,i)=>!Number.isFinite(x)||(i&&x<=boundaries[i-1]))))
  throw Error('--timecodes requires increasing frame boundaries in seconds from zero, including EOF, without --fps');
const rate = values.shots&&!boundaries ? shotRate(values.fps) : 1;
const shots = values.shots ? JSON.parse(await readFile(values.shots, 'utf8')) :
  [{ key: 'full_video', start: 0, end: Infinity }];
if (!Array.isArray(shots) || !shots.length) throw new Error('--shots expects a nonempty JSON array');
if (values.shots && shots.some(({ key, start, end }, i) =>
  typeof key !== 'string' || !key.trim() || !Number.isInteger(start) || !Number.isInteger(end) ||
  start < 0 || end <= start || Boolean(i && start < shots[i - 1].end))) {
  throw new Error('Shots require a key and ascending, nonoverlapping integer start/end frames');
}

if(new Set(shots.map(s=>s.key.trim())).size!==shots.length)throw Error('Duplicate shot key');
for(const shot of shots){
  if(boundaries&&shot.end>=boundaries.length)throw Error('Missing frame boundary '+shot.end);
  shot.start=boundaries?boundaries[shot.start]:shot.start/rate;
  shot.end=boundaries?boundaries[shot.end]:shot.end/rate;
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

const child = spawn(values.ffmpeg, ['-v', 'info', '-hide_banner','-nostats','-xerror','-nostdin', '-i', resolve(values.video),
  '-map', '0:v:0', '-an', '-sn', '-dn', '-vf', 'showinfo=checksum=0,setpts=PTS-STARTPTS,fps=6:round=up,scale=180:320:flags=area',
  '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
let diagnostics = '';
let base,origin,previous=0,videoEnd=0,estimated=false;
createInterface({input:child.stderr}).on('line',line=>{
  const config=line.match(/showinfo.*config in time_base:\s*(\d+)\/(\d+)/);
  if(config)base=Number(config[1])/Number(config[2]);
  const timing=line.match(/showinfo.*\bpts:\s*(-?\d+).*?\bduration:\s*(\d+)/);
  if(timing&&base){
    origin??=Number(timing[1]);
    const pts=(Number(timing[1])-origin)*base,duration=Number(timing[2])*base;
    estimated=!duration;
    videoEnd=pts+(duration||pts-previous||1/sampleRate);
    previous=pts;
  }else if(!line.includes('showinfo'))diagnostics=(diagnostics+line+'\n').slice(-4000);
});
const exited = once(child, 'close');
exited.catch(() => {});
const runs=[],counts=shots.map(()=>0);
const frame = Buffer.allocUnsafe(frameBytes);
const anchor = Buffer.allocUnsafe(frameBytes);
const needed = Math.ceil(offsets.length * changedFraction);
const round=n=>Math.round(n*1e6)/1e6;
let filled = 0, n = 0, shotIndex = 0, active = -1, start = 0;

function finish(end) {
  if (active < 0 || end <= start) return;
  runs.push({index:active,start,end});
}

function compare(index) {
  const time = index / sampleRate;
  while (shotIndex < shots.length && time >= shots[shotIndex].end) shotIndex++;
  const next = shotIndex < shots.length && time >= shots[shotIndex].start ? shotIndex : -1;
  if(next>=0)counts[next]++;
  if (next !== active) {
    finish(index);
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
        finish(index);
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
  if(!(videoEnd>0))throw Error('Cannot read video frame timestamps and duration from FFmpeg showinfo');
  finish(n);
} finally {
  if (child.exitCode === null) { child.kill(); await exited.catch(() => {}); }
}

// Each sample covers [t, t+1/6). Never carry a hold across a cut or the end of the video.
const candidates=[],lengths=shots.map(()=>0);
const longest=shots.map(({key,start,end},i)=>({
  shot:key,seconds:0,observed_seconds:0,samples:counts[i],
  status:start>=videoEnd-1e-9?'out_of_range':!counts[i]?'no_samples':
    values.shots&&end>videoEnd+1e-9?'partially_out_of_range':'ok'
}));
for(const {index,start,end} of runs){
  const from=start/sampleRate,to=Math.min(end/sampleRate,videoEnd,shots[index].end);
  const length=to-from;
  if(length<=0)continue;
  const interval={shot:shots[index].key,start:round(from),end:round(to),seconds:round(length),
    observed_seconds:round((end-start-1)/sampleRate)};
  if(length>lengths[index]){
    lengths[index]=length;
    Object.assign(longest[index],interval);
  }
  if(length+1e-9>=min)candidates.push(interval);
}
const report = {
  video_seconds:round(videoEnd),estimated_eof:estimated,coverage:'[start,end)',
  method: 'Low visual change between sampled frames and each run’s anchor. Review flags against speech and intended holds.',
  sample_fps: sampleRate, samples: n, channel_delta: channelDelta,
  changed_fraction: changedFraction, roi, exclusions, min_seconds: min,
  candidates: candidates.sort((a, b) => b.seconds - a.seconds || a.start - b.start),
  longest_by_shot: longest,
};
const json = JSON.stringify(report, null, 2) + '\n';
if (values.out) await writeFile(values.out, json, { flag: 'wx' });
else process.stdout.write(json);
