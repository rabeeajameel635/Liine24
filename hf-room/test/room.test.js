import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mockHiggsfield } from './mock.js';
const m = await mockHiggsfield(); process.env.HIGGSFIELD_MCP_URL = m.url;
const { serve } = await import('./serve.js'), { withHiggsfield } = await import('../lib/higgsfield.js'), { toFeed, toCredits } = await import('../lib/parse.js');
const s = await serve(); after(() => { s.close(); m.close(); });
const jar = r => Object.fromEntries(r.headers.getSetCookie().map(c => c.split(';')[0].split(/=(.*)/s)).filter(([, v]) => v !== undefined));
const get = (p, c = {}, o = {}) => fetch(p.startsWith('http') ? p : s.url + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(c).map(e => e.join('=')).join('; '), ...o.headers } });
async function login() {
  const a = await get('/api/login'), pending = jar(a); assert.equal(a.status, 302);
  const b = await get(a.headers.get('location')), back = b.headers.get('location');
  const c = await get(back, pending); return { pending, back, res: c, cookies: jar(c) };
}
test('sign-in, then the feed, from both answer shapes', async () => {
  const { res, cookies } = await login(); assert.equal(res.headers.get('location'), `${s.url}/`);
  for (const c of res.headers.getSetCookie()) assert.match(c, /HttpOnly; Secure; SameSite=Lax/);
  for (const table of [false, true]) {
    m.st.table = table; const r = await get('/api/feed', cookies), d = await r.json();
    assert.equal(r.status, 200); assert.equal(d.items.length, 30); assert.equal(d.credits, 3842.52); assert.equal(d.items[0].state, 'working'); assert.equal(d.items[4].state, 'failed'); assert.match(d.items[1].url, /^https:/);
    const d2 = await (await get(`/api/feed?cursor=${d.next}`, cookies)).json(); assert.equal(d2.items[0].id, 'id-30'); assert.equal(d2.credits, null);
    const v = await (await get('/api/feed?type=video', cookies)).json(); assert.ok(v.items.every(i => i.type === 'video'));
  }
  m.st.table = false; assert.deepEqual([...new Set(m.st.calls)].sort(), ['balance', 'show_generations']);
});
test('an expired or revoked access token renews by itself', async () => {
  const { cookies } = await login(); m.st.access.clear();
  const r = await get('/api/feed', cookies); assert.equal(r.status, 200);
  const fresh = jar(r); assert.ok(fresh['__Host-hf_rt'] && fresh['__Host-hf_rt'] !== cookies['__Host-hf_rt']);
  delete fresh['__Host-hf_at']; assert.equal((await get('/api/feed', fresh)).status, 200);
  assert.equal((await get('/api/feed', fresh)).status, 401); // a used refresh token means signing in again
});
test('no session, forged state and foreign sign-out are refused', async () => {
  assert.equal((await get('/api/feed')).status, 401);
  const { pending, back } = await login(); const forged = new URL(back); forged.searchParams.set('state', 'x');
  const r = await get(forged.href, pending); assert.match(r.headers.get('location'), /e=expired/); assert.ok(!jar(r)['__Host-hf_at']);
  assert.match((await get(back)).headers.get('location'), /e=expired/);
  assert.equal((await get('/api/logout', {}, { method: 'POST', headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await get('/api/logout', {}, { method: 'POST', headers: { origin: s.url } })).status, 200);
});
test('a tool that spends cannot be called', async () => {
  const { cookies } = await login(), before = m.st.calls.length;
  for (const t of ['generate_video', 'generate_image', 'upscale_video']) await assert.rejects(withHiggsfield(decodeURIComponent(cookies['__Host-hf_at']), call => call(t)), /Not a read-only tool/);
  assert.equal(m.st.calls.length, before);
});
test('the exact table Higgsfield returned on 25 Dec', () => {
  const f = toFeed({ content: [{ type: 'text', text: 'items[1]{id,type,status,model,url,file_name,createdAt}:\n  c29,video,completed,muse_video_2_0,"https://d8j0ntlcm91z4.cloudfront.net/a/b,c.mp4",b.mp4,1798195475.839571\nnext_cursor: 1798193448.336534' }] });
  assert.equal(f.items[0].at, 1798195475839.571); assert.equal(f.items[0].url, 'https://d8j0ntlcm91z4.cloudfront.net/a/b,c.mp4'); assert.equal(f.next, '1798193448.336534');
  assert.equal(toCredits({ content: [{ type: 'text', text: '{"credits":3842.52}' }] }), 3842.52);
});
