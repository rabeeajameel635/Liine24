// Runs the room like the host does: files from public/, functions from api/, the same security headers.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const root = new URL('..', import.meta.url), mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
export async function serve(port = 0) {
  const { headers } = JSON.parse(await readFile(new URL('vercel.json', root)));
  const srv = createServer(async (req, res) => {
    const u = new URL(req.url, `http://localhost:${srv.address().port}`);
    for (const h of headers[0].headers) res.setHeader(h.key, h.value);
    const api = u.pathname.match(/^\/(?:higgs\/api\/(login|callback|feed|logout|upload|make|shows|folders|job|films|songs)|lines\/api\/(lines|crew|how|write|sound|sunoin|sunoback))$/);
    if (api) {
      const fn = (await import(`../api/${api[1] || api[2]}.js`))[req.method];
      if (!fn) { res.statusCode = 405; return res.end(); }
      if (Number(req.headers['content-length']) > 65536) { res.statusCode = 413; return res.end(); } // the same limit as lib/node.js
      const r = await fn(new Request(u, { method: req.method, headers: req.headers, body: req.method === 'POST' ? await (async () => { let b = ''; for await (const c of req) b += c; return b; })() : undefined }));
      res.statusCode = r.status; r.headers.forEach((v, k) => k !== 'set-cookie' && res.setHeader(k, v)); if (api[2] === 'how') res.removeHeader('x-frame-options'); res.setHeader('set-cookie', r.headers.getSetCookie());
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const [, room, rest] = u.pathname.match(/^\/(higgs|lines)\/?(.*)$/) || [], file = rest || 'index.html';
    if (file === 'song.js') { const { build } = await import('esbuild'), { songs } = await import('../src/bundle.js'); res.setHeader('content-type', mime.js); return res.end((await build({ ...songs(), write: false })).outputFiles[0].contents); }
    try { const b = await readFile(new URL(`${room === 'lines' ? 'lines' : 'public'}/${file}`, root)); res.setHeader('content-type', mime[file.split('.').pop()] || 'text/plain'); res.end(b); } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise(r => srv.listen(port, r));
  return { url: `http://localhost:${srv.address().port}`, close: () => srv.close() };
}
