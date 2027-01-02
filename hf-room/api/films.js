// The owner's timelines. Each film is kept whole: its shots in order, where each one starts and ends, and the song under them.
// Exporting is Higgsfield's own cutting table, which is free. Nothing here can start a generation.
import { asOwner } from '../lib/owner.js';
import { letIn } from '../lib/pass.js';
import { payload } from '../lib/parse.js';
import { readJson, respond, sameSite } from '../lib/session.js';
import { change, read } from '../lib/store.js';

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, FILE = /^https:\/\/(d8j0ntlcm91z4\.cloudfront\.net|d2ol7oe51mr4n9\.cloudfront\.net|cdn\.higgsfield\.ai)\/[^\s"'<>]+$/;
const SIZE = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };
class No extends Error {}
const int = (v, top) => { const n = Math.round(Number(v)); if (!Number.isFinite(n) || n < 0 || n > top) throw new No('time'); return n; };
const id = v => { if (!ID.test(v || '')) throw new No('id'); return v; }, file = v => { if (!FILE.test(v || '')) throw new No('file'); return v; };
const source = v => (v === 'video_input' ? v : 'job'), short = (v, n) => String(v ?? '').slice(0, n);
function shot(c) {
  const k = short(c?.k, 12); if (!/^[a-z0-9]{4,12}$/.test(k)) throw new No('shot');
  const out = { k, ...(c.next && { next: id(c.next) }) }; if (!c.id) { if (!c.next) throw new No('shot'); return { ...out, len: int(c.len || 5000, 36e5) }; }
  const dur = int(c.dur, 36e5), a = int(c.in, dur), b = int(c.out, dur); if (b - a < 100) throw new No('time');
  return { ...out, id: id(c.id), src: source(c.src), url: file(c.url), dur, in: a, out: b, n: Number(c.n) || 0, model: short(c.model, 60) };
}
const music = s => (s ? { id: id(s.id), url: file(s.url), name: short(s.name, 80), dur: int(s.dur, 36e5), in: int(s.in, 36e5), wave: /^[0-9a-z]*$/.test(s.wave || '') ? short(s.wave, 40000) : '', beats: (Array.isArray(s.beats) ? s.beats : []).slice(0, 4000).map(b => int(b, 36e5)) } : null);
function clean(f) {
  if (!Array.isArray(f.clips) || f.clips.length > 200) throw new No('shots');
  return { name: short(f.name, 60).trim() || 'فيلم', ratio: SIZE[f.ratio] ? f.ratio : '16:9', clips: f.clips.map(shot), song: music(f.song) };
}
const fresh = () => ({ list: [] }), brief = d => d.list.map(f => ({ id: f.id, name: f.name, at: f.at, rev: f.rev, ratio: f.ratio, clips: f.clips, song: f.song, out: f.out }));
const refuse = e => { if (e instanceof No) return respond(e.message === 'old' ? 409 : 400, { error: 'bad', why: e.message }); console.error('films', e?.name, e?.message); return respond(502, { error: 'store' }); };

export async function GET(request) {
  const q = new URL(request.url).searchParams, job = q.get('job');
  if (job) {
    if (!ID.test(job)) return respond(400, { error: 'bad' });
    return asOwner(request, 'render', async call => {
      const i = payload(await call('editing_room_get_results', { ids: [job] })).items?.[0], url = i?.results?.raw?.url, state = !i ? 'working' : /^completed$/i.test(i.status) && FILE.test(url || '') ? 'done' : /fail|error|cancel|nsfw/i.test(i.status) ? 'failed' : 'working';
      return { body: { id: job, state, url: state === 'done' ? url : null } };
    });
  }
  if (q.has('songs')) return asOwner(request, 'songs', async call => ({ body: { list: (payload(await call('show_medias', { type: 'audio', size: 40 })).items || []).filter(s => ID.test(s.id || '') && FILE.test(s.url || '')).map(s => ({ id: s.id, url: s.url, name: s.filename ? short(s.filename, 80) : '', at: Number(s.created_at) * 1000 || null })) } }));
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  return respond(200, { list: brief(await read('films').then(r => r?.doc) || fresh()) });
}
export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const b = readJson(await request.text()) || {}, find = d => { const f = d.list.find(x => x.id === b.id); if (!f) throw new No('film'); return f; };
  if (b.op === 'export') {
    let args; try {
      const f = find(await read('films').then(r => r?.doc) || fresh()), [target_width, target_height] = SIZE[f.ratio], clips = f.clips.filter(c => c.id); if (!clips.length) throw new No('empty'); if (f.rev !== b.rev) throw new No('old');
      const total = clips.reduce((t, c) => t + c.out - c.in, 0), s = f.song, end = s && Math.min(s.dur, s.in + total);
      args = { clips: clips.map(c => ({ source_type: c.src, source_id: c.id, in_ms: c.in, out_ms: c.out })), target_width, target_height, ...(s && end - s.in >= 100 && { audio_clip: { source_type: 'video_input', source_id: s.id, in_ms: s.in, out_ms: end } }) };
    } catch (e) { return refuse(e); }
    return asOwner(request, 'export', async call => {
      const job = payload(await call('editing_room_render_timeline', args)).job_id; if (!ID.test(job || '')) throw new Error('No job');
      await change('films', d => { const f = d.list.find(x => x.id === b.id); if (f) f.out = [{ job, at: Date.now(), rev: b.rev }, ...(f.out || [])].slice(0, 6); }, fresh);
      return { body: { job } };
    });
  }
  try {
    let made; const d = await change('films', d => {
      if (b.op === 'new') { if (d.list.length >= 100) throw new No('many'); made = { id: Math.random().toString(36).slice(2, 10), rev: 1, at: Date.now(), ...clean({ clips: [], ...b.film }), out: [] }; d.list.unshift(made); return; }
      const f = find(d); made = f;
      if (b.op === 'delete') { d.list = d.list.filter(x => x !== f); return; }
      if (b.op !== 'save') throw new No('op');
      if (f.rev !== b.rev) throw new No('old'); // another device changed it meanwhile: nothing is written over
      Object.assign(f, clean(b.film || {}), { rev: f.rev + 1, at: Date.now() });
    }, fresh);
    return respond(200, b.op === 'save' ? { rev: made.rev, at: made.at } : { list: brief(d), id: made.id });
  } catch (e) { return refuse(e); }
}
