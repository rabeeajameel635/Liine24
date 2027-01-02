// Packs the room for Vercel (Build Output API), so it can be deployed without a Git connection.
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { songs } from './src/bundle.js';
const out = '.vercel/output', conf = JSON.parse(await readFile('vercel.json'));
await rm(out, { recursive: true, force: true });
await cp('public', `${out}/static/higgs`, { recursive: true });
await build(songs(`${out}/static/higgs/song.js`));
await cp('lines', `${out}/static/lines`, { recursive: true });
// Each page asks for one script and one stylesheet: right after a deploy the host turned away some of a burst of small files, and one missing file left the page empty.
const higgs = { name: 'higgs', setup: b => b.onResolve({ filter: /^\/higgs\// }, a => ({ path: resolve('public', a.path.slice(7)) })) };
for (const [dir, room, main] of [['public', 'higgs', 'room.js'], ['lines', 'lines', 'lines.js']]) {
  await build({ entryPoints: [`${dir}/${main}`], bundle: true, format: 'esm', target: 'safari16.4', charset: 'utf8', minify: true, external: ['./song.js'], plugins: [higgs], outfile: `${out}/static/${room}/page.js` });
  let html = await readFile(`${dir}/index.html`, 'utf8'); const link = /<link rel="stylesheet" href="([^"]+)">\n/g;
  const css = await Promise.all([...html.matchAll(link)].map(m => readFile(m[1].replace(/^\/higgs\//, 'public/').replace(/^\/lines\//, 'lines/'), 'utf8')));
  await writeFile(`${out}/static/${room}/page.css`, css.join('\n'));
  let first = true; html = html.replace(link, () => first ? (first = false, `<link rel="stylesheet" href="/${room}/page.css">\n`) : '').replace(`/${room}/${main}`, `/${room}/page.js`);
  await writeFile(`${out}/static/${room}/index.html`, html);
}
const rooms = { higgs: ['login', 'callback', 'feed', 'logout', 'upload', 'make', 'shows', 'folders', 'job', 'films', 'songs'], lines: ['lines', 'crew', 'how', 'write', 'sound', 'sunoin', 'sunoback'] };
// The host counts functions, so each room is one function and every address in it is a link to that one.
for (const [room, names] of Object.entries(rooms)) {
  const base = `${out}/functions/${room}/api`, dir = `${base}/${names[0]}.func`;
  await mkdir(dir, { recursive: true });
  await build({
    stdin: { contents: `${names.map(n => `import * as ${n} from './api/${n}.js';`).join('')} import { node } from './lib/node.js'; const at = { ${names.map(n => `${n}: node(${n})`).join(', ')} }; export default (req, res) => { const n = req.url.split('?')[0].split('/').pop(); if (Object.hasOwn(at, n)) return at[n](req, res); res.statusCode = 404; res.end(); };`, resolveDir: '.' },
    bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: `${dir}/index.mjs`,
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
  await writeFile(`${dir}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: room === 'lines' ? 300 : 60 }));
  for (const n of names.slice(1)) await symlink(`${names[0]}.func`, `${base}/${n}.func`);
}
const { sizes, minimumCacheTTL, formats, remotePatterns } = conf.images;
const exact = s => `^${s.replace(/[.]/g, '\\.')}$`;
await writeFile(`${out}/config.json`, JSON.stringify({
  version: 3,
  images: { sizes, domains: [], minimumCacheTTL, formats, remotePatterns: remotePatterns.map(p => ({ protocol: p.protocol, hostname: exact(p.hostname), pathname: '^/.*$' })) },
  routes: [{ src: '^/(?!lines/api/how).*$', headers: Object.fromEntries(conf.headers[0].headers.map(h => [h.key, h.value])), continue: true }, { src: '^/$', status: 307, headers: { location: 'https://liine24.com/higgs' } }, { src: '^/higgs/?$', dest: '/higgs/index.html' }, { src: '^/lines/?$', dest: '/lines/index.html' }, { handle: 'filesystem' }],
}));
