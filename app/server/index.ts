// غرفة الإخراج — local server. Run: node server/index.ts (Node 24+ strips TypeScript types natively).
import './bin.ts';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { openDb, NotApprovedError } from './db.ts';
import { libraryRoutes } from './library.ts';
import { characterRoutes, seedDonia, pieceRoutes } from './characters.ts';
import { songRoutes, seedIatw, TOOLS, analyzeSong } from './songs.ts';
import { setupRoutes } from './setup.ts';
import { connectionRoutes } from './connections.ts';
import { inspirationRoutes } from './inspiration.ts';
import { refRoutes } from './refs.ts';
import { qcRoutes } from './qc.ts';
import { timelineRoutes, seedTimelineV44 } from './timeline.ts';
import { initSecrets } from './secrets.ts';
import { takeRoutes, migrateTakes } from './takes.ts';
import { lensRoutes } from './lens.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataDir = process.env.GHORFA_DATA ?? join(homedir(), 'Library', 'Application Support', 'Ghorfa');
const db = openDb(join(dataDir, 'ghorfa.sqlite'));
migrateTakes(db); // before the watcher and the timeline link look at takes
const PORT = Number(process.env.PORT ?? 4317);
const HOST = process.env.HOST ?? '127.0.0.1'; // LAN access for the phone PWA comes later, opt-in

const app = Fastify({ logger: false });

// The server has no login, so only this Mac's own pages may use it: a foreign Host (DNS rebinding) or a write from another site's page is refused.
const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]']);
const hostOf = (url: string) => { try { return new URL(url).hostname; } catch { return ''; } };
app.addHook('onRequest', async (req, reply) => {
  const refuse = () => reply.code(403).send({ what: 'الطلب جاي من موقع تاني', fix: `افتح البرنامج من http://127.0.0.1:${PORT}` });
  if (LOCAL.has(HOST) && !LOCAL.has(hostOf(`http://${req.headers.host}`))) return refuse();
  const origin = req.headers.origin;
  if (origin && req.method !== 'GET' && req.method !== 'HEAD' && !LOCAL.has(hostOf(origin)) && hostOf(origin) !== hostOf(`http://${req.headers.host}`)) return refuse();
});

app.setErrorHandler((err, _req, reply) => {
  if (err instanceof NotApprovedError) return reply.code(409).send({ what: err.message, fix: 'افتح الورقة ودوس «اعتمد».' });
  const status = (err as { statusCode?: number }).statusCode;
  if (status && status >= 400 && status < 500) return reply.code(status).send({ what: 'الطلب مش مظبوط', detail: (err as Error).message });
  reply.code(500).send({ what: 'حصل خطأ في السيرفر', fix: 'جرّب تاني. لو اتكرر، ابعت السطر ده للمساعد.', detail: err instanceof Error ? err.message : String(err) });
});

await libraryRoutes(app, db, dataDir);
seedDonia(db);
await characterRoutes(app, db);
await pieceRoutes(app, db, dataDir);
await songRoutes(app, db, dataDir);
initSecrets(dataDir);
await connectionRoutes(app, db, dataDir, PORT);
await inspirationRoutes(app, db, dataDir, root);
await refRoutes(app, db, TOOLS);
await qcRoutes(app, db, dataDir);
await setupRoutes(app, db, dataDir, root, PORT, id => analyzeSong(id));
await seedIatw(db, join(root, '..'));
await timelineRoutes(app, db);
await seedTimelineV44(db, join(root, '..', 'projects', 'i-am-the-world', 'timeline_v44.json'));
await takeRoutes(app, db, TOOLS);
await lensRoutes(app, db, join(root, '..', 'projects', 'i-am-the-world', 'studies'));

app.get('/api/health', async () => ({ ok: true, version: '0.1.0' }));

app.get('/api/bootstrap', async () => {
  const brands = db.prepare('SELECT id, name, line FROM brand ORDER BY name').all();
  const projects = db.prepare(`SELECT p.id, p.title, p.brand_id, b.name AS brand, b.line FROM project p JOIN brand b ON b.id = p.brand_id ORDER BY p.created_at`).all();
  const count = (t: string) => (db.prepare(`SELECT count(*) AS n FROM ${t}`).get() as { n: number }).n;
  return { brands, projects, counts: { assets: (db.prepare('SELECT count(*) AS n FROM asset WHERE test = 0').get() as { n: number }).n, characters: count('character'), songs: count('song'), jobs: count('job') } };
});

const dist = join(root, 'web', 'dist');
if (existsSync(dist)) {
  await app.register(fastifyStatic, { root: dist });
  app.setNotFoundHandler((req, reply) => req.url.startsWith('/api/') ? reply.code(404).send({ what: 'مش موجود' }) : reply.sendFile('index.html'));
}

await app.listen({ port: PORT, host: HOST });
console.log(`غرفة الإخراج → http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
