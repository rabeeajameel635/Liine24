// Packs the room for Vercel (Build Output API), so it can be deployed without a Git connection.
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
const out = '.vercel/output', conf = JSON.parse(await readFile('vercel.json'));
await rm(out, { recursive: true, force: true });
await cp('public', `${out}/static/higgs`, { recursive: true });
await cp('lines', `${out}/static/lines`, { recursive: true });
const rooms = { higgs: ['login', 'callback', 'feed', 'logout', 'upload', 'make', 'shows', 'folders'], lines: ['lines', 'crew', 'how', 'sound', 'sunoin', 'sunoback'] };
for (const [room, name] of Object.entries(rooms).flatMap(([r, l]) => l.map(n => [r, n]))) {
  const dir = `${out}/functions/${room}/api/${name}.func`;
  await mkdir(dir, { recursive: true });
  await build({
    stdin: { contents: `import * as route from './api/${name}.js'; import { node } from './lib/node.js'; export default node(route);`, resolveDir: '.' },
    bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: `${dir}/index.mjs`,
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
  await writeFile(`${dir}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: name === 'crew' ? 300 : 60 }));
}
const { sizes, minimumCacheTTL, formats, remotePatterns } = conf.images;
const exact = s => `^${s.replace(/[.]/g, '\\.')}$`;
await writeFile(`${out}/config.json`, JSON.stringify({
  version: 3,
  images: { sizes, domains: [], minimumCacheTTL, formats, remotePatterns: remotePatterns.map(p => ({ protocol: p.protocol, hostname: exact(p.hostname), pathname: '^/.*$' })) },
  routes: [{ src: '^/(?!lines/api/how).*$', headers: Object.fromEntries(conf.headers[0].headers.map(h => [h.key, h.value])), continue: true }, { src: '^/$', status: 307, headers: { location: 'https://liine24.com/higgs' } }, { src: '^/higgs/?$', dest: '/higgs/index.html' }, { src: '^/lines/?$', dest: '/lines/index.html' }, { handle: 'filesystem' }],
}));
