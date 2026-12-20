import { readFile, writeFile } from 'node:fs/promises';
import { projectPaths } from './project-paths.mjs';

const { source: sceneRoot } = projectPaths(process.argv[2]);
const html = await readFile(new URL('index.html', sceneRoot), 'utf8');
const timing = html.match(/<script id="click-timing" type="application\/json">([^<]+)<\/script>/u);
const durationMatch = html.match(/id="scene"[^>]+data-duration="([\d.]+)"/u);
if (!timing || !durationMatch) throw new Error('找不到动画时长或鼠标点击时间');

const times = Object.values(JSON.parse(timing[1]));
const duration = Number(durationMatch[1]);
const rate = 48000;
const sampleCount = Math.round(duration * rate);
const samples = new Float32Array(sampleCount);
const variation = [1, 0.91, 0.97, 0.92];

for (const [index, time] of times.entries()) {
  const at = Math.round(time * rate);
  let seed = 10841 + index * 19;
  let low = 0;
  const strength = variation[index % variation.length];
  for (let i = 0; i < 0.068 * rate && at + i < sampleCount; i++) {
    const seconds = i / rate;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += 0.27 * (noise - low);
    const attack = Math.min(1, seconds / 0.00055);
    const body = Math.sin(2 * Math.PI * 980 * seconds) * Math.exp(-seconds / 0.004);
    const press = (noise - low) * Math.exp(-seconds / 0.0034) * 0.33 + body * 0.16;
    const releaseTime = Math.max(0, seconds - 0.029 - index * 0.001);
    const release = low * Math.min(1, releaseTime / 0.0008) * Math.exp(-releaseTime / 0.0028) * 0.15;
    samples[at + i] += strength * (attack * press + release);
  }
}

const wav = Buffer.alloc(44 + samples.length * 2);
wav.write('RIFF', 0);
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); // PCM
wav.writeUInt16LE(1, 22); // Mono
wav.writeUInt32LE(rate, 24);
wav.writeUInt32LE(rate * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(wav.length - 44, 40);
for (const [i, sample] of samples.entries()) {
  wav.writeInt16LE(Math.round(sample * 32767), 44 + 2 * i);
}

await writeFile(new URL('mouse-clicks.wav', sceneRoot), wav);
console.log(`已生成 ${times.length} 次鼠标点击音：${times.map(time => `${time.toFixed(2)}s`).join('、')}`);
