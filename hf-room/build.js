// Packs the room for Vercel (Build Output API), so it can be deployed without a Git connection.
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
const out = '.vercel/output', conf = JSON.parse(await readFile('vercel.json'));
await rm(out, { recursive: true, force: true });
await cp('public', `${out}/static`, { recursive: true });
for (const name of ['login', 'callback', 'feed', 'logout']) {
  const dir = `${out}/functions/api/${name}.func`;
  await mkdir(dir, { recursive: true });
  await build({
    stdin: { contents: `import * as route from './api/${name}.js'; import { node } from './lib/node.js'; export default node(route);`, resolveDir: '.' },
    bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: `${dir}/index.mjs`,
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
  await writeFile(`${dir}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 30 }));
}
const { sizes, minimumCacheTTL, formats, remotePatterns } = conf.images;
const exact = s => `^${s.replace(/[.]/g, '\\.')}$`;
await writeFile(`${out}/config.json`, JSON.stringify({
  version: 3,
  images: { sizes, domains: [], minimumCacheTTL, formats, remotePatterns: remotePatterns.map(p => ({ protocol: p.protocol, hostname: exact(p.hostname), pathname: '^/.*$' })) },
  routes: [{ src: '/(.*)', headers: Object.fromEntries(conf.headers[0].headers.map(h => [h.key, h.value])), continue: true }, { handle: 'filesystem' }],
}));
