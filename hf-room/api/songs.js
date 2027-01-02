// What belongs to each song: its shots and its timeline. The song itself, its clip and its cover stay in the site's own library,
// so nothing is kept twice. A song is known by its place there.
import { readJson, respond, sameSite } from '../lib/session.js';
import { letIn } from '../lib/pass.js';
import { change, read } from '../lib/store.js';
const FILE = /^https:\/\/(d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net\/[^\s"'<>]+$/, UUID = /^[0-9a-f-]{36}$/i, SONG = /^[^\s\\<>"][^\\<>"\u0000-\u001f]{2,299}$/, MOST = { songs: 400, items: 200 };
class No extends Error {}
const good = i => i && UUID.test(i.id || '') && FILE.test(i.url || '') && ['image', 'video'].includes(i.type);
// The words a shot was made with are not kept here: they are asked for whole when they are needed.
const slim = i => ({ id: i.id, url: i.url, type: i.type, at: Number(i.at) || null, model: String(i.model || '').slice(0, 60), ...(FILE.test(i.thumb || '') ? { thumb: i.thumb } : {}), state: 'done' });
export async function GET(request) { return await letIn(request) ? respond(200, { list: (await read('songs'))?.doc.list || [] }) : respond(403, { error: 'lock' }); }
export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const b = readJson(await request.text()) || {};
  try {
    const d = await change('songs', d => {
      if (typeof b.song !== 'string' || !SONG.test(b.song)) throw new No('song');
      let s = d.list.find(x => x.p === b.song); if (!s) { if (b.op === 'drop') return; if (d.list.length >= MOST.songs) throw new No('full'); s = { p: b.song, items: [] }; }
      if (b.op === 'add') { const l = Array.isArray(b.items) ? b.items : []; if (!l.length || l.length > 60 || !l.every(good)) throw new No('item'); for (const i of l) if (!s.items.some(x => x.id === i.id)) s.items.push(slim(i)); if (s.items.length > MOST.items) throw new No('full'); }
      else if (b.op === 'drop') s.items = s.items.filter(x => x.id !== b.item);
      else if (b.op === 'film') { if (!/^[a-z0-9-]{4,40}$/i.test(b.film || '')) throw new No('film'); s.film = b.film; }
      else if (b.op === 'name') { const n = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : ''; if (n) s.name = n; else delete s.name; }
      else throw new No('op');
      if (!d.list.includes(s)) d.list.push(s);
    }, () => ({ list: [] }));
    return respond(200, { list: d.list });
  } catch (e) { if (e instanceof No) return respond(400, { error: 'bad', why: e.message }); console.error('songs', e?.name, e?.message); return respond(502, { error: 'store' }); }
}
