import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function startPreview() {
  const files = [['/', 'preview.html', 'text/html'], ['/preview.mjs', 'preview.mjs', 'text/javascript'],
    ['/panel.mjs', 'panel.mjs', 'text/javascript'], ['/style_profile.json', 'style_profile.json', 'application/json']];
  const routes = new Map(await Promise.all(files.map(async ([url, filename, mime]) =>
    [url, { mime, data: await readFile(new URL(filename, import.meta.url)) }])));
  const server = createServer((req, res) => {
    const file = routes.get(new URL(req.url, 'http://127.0.0.1').pathname);
    if (!file) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': file.mime + '; charset=utf-8',
      'Content-Security-Policy': "default-src 'self'; style-src 'unsafe-inline'; connect-src 'self'" });
    res.end(file.data);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(done => server.close(done)) };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  console.log((await startPreview()).url);
}
