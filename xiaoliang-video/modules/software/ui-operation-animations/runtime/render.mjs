import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until, withChrome } from './browser-driver.mjs';
import { projectPaths } from './project-paths.mjs';

const [mode, project, ffmpeg, filename] = process.argv.slice(2);
if (!['check', 'verify', 'render'].includes(mode) || (mode === 'render' && (!ffmpeg || !filename))) {
  throw new Error('用法：node render.mjs check|verify <项目 ID> 或 node render.mjs render <项目 ID> <ffmpeg.exe> <新文件名.mp4>');
}
if (filename && (filename !== basename(filename) || !/^[\w.-]+\.mp4$/iu.test(filename))) {
  throw new Error('请使用 .mp4 文件名，成片会写入项目的 exports 目录。');
}
const paths = projectPaths(project);
const sceneRoot = paths.source;
const checks = await import(new URL('review.mjs', paths.review));
const output = filename && fileURLToPath(new URL(filename, paths.exports));

const files = [
  ['/', new URL('index.html', sceneRoot), 'text/html'],
  ['/scene.css', new URL('scene.css', sceneRoot), 'text/css'],
  ['/mouse-clicks.wav', new URL('mouse-clicks.wav', sceneRoot), 'audio/wav'],
  ['/runtime/desktop.css', new URL('desktop.css', import.meta.url), 'text/css'],
  ['/runtime/vendor/gsap.min.js', new URL('vendor/gsap.min.js', import.meta.url), 'text/javascript'],
  ...(checks.assets ?? []).map(([file, type, source = file]) => [
    file.startsWith('/') ? file : `/${file}`, new URL(source, sceneRoot), type,
  ]),
];
const content = new Map(await Promise.all(files.map(async ([route, file, type]) => [
  route, { body: await readFile(file), type },
])));
const server = createServer((request, response) => {
  const file = content.get(request.url);
  if (!file) { response.writeHead(404).end(); return; }
  const type = file.type.startsWith('text/') ? `${file.type}; charset=utf-8` : file.type;
  response.writeHead(200, { 'Content-Type': type }).end(file.body);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');

const width = 1920;
const height = 1080;
const fps = 30;

try {
  await withChrome(async ({ send, run }) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
    const composition = await until(() => run(`(() => {
      const scene = document.querySelector('#scene');
      if (document.readyState !== 'complete' || !window.__timelines?.[scene?.dataset.compositionId]) return false;
      return { id: scene.dataset.compositionId, duration: Number(scene.dataset.duration) };
    })()`));
    const seek = seconds => run(`window.__timelines[${JSON.stringify(composition.id)}].time(${seconds}, false); true`);
    const screenshot = async (scale = 1) => {
      const image = await send('Page.captureScreenshot', {
        format: 'png', fromSurface: true, clip: { x: 0, y: 0, width, height, scale },
      });
      return Buffer.from(image.data, 'base64');
    };

    if (mode !== 'render') {
      const { samples, state } = checks;
      let last;
      for (const [name, seconds, expected] of samples) {
        await seek(seconds);
        assert.deepEqual(await run(state), expected, name);
        if (name === 'desktop') {
          assert.equal(await run("[...document.querySelectorAll('.click-ring')].every(ring => getComputedStyle(ring).opacity === '0')"), true);
        }
        const file = new URL(`review-${name}.png`, paths.review);
        const frame = await screenshot(0.5);
        if (mode === 'verify') {
          const archived = await readFile(file);
          if (!frame.equals(archived)) {
            const images = [frame, archived].map(image => `data:image/png;base64,${image.toString('base64')}`);
            const difference = await run(`(async () => {
              async function pixels(url) {
                const bitmap = await createImageBitmap(await (await fetch(url)).blob());
                const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
                const context = canvas.getContext('2d');
                context.drawImage(bitmap, 0, 0);
                return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
              }
              const [a, b] = await Promise.all(${JSON.stringify(images)}.map(pixels));
              if (a.length !== b.length) return { count: Infinity, maxDelta: Infinity };
              let count = 0;
              let maxDelta = 0;
              for (let i = 0; i < a.length; i += 4) {
                const delta = Math.max(
                  Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]),
                  Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3]),
                );
                if (delta) count++;
                maxDelta = Math.max(maxDelta, delta);
              }
              return { count, maxDelta };
            })()`);
            // Chrome can rasterize isolated antialiased edge pixels differently across sessions.
            assert.ok(difference.count <= 64 && difference.maxDelta <= 48,
              `${name} 与归档画面不同（${difference.count} 像素，最大通道差 ${difference.maxDelta}）`);
            console.log(`${name}：${difference.count} 个像素有抗锯齿差异`);
          }
        } else await writeFile(file, frame);
        last = frame;
      }
      await seek(1.1);
      await seek(samples.at(-1)[1]);
      assert.ok((await screenshot(0.5)).equals(last), '反向寻帧应恢复一致画面');
      console.log(`${samples.length} 个关键帧状态通过，反向寻帧像素一致`);
      return;
    }

    const encoder = spawn(ffmpeg, [
      '-hide_banner', '-loglevel', 'warning', '-nostdin', '-n',
      '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'png', '-i', 'pipe:0',
      '-i', fileURLToPath(new URL('mouse-clicks.wav', sceneRoot)),
      '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '128k',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
      '-movflags', '+faststart', output,
    ], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
    let encoderLog = '';
    let inputError;
    encoder.stderr.on('data', data => { encoderLog += data; });
    encoder.stdin.on('error', error => { inputError = error; });
    const closed = once(encoder, 'close');
    closed.catch(() => {});
    try {
      const frames = Math.round(composition.duration * fps);
      for (let frame = 0; frame < frames; frame++) {
        if (inputError || encoder.exitCode !== null) throw new Error(encoderLog || String(inputError));
        await seek(frame / fps);
        const image = await screenshot();
        await new Promise((resolve, reject) => encoder.stdin.write(image, error => {
          if (error) reject(error);
          else resolve();
        }));
        if ((frame + 1) % 60 === 0 || frame + 1 === frames) console.log(`渲染 ${frame + 1}/${frames} 帧`);
      }
      encoder.stdin.end();
      const [code] = await closed;
      if (code !== 0) throw new Error(encoderLog || `FFmpeg 退出码 ${code}`);
    } catch (error) {
      encoder.kill();
      throw error;
    }
  });
} finally {
  await new Promise(resolve => server.close(resolve));
}
