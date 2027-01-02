// The owner's folders. A folder remembers each file's address, so it opens whole without reading the whole history.
import { readJson, respond, sameSite } from '../lib/session.js';
import { letIn } from '../lib/pass.js';
import { change, read } from '../lib/store.js';
const ANY = /^https:\/\/((d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net|cdn\.higgsfield\.ai)\/[^\s"'<>]+$/, UUID = /^[0-9a-f-]{36}$/i;
const FILE = /^https:\/\/(d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net\/[^\s"'<>]+$/, fresh = () => ({ list: [] });
class No extends Error {}
const shown = d => ({ list: d?.list || [], bin: d?.bin || [] });
// Higgsfield's connection has no way to delete a file, so a deleted one is kept out of sight here, on every page, and can be brought back.
const slim = i => ({ id: i.id, url: i.url, type: i.type, at: Number(i.at) || null, model: String(i.model || '').slice(0, 60), prompt: String(i.prompt || '').slice(0, 4000), state: 'done' });
export async function GET(request) { return await letIn(request) ? respond(200, shown((await read('folders'))?.doc)) : respond(403, { error: 'lock' }); }
export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const b = readJson(await request.text()) || {}, name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : '';
  try {
    const d = await change('folders', d => {
      if (b.op === 'bin') { const i = b.item || {}; if (!UUID.test(i.id || '') || !ANY.test(i.url || '') || !['image', 'video', 'audio', '3d'].includes(i.type)) throw new No('item'); d.bin = [slim(i), ...(d.bin || []).filter(x => x.id !== i.id)]; return; }
      if (b.op === 'back') { d.bin = (d.bin || []).filter(x => x.id !== b.item); return; }
      const f = d.list.find(x => x.id === b.id);
      if (b.op === 'new') { if (!name || d.list.length >= 100) throw new No('name'); if (d.list.some(x => x.name === name)) throw new No('same'); d.list.push({ id: Math.random().toString(36).slice(2, 10), name, items: [] }); return; }
      if (!f) throw new No('folder');
      if (b.op === 'rename') { if (!name) throw new No('name'); f.name = name; }
      else if (b.op === 'delete') d.list = d.list.filter(x => x !== f);
      else if (b.op === 'add') { const i = b.item || {}; if (!/^[0-9a-f-]{36}$/i.test(i.id || '') || !FILE.test(i.url || '') || !['image', 'video', 'audio'].includes(i.type)) throw new No('item'); if (!f.items.some(x => x.id === i.id)) f.items.unshift(slim(i)); }
      else if (b.op === 'drop') f.items = f.items.filter(x => x.id !== b.item);
      else throw new No('op');
    }, fresh);
    return respond(200, shown(d));
  } catch (e) { if (e instanceof No) return respond(400, { error: 'bad', why: e.message }); console.error('folders', e?.name, e?.message); return respond(502, { error: 'store' }); }
}
