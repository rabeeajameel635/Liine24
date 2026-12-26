import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT, exportJWK, generateKeyPair, createLocalJWKSet } from 'jose';
import { mockHiggsfield } from './mock.js';
const m = await mockHiggsfield(); process.env.HIGGSFIELD_MCP_URL = process.env.SUNO_MCP_URL = m.url;
const { serve } = await import('./serve.js'), { setTalk, whyNot } = await import('../lib/crew.js'), { letIn } = await import('../lib/pass.js'), { toRequest } = await import('../lib/ask.js'), { clipPrompt, flowPrompts, inspect, left, stage } = await import('../lines/plan.js');
const s = await serve(); after(() => { s.close(); m.close(); });
const post = async (p, b, o = s.url) => { const r = await fetch(s.url + p, { method: 'POST', headers: { origin: o }, body: JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
const one = async id => (await (await fetch(`${s.url}/lines/api/lines?id=${id}`)).json()).edition;
const settle = async id => { for (let i = 0; i < 60; i++) { const e = await one(id); if (e.job?.state !== 'working') return e; await new Promise(r => setTimeout(r, 20)); } throw new Error('stuck'); };
const item = i => ({ head: `HEAD ${i}`, fact: 'FACT', tryit: 'x.com', source: 'X', link: 'https://x.com/a', date: 'Dec 26, 2026', say: 'You can.' });
const shot = { verdict: 'ok', why: 'مؤكد', ...item(1), scene: 'Still water', event: 'It rings', sound: 'a hum', camera: 'Rises.' };
const PAGE = '<!doctype html><html><body><script>window.seek = function(t){};seek(0)</script></body></html>';
const media = { id: '00000000-0000-4000-8000-000000000001', url: 'https://d8j0ntlcm91z4.cloudfront.net/u/a.mp4' };

test('an edition goes from news to the final approval, and no gate can be skipped', async () => {
  const asked = []; setTalk(async a => { asked.push(a.who); return a.who === 'grok' ? `Here: ${JSON.stringify({ items: [1, 2, 3, 4].map(item) })}` : a.who === 'claude' ? JSON.stringify({ n1: shot, n2: shot, n3: { ...shot, verdict: 'weak', fact: '' }, n4: shot }) : '```html\n' + PAGE + '\n```'; });
  const { edition: e } = await post('/lines/api/lines', { op: 'new', slot: 'am', day: '20261226' }); assert.equal(e.n, 1); assert.equal(e.how.idea, 'four-questions'); assert.equal(stage(e), 'news'); assert.equal(left(e), 6);
  assert.equal((await post('/lines/api/lines', { op: 'ok', gate: 'news', id: e.id })).status, 400);
  assert.equal((await post('/lines/api/crew', { id: e.id, job: 'design' })).why, 'gate');
  assert.equal((await post('/lines/api/crew', { id: e.id, job: 'news' })).status, 202); let d = await settle(e.id); assert.equal(stage(d), 'check'); assert.equal(d.parts.n2.head, 'HEAD 2');
  await post('/lines/api/crew', { id: e.id, job: 'check' }); d = await settle(e.id); assert.equal(stage(d), 'gate1'); assert.equal(d.parts.n3.fact, ''); assert.equal(d.parts.n3.check.verdict, 'weak');
  await post('/lines/api/lines', { op: 'ok', gate: 'news', id: e.id }); assert.equal(stage(await one(e.id)), 'shots'); assert.equal(left(await one(e.id)), 3); const two = flowPrompts(d); assert.equal(two.length, 2); assert.ok(two[0].includes('LIGHT LINES') && two[0].includes(`01 ${d.parts.n1.head}`) && two[0].includes(`02 ${d.parts.n2.head}`)); assert.match(two[1], /HOW\?/); assert.equal(flowPrompts(e), null);
  d = (await post('/lines/api/lines', { op: 'part', id: e.id, part: 'n1', set: { head: 'NEW HEAD' } })).edition; assert.equal(stage(d), 'gate1'); assert.equal(d.parts.n1.check.verdict, 'edited');
  await post('/lines/api/lines', { op: 'ok', gate: 'news', id: e.id });
  await Promise.all(['n1', 'n2', 'n3', 'n4'].map(part => post('/lines/api/lines', { op: 'part', id: e.id, part, set: { clip: media, ask: null } })));
  d = await one(e.id); assert.equal(stage(d), 'design'); assert.ok(d.ok.news); // four writes at once, none lost
  assert.equal((await post('/lines/api/lines', { op: 'ok', gate: 'final', id: e.id })).status, 400);
  await post('/lines/api/crew', { id: e.id, job: 'design' }); d = await settle(e.id); assert.equal(stage(d), 'gate2'); assert.equal(d.how.html, true);
  const how = await fetch(`${s.url}/lines/api/how?id=${e.id}`); assert.match(how.headers.get('content-security-policy'), /^sandbox allow-scripts; default-src 'none'/); assert.match(await how.text(), /how-ready/);
  await post('/lines/api/lines', { op: 'ok', gate: 'final', id: e.id }); assert.equal(stage(await one(e.id)), 'publish'); assert.equal(left(await one(e.id)), 0); assert.deepEqual(asked, ['grok', 'claude', 'gpt']);
});
test('one press runs once, and a failure leaves the card as it was', async () => {
  const { edition: e } = await post('/lines/api/lines', { op: 'new', slot: 'pm', day: '20261226' }); assert.equal(e.n, 2); assert.equal(e.how.idea, 'one-light');
  let n = 0; setTalk(async () => { n++; await new Promise(r => setTimeout(r, 60)); throw Object.assign(new Error('Insufficient credits'), { statusCode: 402 }); });
  const two = await Promise.all([1, 2].map(() => post('/lines/api/crew', { id: e.id, job: 'news' }))); assert.deepEqual(two.map(r => r.status).sort(), [202, 409]);
  const d = await settle(e.id); assert.equal(n, 1); assert.equal(d.job.why, 'credit'); assert.deepEqual(d.parts.n1, {});
  setTalk(async () => 'sorry'); await post('/lines/api/crew', { id: e.id, job: 'news' }); assert.equal((await settle(e.id)).job.why, 'answer'); assert.equal(whyNot({ message: 'TimeoutError' }), 'slow');
});
test('a muted tool gets no work, and the inspection finds what is missing', async () => {
  const { edition: e } = await post('/lines/api/lines', { op: 'new', slot: 'am', day: '20261228' }); await post('/lines/api/lines', { op: 'mute', who: 'grok', off: true });
  let n = 0; setTalk(async () => { n++; return '{}'; }); assert.equal((await post('/lines/api/crew', { id: e.id, job: 'news' })).status, 423); assert.equal(n, 0);
  assert.equal((await post('/lines/api/lines', { op: 'mute', who: 'constructor', off: true })).status, 400); assert.equal((await post('/lines/api/lines', { op: 'mute', who: 'grok', off: false })).show.off.grok, false);
  const p = { ...item(1), check: { verdict: 'ok' }, clip: media }, ep = { parts: { n1: p, n2: { ...p, head: 'B' }, n3: { ...p, head: 'C', check: { verdict: 'weak' } }, n4: { ...p, head: 'D', say: 'w '.repeat(20) } }, how: {} };
  const bad = inspect(ep, { intro: {} }, { [media.url]: 8.0 }).filter(x => x.state === 'bad').map(x => x.text).join('|'); assert.match(bad, /خبر 4: الجملة أطول/); assert.match(bad, /خبر 4: اللقطة 8\.0/); assert.match(bad, /المقدمة/); assert.ok(!/خبر [123]/.test(bad));
});
test('foreign pages, odd fields and foreign files are refused', async () => {
  const { edition: e } = await post('/lines/api/lines', { op: 'new', slot: 'pm', day: '20261227' });
  assert.equal((await post('/lines/api/lines', { op: 'delete', id: e.id }, 'https://evil.example')).status, 403); assert.equal((await post('/lines/api/crew', { id: e.id, job: 'news' }, 'https://evil.example')).status, 403);
  for (const set of [{ clip: { ...media, url: 'https://evil.example/a.mp4' } }, { link: 'javascript:alert(1)' }, { __proto__x: 'a' }, { check: 'ok' }]) assert.equal((await post('/lines/api/lines', { op: 'part', id: e.id, part: 'n1', set })).status, 400);
  assert.equal((await fetch(`${s.url}/lines/api/lines?id=../show`)).status, 404); assert.equal((await post('/lines/api/lines', { op: 'delete', id: e.id })).ok, true); assert.equal((await fetch(`${s.url}/lines/api/lines?id=${e.id}`)).status, 404);
});
test('only the locked site can sign a request in', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256'), other = await generateKeyPair('RS256'), keysFor = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: 'k', alg: 'RS256' }] }), iss = 'https://oidc.vercel.com/team';
  const good = { project_id: 'prj_YejX0NEN44FRYYf7AfBtlNtkpFaZ', owner_id: 'team_8C9emOoYT2n7YkITNWY8VYF6', environment: 'production' };
  const ask = async (c, { key = privateKey, issuer = iss, exp = '1h' } = {}) => letIn(new Request('https://x', { headers: { 'x-liine-pass': await new SignJWT(c).setProtectedHeader({ alg: 'RS256', kid: 'k' }).setIssuer(issuer).setIssuedAt().setExpirationTime(exp).sign(key) } }), { keysFor, always: true });
  assert.equal(await ask(good), true);
  for (const [c, o] of [[{ ...good, project_id: 'prj_other' }], [{ ...good, owner_id: 'team_x' }], [{ ...good, environment: 'preview' }], [good, { key: other.privateKey }], [good, { issuer: 'https://evil.example' }], [good, { exp: '-1h' }]]) assert.equal(await ask(c, o), false);
  assert.equal(await letIn(new Request('https://x'), { always: true }), false);
});
test('Meta and Google requests are shaped the way Higgsfield takes them', () => {
  const id = media.id, base = { prompt: 'x', look: {}, frames: [], clip: [], ratio: '9:16', audio: false };
  assert.deepEqual(toRequest({ ...base, tool: 'image', model: 'muse_image_2_0', refs: [id], res: '2k' }).params.medias, [{ value: id, role: 'image_references' }]);
  const v = b => toRequest({ ...base, tool: 'video', model: 'gemini_omni_flash_1_2', refs: [], res: '720p', sec: 8, ...b }).params;
  assert.equal(v().mode, 'text-to-video'); assert.equal(v({ refs: [id, id] }).mode, 'reference-to-video'); assert.equal(v({ frames: [id] }).mode, 'image-to-video'); assert.ok(!('generate_audio' in v())); assert.throws(() => v({ refs: [id], sec: 12 }));
  assert.ok(clipPrompt('n4', { ...shot, scene: 'a'.repeat(400), event: 'b'.repeat(500), sound: 'c'.repeat(200), camera: 'd'.repeat(300) }).length < 4000);
});
test('folders keep files, and the shows come only from Higgsfield', async () => {
  const f = b => post('/higgs/api/folders', b); let d = await f({ op: 'new', name: 'دنيا' }); const id = d.list[0].id, item = { ...media, type: 'video', at: 5 };
  assert.equal((await f({ op: 'new', name: 'دنيا' })).why, 'same'); await f({ op: 'add', id, item }); d = await f({ op: 'add', id, item }); assert.equal(d.list[0].items.length, 1);
  assert.equal((await f({ op: 'add', id, item: { ...item, id: media.id.replace('1', '2'), url: 'https://evil.example/a' } })).status, 400); assert.equal((await f({ op: 'drop', id, item: media.id })).list[0].items.length, 0); assert.equal((await f({ op: 'delete', id })).list.length, 0);
  assert.equal((await post('/higgs/api/folders', { op: 'new', name: 'x' }, 'https://evil.example')).status, 403);
  const jar = r => r.headers.getSetCookie().map(c => c.split(';')[0]).join('; '), go = (u, cookie = '') => fetch(u, { redirect: 'manual', headers: { cookie } });
  const a = await go(`${s.url}/higgs/api/login`), b = await go(a.headers.get('location')), c = await go(b.headers.get('location'), jar(a)), r = await (await go(`${s.url}/higgs/api/shows`, jar(c))).json();
  assert.equal(r.items.length, 1); assert.equal(r.items[0].name, 'Floating fall'); assert.equal(r.next, '24'); await fetch(`${s.url}/higgs/api/logout`, { method: 'POST', headers: { origin: s.url } }); assert.equal((await go(`${s.url}/higgs/api/shows`)).status, 401);
});
test('Suno signs in on its own, and one press makes one request', async () => {
  const jar = r => r.headers.getSetCookie().map(c => c.split(';')[0]).join('; '), go = (u, cookie = '', o = {}) => fetch(u, { redirect: 'manual', ...o, headers: { cookie, origin: s.url } }), P = `${s.url}/lines/api/sound`;
  assert.equal((await go(P)).status, 401); const a = await go(`${s.url}/lines/api/sunoin`), b = await go(a.headers.get('location')), c = await go(b.headers.get('location'), jar(a)), k = jar(c); assert.match(c.headers.get('location'), /suno=yes/); assert.equal(k, '');
  assert.equal((await (await go(P, k)).json()).credits, 900); assert.equal((await go(`${s.url}/higgs/api/feed`, k)).status, 401); // one sign-in never opens the other house
  const { edition: e } = await post('/lines/api/lines', { op: 'new', slot: 'am', day: '20261229' }), ask = async x => (await go(P, k, { method: 'POST', body: JSON.stringify({ id: e.id, ...x }) })).json(), before = m.st.sent.length;
  const d = await ask({ op: 'make', prompt: 'calm pulse', press: media.id }); assert.equal(d.songs.length, 2); assert.equal(m.st.sent.length, before + 1); assert.deepEqual(m.st.sent.at(-1), { description: 'calm pulse', instrumental: true, duration: 66, idempotency_key: media.id });
  const f = await ask({ op: 'check' }); assert.equal(f.songs[0].title, 'Silver Line'); assert.equal((await ask({ op: 'choose', song: f.songs[1].id })).music.id, f.songs[1].id); assert.equal((await ask({ op: 'choose', song: 'x' })).error, 'bad');
});
test('an edition can carry its own two Flow prompts, and a changed fact drops them', async () => {
  const { edition: e } = await post('/lines/api/lines', { op: 'new', slot: 'pm', day: '20261229' });
  assert.equal((await post('/lines/api/lines', { op: 'write', id: e.id, parts: {}, flow: ['one'] })).status, 400);
  const d = (await post('/lines/api/lines', { op: 'write', id: e.id, parts: {}, flow: ['one', 'two'] })).edition; assert.deepEqual(flowPrompts(d), ['one', 'two']);
  assert.equal(flowPrompts((await post('/lines/api/lines', { op: 'part', id: e.id, part: 'n1', set: { head: 'NEW' } })).edition), null);
});
