// A stand-in for Higgsfield: OAuth with registration, PKCE and rotating refresh tokens, plus the two read tools.
import { createServer } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';

export async function mockHiggsfield({ port = 0, table = false } = {}) {
  const st = { clients: new Map(), codes: new Map(), access: new Set(), refresh: new Map(), renewed: 0, calls: [], sent: [], cost: 12.5, fail: null, making: 6, renders: new Map(), items: demo(), table };
  const issue = c => { const a = `at_${randomUUID()}`, r = `rt_${randomUUID()}`; st.access.add(a); st.refresh.set(r, c); return { access_token: a, refresh_token: r, token_type: 'Bearer', expires_in: 3600 }; };
  const srv = createServer(async (req, res) => {
    const base = `http://localhost:${srv.address().port}`, u = new URL(req.url, base);
    let body = ''; for await (const c of req) body += c;
    const json = (s, o, h = {}) => { res.writeHead(s, { 'content-type': 'application/json', ...h }); res.end(o === null ? '' : JSON.stringify(o)); };
    if (u.pathname.startsWith('/.well-known/oauth-protected-resource')) return json(200, { resource: `${base}/mcp`, authorization_servers: [`${base}/_clerk`] });
    if (u.pathname === '/.well-known/oauth-authorization-server/_clerk') return json(200, { issuer: `${base}/_clerk`, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, registration_endpoint: `${base}/register`, response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['client_secret_basic', 'none', 'client_secret_post'] });
    if (u.pathname === '/register') { const c = { ...JSON.parse(body), client_id: randomUUID() }; st.clients.set(c.client_id, c); return json(201, c); }
    if (u.pathname === '/authorize') {
      const q = u.searchParams, c = st.clients.get(q.get('client_id'));
      if (!c || !c.redirect_uris.includes(q.get('redirect_uri'))) return json(400, { error: 'bad client' });
      const code = randomUUID(); st.codes.set(code, { c: c.client_id, ch: q.get('code_challenge') });
      const to = new URL(q.get('redirect_uri')); to.searchParams.set('code', code); to.searchParams.set('state', q.get('state')); to.searchParams.set('iss', `${base}/_clerk`);
      res.writeHead(302, { location: to.href }); return res.end();
    }
    if (u.pathname === '/token') {
      const f = new URLSearchParams(body);
      if (f.get('grant_type') === 'refresh_token') { const c = st.refresh.get(f.get('refresh_token')); st.refresh.delete(f.get('refresh_token')); if (c) st.renewed++; return c ? json(200, issue(c)) : json(400, { error: 'invalid_grant' }); }
      const k = st.codes.get(f.get('code')); st.codes.delete(f.get('code'));
      return k && createHash('sha256').update(f.get('code_verifier') || '').digest('base64url') === k.ch ? json(200, issue(k.c)) : json(400, { error: 'invalid_grant' });
    }
    if (u.pathname === '/mcp') {
      if (!st.access.has((req.headers.authorization || '').replace('Bearer ', ''))) return json(401, { error: 'invalid_token' });
      if (req.method !== 'POST') return json(405, {});
      const m = JSON.parse(body); if (m.id === undefined) { res.writeHead(202); return res.end(); }
      const ok = result => json(200, { jsonrpc: '2.0', id: m.id, result });
      if (m.method === 'initialize') return ok({ protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'mock', version: '1' } });
      if (m.method === 'tools/call') {
        const { name, arguments: a } = m.params; st.calls.push(name);
        if (st.fail && name === st.fail) return ok({ isError: true, content: [{ type: 'text', text: 'Invalid request: duration is not supported.\nmore' }] });
        if (name.startsWith('estimate_')) { st.sent.push(a.params); return ok({ content: [{ type: 'text', text: JSON.stringify({ cost: { credits: Math.ceil(st.cost * (a.params.count || 1)), credits_exact: st.cost * (a.params.count || 1) }, quote_ref: 'q' }) }] }); }
        if (name.startsWith('generate_')) { st.sent.push(a.params); const jobs = Array.from({ length: a.params.count || 1 }, () => ({ id: randomUUID() })); for (const { id } of jobs) st.items.unshift({ id, type: name.slice(9), model: a.params.model, status: 'in_progress', url: null, createdAt: Date.now() / 1000, params: a.params }); return ok({ content: [{ type: 'text', text: JSON.stringify({ jobs }) }] }); }
        if (name === 'media_upload') { const id = randomUUID(); return ok({ content: [{ type: 'text', text: JSON.stringify({ uploads: [{ upload_url: `https://upload.higgsfield.ai/u/${id}?s=1`, media_id: id, url: `https://d2ol7oe51mr4n9.cloudfront.net/u/${id}.jpg` }] }) }] }); }
        if (name === 'media_confirm') return ok({ content: [{ type: 'text', text: '{}' }] });
        if (name === 'account-usage') return ok({ content: [{ type: 'text', text: '{"suno_account":{"credits_remaining":900}}' }] });
        if (name === 'audio-create') { st.sent.push(a); return ok({ content: [{ type: 'text', text: JSON.stringify({ clip_ids: [randomUUID(), randomUUID()] }) }] }); }
        if (name === 'audio-retrieve') return ok({ content: [{ type: 'text', text: JSON.stringify({ id: a.id, title: 'Silver Line', status: 'complete', song_url: `https://suno.com/song/${a.id}` }) }] });
        if (name === 'get_presets') return ok({ content: [{ type: 'text', text: `source: viral\nitems[2]{source,id,name,description,kind,thumbnail_url,preview_url,preview_type,preview_width,preview_height}:\n  viral,p1,Floating fall,"Falls backward, belongings float.",chain,"https://cdn.higgsfield.ai/a.webp","https://cdn.higgsfield.ai/a.mp4",video,600,1066\n  viral,p2,Vanish,Gone.,chain,null,"https://evil.example/b.mp4",video,600,800\nnext_cursor: 24\ntotal: 87` }] });
        if (name === 'job_display') { const i = st.items.find(x => x.id === a.id); return ok({ content: [{ type: 'text', text: 'job_display shows only one.' }, { type: 'text', text: `Generated 1 result — 1 completed, 0 pending\n- ${a.id} ✓ ${i.url}  file name: "hf_1.png"  "قريبة من الوجه، "soft" light\n\nوابتسامة هادية"` }] }); }
        if (name === 'show_medias') return ok({ content: [{ type: 'text', text: 'items[2]{id,type,url,created_at,filename}:\n  00000000-0000-4000-8000-0000000000a1,audio,"https://d2ol7oe51mr4n9.cloudfront.net/u/00000000-0000-4000-8000-0000000000a1.mp3",1798179154.8,Ana_El_Donia_30sec.mp3\n  00000000-0000-4000-8000-0000000000a2,audio,"https://d2ol7oe51mr4n9.cloudfront.net/u/00000000-0000-4000-8000-0000000000a2.mp3",1795151643.1,null\nmedia_type: audio' }] });
        if (name === 'editing_room_render_timeline') { st.sent.push(a); const id = randomUUID(); st.renders.set(id, 0); return ok({ content: [{ type: 'text', text: JSON.stringify({ job_id: id, total_duration_ms: 1 }) }] }); }
        if (name === 'editing_room_get_results') { const id = a.ids[0], r = st.renders.get(id), g = st.items.find(x => x.id === id); if (r !== undefined) st.renders.set(id, r + 1); const done = r !== undefined ? r > 0 : g && Date.now() / 1000 - g.createdAt > st.making, url = r !== undefined ? `https://cdn.higgsfield.ai/cinematic/render/job/${id}/render.mp4` : `https://d8j0ntlcm91z4.cloudfront.net/u/${id}.mp4`; if (g && done && !g.url) { g.url = url; g.status = 'completed'; }
          return ok({ content: [{ type: 'text', text: JSON.stringify({ items: [{ id, status: done ? 'completed' : 'in_progress', results: done ? { raw: { type: 'video', url } } : null }], missing: [] }) }] }); }
        if (name === 'balance') return ok({ content: [{ type: 'text', text: JSON.stringify({ credits: 3842.52, subscription_plan_type: 'ultra' }) }] });
        let l = st.items.filter(i => (!a.type || i.type === a.type) && (!a.cursor || i.createdAt < Number(a.cursor)));
        const more = l.length > a.size; l = l.slice(0, a.size); const next = more ? l.at(-1).createdAt : null;
        if (!st.table) return ok({ content: [{ type: 'text', text: 'page' }], structuredContent: { items: l, next_cursor: next } });
        return ok({ content: [{ type: 'text', text: `items[${l.length}]{id,type,status,model,url,createdAt}:\n${l.map(i => `  ${i.id},${i.type},${i.status},${i.model},${i.url ? `"${i.url}"` : 'null'},${i.createdAt}`).join('\n')}\nnext_cursor: ${next}` }] });
      }
      return json(200, { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'no' } });
    }
    json(404, {});
  });
  await new Promise(r => srv.listen(port, r));
  return { st, url: `http://localhost:${srv.address().port}/mcp`, close: () => srv.close() };
}
function demo() {
  const now = Date.now() / 1000, kinds = [['video', 'muse_video_2_0', 'mp4'], ['image', 'nano_banana_3', 'png'], ['image', 'seedream_5_5', 'png'], ['video', 'magi_2', 'mp4'], ['image', 'nano_banana_3', 'png'], ['audio', 'mirelo_sfx', 'mp3']];
  return Array.from({ length: 70 }, (_, n) => { const [type, model, ext] = kinds[n % 6], id = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    return { id, type, model, status: n === 0 ? 'in_progress' : n === 4 ? 'failed' : 'completed', url: n === 0 || n === 4 ? null : `https://d8j0ntlcm91z4.cloudfront.net/u/${id}.${ext}`, createdAt: now - 60 - n * 5400, params: { prompt: 'Donia turns toward the light, slow dolly in' } }; });
}
