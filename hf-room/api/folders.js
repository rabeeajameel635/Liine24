// The owner's folders. A folder remembers each file's address, so it opens whole without reading the whole history.
import { readJson, respond, sameSite } from '../lib/session.js';
import { letIn } from '../lib/pass.js';
import { change, read } from '../lib/store.js';
const FILE = /^https:\/\/(d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net\/[^\s"'<>]+$/, fresh = () => ({ list: [] });
class No extends Error {}
export async function GET(request) { return await letIn(request) ? respond(200, { list: (await read('folders'))?.doc.list || [] }) : respond(403, { error: 'lock' }); }
export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const b = readJson(await request.text()) || {}, name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : '';
  try {
    const d = await change('folders', d => {
      const f = d.list.find(x => x.id === b.id);
      if (b.op === 'new') { if (!name || d.list.length >= 100) throw new No('name'); if (d.list.some(x => x.name === name)) throw new No('same'); d.list.push({ id: Math.random().toString(36).slice(2, 10), name, items: [] }); return; }
      if (!f) throw new No('folder');
      if (b.op === 'rename') { if (!name) throw new No('name'); f.name = name; }
      else if (b.op === 'delete') d.list = d.list.filter(x => x !== f);
      else if (b.op === 'add') { const i = b.item || {}; if (!/^[0-9a-f-]{36}$/i.test(i.id || '') || !FILE.test(i.url || '') || !['image', 'video', 'audio'].includes(i.type)) throw new No('item'); if (!f.items.some(x => x.id === i.id)) f.items.unshift({ id: i.id, url: i.url, type: i.type, at: Number(i.at) || null, model: String(i.model || '').slice(0, 60), prompt: String(i.prompt || '').slice(0, 4000), state: 'done' }); }
      else if (b.op === 'drop') f.items = f.items.filter(x => x.id !== b.item);
      else throw new No('op');
    }, fresh);
    return respond(200, { list: d.list });
  } catch (e) { if (e instanceof No) return respond(400, { error: 'bad', why: e.message }); console.error('folders', e?.name, e?.message); return respond(502, { error: 'store' }); }
}
