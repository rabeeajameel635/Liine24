// Music from the owner's own Suno account. One press makes one request, which Suno answers with two songs.
import { SUNO } from '../lib/higgsfield.js';
import { asOwner } from '../lib/owner.js';
import { payload } from '../lib/parse.js';
import { letIn } from '../lib/pass.js';
import { readJson, respond, sameSite } from '../lib/session.js';
import { change, read } from '../lib/store.js';
import { LENGTH } from '../lines/plan.js';
import { ID } from './lines.js';
const UUID = /^[0-9a-f-]{36}$/i;
const song = s => ({ id: s.id, title: String(s.title || 'Suno').slice(0, 120), url: /^https:\/\/suno\.com\/song\/[0-9a-f-]+/.test(s.song_url || '') ? s.song_url : `https://suno.com/song/${s.id}`, state: s.status === 'error' ? 'failed' : ['complete', 'streaming'].includes(s.status) ? 'done' : 'working' });
export async function GET(request) {
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  return asOwner(request, 'suno', async call => ({ body: { credits: payload(await call('account-usage')).suno_account?.credits_remaining ?? null } }), { at: SUNO });
}
export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const b = readJson(await request.text()) || {}, key = `ep/${b.id}`;
  if (!ID.test(b.id || '')) return respond(400, { error: 'bad' });
  const e = (await read(key))?.doc; if (!e) return respond(404, { error: 'none' });
  const save = async fn => { const d = await change(key, fn); return { body: { songs: d?.songs || [], music: d?.music || null } }; };
  if (b.op === 'make') {
    const text = String(b.prompt || '').trim(); if (!text || text.length > 3000 || !UUID.test(b.press || '')) return respond(400, { error: 'bad' });
    if ((await read('show'))?.doc.off?.suno) return respond(423, { error: 'muted' });
    return asOwner(request, 'suno make', async call => {
      const made = payload(await call('audio-create', { description: text, instrumental: true, duration: LENGTH, idempotency_key: b.press }));
      const ids = (made.clip_ids || [made.id]).filter(i => UUID.test(i || '')); if (!ids.length) throw new Error('Suno gave no song');
      return save(d => { d.songs = [...ids.map((id, n) => ({ id, title: `Suno ${n + 1}`, url: `https://suno.com/song/${id}`, state: 'working', at: Date.now() })), ...(d.songs || [])].slice(0, 12); d.musicPrompt = text; });
    }, { at: SUNO, spend: true });
  }
  if (b.op === 'check') return asOwner(request, 'suno check', async call => {
    const open = (e.songs || []).filter(s => s.state === 'working').slice(0, 6), now = await Promise.all(open.map(s => call('audio-retrieve', { id: s.id }).then(r => song({ ...payload(r), id: s.id })).catch(() => null)));
    return save(d => { d.songs = (d.songs || []).map(s => ({ ...s, ...now.find(n => n?.id === s.id) })); });
  }, { at: SUNO });
  if (b.op === 'choose') { const s = (e.songs || []).find(x => x.id === b.song); if (!s) return respond(400, { error: 'bad' }); return respond(200, (await save(d => { d.music = { id: s.id, title: s.title, url: s.url }; delete d.ok.final; })).body); }
  return respond(400, { error: 'bad' });
}
