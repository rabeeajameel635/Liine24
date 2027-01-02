import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mockHiggsfield } from './mock.js';
const m = await mockHiggsfield(); process.env.HIGGSFIELD_MCP_URL = m.url;
const { serve } = await import('./serve.js'), { withHiggsfield } = await import('../lib/higgsfield.js'), { toFeed, toCredits } = await import('../lib/parse.js');
const s = await serve(); after(() => { s.close(); m.close(); });
const jar = r => Object.fromEntries(r.headers.getSetCookie().map(c => c.split(';')[0].split(/=(.*)/s)).filter(([, v]) => v !== undefined));
const get = (p, c = {}, o = {}) => fetch(p.startsWith('http') ? p : s.url + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(c).map(e => e.join('=')).join('; '), ...o.headers } });
async function login() {
  await out();
  const a = await get('/higgs/api/login'), pending = jar(a); assert.equal(a.status, 302);
  const b = await get(a.headers.get('location')), back = b.headers.get('location');
  const c = await get(back, pending); return { pending, back, res: c, cookies: jar(c) };
}
test('sign-in, then the feed, from both answer shapes', async () => {
  const { res, cookies } = await login(); assert.equal(res.headers.get('location'), `${s.url}/higgs`); assert.deepEqual(cookies, {});
  for (const table of [false, true]) {
    m.st.table = table; const r = await get('/higgs/api/feed', cookies), d = await r.json();
    assert.equal(r.status, 200); assert.equal(d.items.length, 30); assert.equal(d.credits, 3842.52); assert.equal(d.items[0].state, 'working'); assert.equal(d.items[4].state, 'failed'); assert.match(d.items[1].url, /^https:/);
    const d2 = await (await get(`/higgs/api/feed?cursor=${d.next}`, cookies)).json(); assert.equal(d2.items[0].id.slice(-2), '30'); assert.equal(d2.credits, null);
    const v = await (await get('/higgs/api/feed?type=video', cookies)).json(); assert.ok(v.items.every(i => i.type === 'video'));
  }
  m.st.table = false; assert.deepEqual([...new Set(m.st.calls)].sort(), ['balance', 'show_generations']);
});
const out = () => get('/higgs/api/logout', {}, { method: 'POST', headers: { origin: s.url } });
test('one sign-in serves every device, and many requests at once renew it once', async () => {
  await login(); assert.equal((await get('/higgs/api/feed')).status, 200); // no cookie at all: another device
  m.st.access.clear(); const before = m.st.renewed; const all = await Promise.all(Array.from({ length: 6 }, () => get('/higgs/api/feed')));
  assert.deepEqual(all.map(r => r.status), Array(6).fill(200)); assert.equal(m.st.renewed, before + 1);
  m.st.access.clear(); m.st.refresh.clear(); assert.equal((await get('/higgs/api/feed')).status, 401); // revoked at Higgsfield: sign in again
});
test('a second press, or a login finished in another browser, still gets in', async () => {
  await out(); const go = async r => (await get(r.headers.get('location'))).headers.get('location');
  const first = await get('/higgs/api/login'), second = await get('/higgs/api/login');
  assert.equal((await get(await go(first))).headers.get('location'), `${s.url}/higgs`); assert.equal((await get('/higgs/api/feed')).status, 200);
  const back = await go(second); assert.equal((await get(back)).headers.get('location'), `${s.url}/higgs`);
  assert.equal((await get(back)).headers.get('location'), `${s.url}/higgs`); assert.equal((await get('/higgs/api/feed')).status, 200); // opened twice by the phone: straight in, no alarm
  const sent = m.st.renewed, again = await get('/higgs/api/login'); assert.equal(again.headers.get('location'), `${s.url}/higgs`); assert.equal(m.st.renewed, sent); // already in: never sent to sign in again
  await out(); assert.match((await get(back)).headers.get('location'), /e=expired/); assert.equal((await get('/higgs/api/feed')).status, 401); // signed out: an old way back opens nothing
});
test('an old cookie sign-in moves over once, and signing out ends it everywhere', async () => {
  const { remove } = await import('../lib/store.js'); await login(); const old = [...m.st.refresh].at(-1); await remove('sign/hf');
  const jar0 = { '__Host-hf_rt': encodeURIComponent(JSON.stringify({ refresh: old[0], client: { client_id: old[1] } })) };
  const r = await get('/higgs/api/feed', jar0); assert.equal(r.status, 200); assert.match(r.headers.getSetCookie()[0], /Max-Age=0/); assert.equal((await get('/higgs/api/feed')).status, 200);
  await out(); assert.equal((await get('/higgs/api/feed')).status, 401); assert.equal((await get('/higgs/api/feed', jar0)).status, 401);
});
test('no session, forged state and foreign sign-out are refused', async () => {
  await out(); assert.equal((await get('/higgs/api/feed')).status, 401);
  const a = await get('/higgs/api/login'), forged = new URL((await get(a.headers.get('location'))).headers.get('location')); forged.searchParams.set('state', 'x');
  assert.match((await get(forged.href)).headers.get('location'), /e=expired/); assert.equal((await get('/higgs/api/feed')).status, 401);
  assert.equal((await get('/higgs/api/logout', {}, { method: 'POST', headers: { origin: 'https://evil.example' } })).status, 403);
});
test('without the lock nothing opens, even with a sign-in kept', async () => {
  await login(); process.env.VERCEL = '1';
  try { for (const p of ['feed', 'login', 'callback?code=x&state=y', 'shows']) assert.equal((await get(`/higgs/api/${p}`)).status, 403, p); } finally { delete process.env.VERCEL; }
});
test('a tool that spends cannot be called from a read', async () => {
  await login(); const before = m.st.calls.length;
  for (const t of ['generate_video', 'generate_image', 'upscale_video']) await assert.rejects(withHiggsfield([...m.st.access].at(-1), call => call(t)), /not allowed/);
  assert.equal(m.st.calls.length, before);
});
const send = (p, c, b, o = s.url) => get(p, c, { method: 'POST', body: JSON.stringify(b), headers: { origin: o, 'content-type': 'application/json' } });
const ID = '0d42da6a-fb65-48ad-85e4-640acd09dbc5', clip = { tool: 'video', model: 'magi_2', prompt: 'هي بتلف', look: { shot: 'wide', move: 'in', light: 'american' }, ratio: '16:9', res: '1080p', sec: 5, audio: false };
test('a price never spends, and one press makes one job at that price', async () => {
  const { cookies } = await login(); m.st.calls.length = 0; m.st.sent.length = 0;
  const q = await (await send('/higgs/api/make', cookies, clip)).json(); assert.equal(q.price, 12.5); assert.ok(!m.st.calls.some(c => c.startsWith('generate')));
  assert.equal((await send('/higgs/api/make', cookies, { ...clip, go: true })).status, 400);
  m.st.cost = 14; const up = await send('/higgs/api/make', cookies, { ...clip, go: true, price: 12.5 }); assert.equal(up.status, 409); assert.equal((await up.json()).price, 14); assert.ok(!m.st.calls.some(c => c.startsWith('generate')));
  m.st.cost = 12.5; assert.equal((await send('/higgs/api/make', cookies, { ...clip, go: true, price: 12.5 })).status, 200);
  assert.equal(m.st.calls.filter(c => c === 'generate_video').length, 1);
  const p = m.st.sent.at(-1); assert.equal(p.generate_audio, false); assert.equal(p.duration, 5); assert.match(p.prompt, /wide shot, slow dolly in, American editorial/); assert.deepEqual(p, m.st.sent.at(-2));
});
test('an expired sign-in renews and still makes only one job; a refusal is passed on', async () => {
  const { cookies } = await login(); m.st.access.clear(); m.st.calls.length = 0;
  assert.equal((await send('/higgs/api/make', cookies, { ...clip, go: true, price: 12.5 })).status, 200); assert.equal(m.st.calls.filter(c => c === 'generate_video').length, 1);
  const again = (await login()).cookies; m.st.fail = 'generate_video'; const r = await send('/higgs/api/make', again, { ...clip, go: true, price: 12.5 }); m.st.fail = null;
  assert.equal(r.status, 422); assert.equal((await r.json()).said, 'Invalid request: duration is not supported.');
});
test('foreign pages, unknown models and mixed inputs are refused before Higgsfield', async () => {
  const { cookies } = await login(); m.st.calls.length = 0;
  assert.equal((await send('/higgs/api/make', cookies, clip, 'https://evil.example')).status, 403); assert.equal((await send('/higgs/api/upload', cookies, { type: 'image/jpeg' }, 'https://evil.example')).status, 403);
  for (const bad of [{ model: 'gpt_image_2_6', tool: 'image' }, { res: '4k' }, { sec: 60 }, { frames: [ID], refs: [ID] }, { frames: ['../x'] }, { prompt: '' }, { tool: 'camera', model: 'seedance_2_5' }, { tool: 'constructor' }]) assert.equal((await send('/higgs/api/make', cookies, { ...clip, ...bad })).status, 400, JSON.stringify(bad));
  assert.deepEqual(m.st.calls, []);
});
test('each tool becomes the right request', async () => {
  const { toRequest } = await import('../lib/ask.js'), base = { ...clip, look: { angle: 'low' } };
  const f = toRequest({ ...base, frames: [ID, ID] }).params; assert.deepEqual(f.medias.map(x => x.role), ['start_image', 'end_image']);
  const c = toRequest({ ...base, tool: 'camera', model: 'seedance_2_5', prompt: '', clip: [ID] }).params; assert.equal(c.mode, 'video_edit'); assert.equal(c.duration, undefined); assert.equal(c.aspect_ratio, undefined); assert.match(c.prompt, /Reshoot[\s\S]*low angle/);
  const e = toRequest({ ...base, tool: 'extend', model: 'seedance_2_6', clip: [ID] }).params; assert.equal(e.mode, 'video_extension'); assert.equal(e.extension_mode, 'forward');
  assert.match(toRequest({ ...base, model: 'kling_4_5_preview', refs: [ID] }).params.prompt, /<<<image_1>>>/);
  const i = toRequest({ ...base, tool: 'image', model: 'nano_banana_3', res: '4k', refs: [ID] }); assert.equal(i.kind, 'image'); assert.equal(i.params.duration, undefined);
});
test('upload hands out an address, then confirms', async () => {
  const { cookies } = await login(); assert.equal((await send('/higgs/api/upload', cookies, { type: 'text/html' })).status, 400);
  const u = await (await send('/higgs/api/upload', cookies, { type: 'image/jpeg' })).json(); assert.match(u.put, /^https:\/\/upload\.higgsfield\.ai\//);
  assert.equal((await send('/higgs/api/upload', cookies, { confirm: u.id, kind: 'image' })).status, 200);
});
test('the exact table Higgsfield returned on 25 Dec', () => {
  const f = toFeed({ content: [{ type: 'text', text: 'items[1]{id,type,status,model,url,file_name,createdAt}:\n  c29,video,completed,muse_video_2_0,"https://d8j0ntlcm91z4.cloudfront.net/a/b,c.mp4",b.mp4,1798195475.839571\nnext_cursor: 1798193448.336534' }] });
  assert.equal(f.items[0].at, 1798195475839.571); assert.equal(f.items[0].url, 'https://d8j0ntlcm91z4.cloudfront.net/a/b,c.mp4'); assert.equal(f.next, '1798193448.336534');
  assert.equal(toCredits({ content: [{ type: 'text', text: '{"credits":3842.52}' }] }), 3842.52);
});
test('the camera menu holds every choice, and reshooting keeps what was not chosen', async () => {
  const { LOOK } = await import('../public/catalog.js'), { toRequest } = await import('../lib/ask.js'), en = k => LOOK[k].of.map(o => o[3]);
  for (const [k, names] of Object.entries({ shot: 'Extreme wide,Wide master,Full shot,Cowboy shot,Medium,Close-up,Extreme close,Macro,Insert detail', angle: "Eye level,Aerial,Overhead,High angle,Low angle,Worm's-eye,POV,Over shoulder,Profile,Through frame", move: 'Locked off,Subtle breathe,Handheld,Run-and-gun,Steadicam float,Gimbal glide,Slow push-in,Slow pull-back,Crash zoom,Creeping zoom,Snap zoom out,Dolly zoom,Track left,Track right,Half orbit,Full 360 orbit,Crane up reveal,Crane down,Jib sweep,Pedestal rise,Whip pan,Slow pan,Tilt up reveal,Tilt down,Rack focus,Soft focus drift,Slow roll,Drone flyover,Drone pull-away,Follow behind,Snorricam,Bullet time,Hollywood oner' })) { for (const n of names.split(',')) assert.ok(en(k).includes(n), n); assert.equal(new Set(LOOK[k].of.map(o => o[0])).size, LOOK[k].of.length); }
  const c = look => toRequest({ tool: 'camera', model: 'seedance_2_5', prompt: '', look, clip: [ID], res: '1080p' }).params.prompt;
  assert.match(c({ move: 'whip' }), /fast whip pan\.\nKeep the original framing, camera angle\./); assert.ok(!/Keep the original/.test(c({ shot: 'insert', angle: 'low', move: 'half' })));
});
test('making a picture again starts from its own words', async () => {
  const { cookies } = await login(), id = m.st.items.find(i => i.url).id;
  const d = await (await get(`/higgs/api/job?id=${id}`, cookies)).json(); assert.equal(d.prompt, 'قريبة من الوجه، "soft" light\n\nوابتسامة هادية');
  assert.equal((await get('/higgs/api/job?id=../x', cookies)).status, 400);
  const { toWords } = await import('../lib/parse.js'); assert.equal(toWords({ structuredContent: { items: [{ params: { prompt: 'a' } }] } }, id), 'a'); assert.equal(toWords({ content: [{ type: 'text', text: 'nothing' }] }, id), '');
});
test('the bar is the same on every page', async () => {
  const { readFile } = await import('node:fs/promises'), bars = await Promise.all(['public/index.html', 'lines/index.html', 'site/index.html', 'site/light/index.html', 'site/videos.mjs'].map(async f => (await readFile(f, 'utf8')).match(/<nav class="dock".*?<\/nav>/s)[0].replace(' aria-current="page"', '')));
  assert.equal(new Set(bars).size, 1);
});
test('a timeline is kept whole, refuses an older copy, and is exported exactly as it stands', async () => {
  await login(); const post = async b => { const r = await get('/higgs/api/films', {}, { method: 'POST', headers: { origin: s.url }, body: JSON.stringify(b) }); return [r.status, await r.json()]; }, id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, shot = (n, a, b) => ({ k: `shot${n}`, id: id(n), src: 'job', url: `https://d8j0ntlcm91z4.cloudfront.net/u/${id(n)}.mp4`, dur: 5000, in: a, out: b });
  const [, made] = await post({ op: 'new', film: { name: 'فيلم 1', clips: [] } }), f = made.list[0]; assert.equal(f.rev, 1); assert.equal((await post({ op: 'export', id: f.id, rev: 1 }))[1].why, 'empty');
  const film = { name: 'أنا الدنيا', ratio: '9:16', clips: [shot(3, 500, 2500), { k: 'wait1', next: id(9), len: 4000 }, shot(1, 1000, 2500)], song: { id: id(7), url: `https://d2ol7oe51mr4n9.cloudfront.net/u/${id(7)}.mp4`, name: 'x', dur: 30000, in: 28000, wave: '09az', beats: [500, 1000] } };
  assert.deepEqual((await post({ op: 'save', id: f.id, rev: 1, film }))[0], 200); assert.equal((await post({ op: 'save', id: f.id, rev: 1, film: { ...film, name: 'old' } }))[0], 409);
  const back = (await (await get('/higgs/api/films')).json()).list[0]; assert.equal(back.name, 'أنا الدنيا'); assert.deepEqual(back.clips.map(c => c.k), ['shot3', 'wait1', 'shot1']); assert.equal(back.song.wave, '09az');
  const [code, sent] = await post({ op: 'export', id: f.id, rev: 2 }); assert.equal(code, 200); const a = m.st.sent.at(-1);
  assert.deepEqual(a.clips, [{ source_type: 'job', source_id: id(3), in_ms: 500, out_ms: 2500 }, { source_type: 'job', source_id: id(1), in_ms: 1000, out_ms: 2500 }]); assert.deepEqual([a.target_width, a.target_height], [1080, 1920]);
  assert.deepEqual(a.audio_clip, { source_type: 'video_input', source_id: id(7), in_ms: 28000, out_ms: 30000 }); // the song ends before the film does
  const one = await (await get(`/higgs/api/films?job=${sent.job}`)).json(), two = await (await get(`/higgs/api/films?job=${sent.job}`)).json(); assert.equal(one.state, 'working'); assert.equal(two.state, 'done'); assert.match(two.url, /^https:\/\/cdn\.higgsfield\.ai\//);
  assert.equal((await (await get('/higgs/api/films?songs')).json()).list[0].name, 'Ana_El_Donia_30sec.mp3');
  for (const bad of [{ ...shot(1, 0, 9000) }, { ...shot(1, 0, 900), url: 'https://evil.example/a.mp4' }, { ...shot(1, 0, 900), id: 'x' }, { k: 'shot1' }]) assert.equal((await post({ op: 'save', id: f.id, rev: 2, film: { ...film, clips: [bad] } }))[0], 400);
  assert.equal((await get('/higgs/api/films', {}, { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{"op":"delete"}' })).status, 403); assert.equal((await post({ op: 'delete', id: f.id }))[1].list.length, 0);
  assert.ok(!m.st.calls.slice(-30).some(c => /^generate_/.test(c)));
});
test('copies are priced together and made by one press', async () => {
  const { cookies } = await login(); m.st.calls.length = 0;
  assert.equal((await (await send('/higgs/api/make', cookies, { ...clip, count: 3 })).json()).price, 37.5);
  for (const count of [0, 5, 1.5, '2']) assert.equal((await send('/higgs/api/make', cookies, { ...clip, count })).status, 400);
  const d = await (await send('/higgs/api/make', cookies, { ...clip, count: 3, go: true, price: 37.5 })).json(); assert.equal(d.ids.length, 3); assert.equal(m.st.calls.filter(c => c === 'generate_video').length, 1);
});
test('a deleted file leaves every page and can come back', async () => {
  const { cookies } = await login(), feed = async () => (await (await get('/higgs/api/feed', cookies)).json()).items, it = (await feed()).find(i => i.url);
  assert.equal((await send('/higgs/api/folders', cookies, { op: 'bin', item: { ...it, url: 'https://evil.example/a.png' } })).status, 400);
  const d = await (await send('/higgs/api/folders', cookies, { op: 'bin', item: it })).json(); assert.equal(d.bin[0].id, it.id); assert.ok(!(await feed()).some(i => i.id === it.id));
  assert.deepEqual((await (await send('/higgs/api/folders', cookies, { op: 'back', item: it.id })).json()).bin, []); assert.ok((await feed()).some(i => i.id === it.id));
});
test('Claude writes the request again in both languages, sees only our own pictures, and says why when it cannot', async () => {
  const { setTalk } = await import('../lib/crew.js'), seen = []; let fail = null; const url = 'https://d8j0ntlcm91z4.cloudfront.net/u/a.png';
  setTalk(async a => { seen.push(a); if (fail) throw fail; return 'Sure: {"ar":"امرأة تلتفت نحو الضوء","en":"A woman turns toward the light"}'; });
  const go = (b, o) => send('/lines/api/write', {}, { ...clip, pictures: [url, 'https://evil.example/x.png'], ...b }, o), r = await go({});
  assert.deepEqual(await r.json(), { ar: 'امرأة تلتفت نحو الضوء', en: 'A woman turns toward the light' }); assert.equal(seen[0].images.length, 1); assert.match(seen[0].images[0], /^https:\/\/liine24-hf-room\.vercel\.app\/_vercel\/image/); assert.match(seen[0].prompt, /هي بتلف/); assert.match(seen[0].prompt, /wide shot, slow dolly in/);
  for (const bad of [{ prompt: ' ' }, { prompt: 'a'.repeat(4001) }, { tool: 'constructor' }, { model: 'gpt_image_2_6' }]) assert.equal((await go(bad)).status, 400); assert.equal((await go({}, 'https://evil.example')).status, 403);
  const same = await (await go({ prompt: 'امرأة تجلس', english: 'A woman stands' })).json(); assert.equal(same.ar, 'امرأة تجلس'); assert.equal(same.en, 'A woman turns toward the light'); assert.match(seen.at(-1).prompt, /امرأة تجلس[\s\S]*A woman stands/);
  fail = Object.assign(new Error('Insufficient funds'), { statusCode: 402 }); const no = await go({}); assert.equal(no.status, 502); assert.equal((await no.json()).why, 'credit');
});

test('the only script written inside a page is the one the policy names', async () => {
  const { createHash } = await import('node:crypto'), { readFile } = await import('node:fs/promises'), policy = await readFile(new URL('../vercel.json', import.meta.url), 'utf8');
  for (const page of ['public', 'lines']) { const html = await readFile(new URL(`../${page}/index.html`, import.meta.url), 'utf8'), inside = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]; assert.equal(inside.length, 1); assert.ok(policy.includes(`'sha256-${createHash('sha256').update(inside[0][1]).digest('base64')}'`)); }
});

test('every picture is asked for in a width the host makes', async () => {
  const { readFile } = await import('node:fs/promises'), at = f => readFile(new URL('../' + f, import.meta.url), 'utf8'), { sizes } = JSON.parse(await at('vercel.json')).images;
  let seen = 0;
  for (const f of ['site/index.html', 'public/room.js', 'public/film.js', 'public/tiles.js', 'public/picture.js', 'lines/lines.js']) for (const m of (await at(f)).matchAll(/small\([^()]*,\s*(\d+)\)|[?&]w=(\d+)/g)) { seen++; assert.ok(sizes.includes(+(m[1] || m[2])), `${f}: ${m[0]}`); }
  const two = /&w=\$\{w > 640 \? (\d+) : (\d+)\}/.exec(await at('public/picture.js')); assert.ok(two && sizes.includes(+two[1]) && sizes.includes(+two[2])); // every picture goes through this one line
});
test('a song keeps its shots and its timeline, and nothing strange gets in', async () => {
  const song = 'bunny/audio/abc-أنا الدنيا.wav', id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, shot = n => ({ id: id(n), type: n % 2 ? 'image' : 'video', url: `https://d8j0ntlcm91z4.cloudfront.net/u/${n}.png`, at: 5, prompt: 'x'.repeat(3000), secret: 'no' });
  const { GET, POST } = await import('../api/songs.js'), ask = async b => { const r = await POST(new Request('https://liine24.com/higgs/api/songs', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://liine24.com', host: 'liine24.com', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify(b) })); return { status: r.status, ...await r.json() }; };
  let d = await ask({ op: 'add', song, items: [shot(1), shot(2), shot(1)] }); assert.equal(d.status, 200); assert.deepEqual(d.list[0].items.map(i => i.id), [id(1), id(2)]); assert.equal(d.list[0].items[0].prompt, undefined); assert.equal((await ask({ op: 'add', song, items: Array.from({ length: 61 }, (_, i) => shot(i + 10)) })).status, 400); assert.equal(d.list[0].items[0].secret, undefined);
  d = await ask({ op: 'film', song, film: 'abcd1234' }); assert.equal(d.list[0].film, 'abcd1234'); d = await ask({ op: 'drop', song, item: id(1) }); assert.deepEqual(d.list[0].items.map(i => i.id), [id(2)]);
  for (const b of [{ op: 'add', song, items: [{ ...shot(3), url: 'https://evil.example/a.png' }] }, { op: 'add', song, items: [] }, { op: 'add', song: '"><img>', items: [shot(3)] }, { op: 'film', song, film: '../x' }, { op: 'what', song }, { op: 'add', items: [shot(3)] }]) assert.equal((await ask(b)).status, 400);
  const out = await POST(new Request('https://liine24.com/higgs/api/songs', { method: 'POST', headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }, body: '{}' })); assert.equal(out.status, 403);
  assert.equal((await (await GET(new Request('https://liine24.com/higgs/api/songs'))).json()).list.length, 1);
});
