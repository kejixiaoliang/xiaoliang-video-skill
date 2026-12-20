import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

export async function until(operation, timeout = 12000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = await operation();
    if (result) return result;
    await pause(100);
  }
  throw new Error('等待条件超时：' + String(operation).slice(0, 200));
}

export async function withChrome(operation, { webgl = false } = {}) {
  const executable = process.env.XIAOLIANG_CHROME || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync);
  if (!executable) throw new Error('Chrome/Edge 未找到，请设置 XIAOLIANG_CHROME。');
  const profile = await mkdtemp(join(tmpdir(), 'xlvs-chrome-'));
  const graphics = webgl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu', '--disable-gpu-compositing'];
  const browser = spawn(executable, ['--headless=new', ...graphics, '--no-sandbox', '--no-first-run', '--disable-background-networking',
    '--disable-component-update', '--disable-default-apps', '--disable-renderer-backgrounding',
    '--num-raster-threads=1', '--force-color-profile=srgb','--force-device-scale-factor=1',
    '--disable-features=Translate', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
  { windowsHide: true, stdio: ['ignore','ignore','pipe'] });
  let failure = '';
  browser.on('error', error => { failure += error.message; });
  browser.stderr.on('data', chunk => { failure = (failure + chunk.toString()).slice(-1500); });
  let socket;
  try {
    const port = await until(async () => {
      if (browser.exitCode !== null) throw new Error('Chrome 退出：' + failure);
      const data = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
      return Number(data.split(/\r?\n/u)[0]);
    });
    const targets = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json());
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await once(socket, 'open');
    const calls = new Map();
    let id = 0;
    socket.addEventListener('message', event => {
      const reply = JSON.parse(event.data);
      const call = calls.get(reply.id);
      if (!call) return;
      calls.delete(reply.id);
      if (reply.error) call.reject(new Error(reply.error.message));
      else call.resolve(reply.result);
    });
    socket.addEventListener('close', () => {
      for (const call of calls.values()) call.reject(new Error('Chrome 调试会话已关闭：' + failure));
      calls.clear();
    });
    function send(method, params = {}) {
      const sequence = ++id;
      return new Promise((resolve, reject) => {
        calls.set(sequence, { resolve, reject });
        socket.send(JSON.stringify({ id: sequence, method, params }));
      });
    }
    const run = async (expression, awaitPromise = true) => {
      const answer = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true });
      if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
      return answer.result.value;
    };
    return await operation({ send, run });
  } finally {
    socket?.close();
    if (browser.exitCode === null && browser.pid) {
      const stopped = once(browser, 'exit');
      browser.kill();
      await stopped;
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {});
  }
}
