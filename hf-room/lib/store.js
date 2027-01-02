// Each edition is one private file. A change is applied to the newest copy, and applied again if someone else wrote meanwhile.
import { BlobPreconditionFailedError, del, get, list, put } from '@vercel/blob';
const local = !process.env.BLOB_READ_WRITE_TOKEN && !process.env.VERCEL, mem = new Map();
const path = key => `lines/${key}.json`;
export async function read(key) {
  if (local) { const v = mem.get(key); return v ? { doc: JSON.parse(v.text), etag: v.etag } : null; }
  const r = await get(path(key), { access: 'private', useCache: false });
  return r?.stream ? { doc: await new Response(r.stream).json(), etag: r.blob.etag } : null;
}
async function write(key, doc, etag) {
  const text = JSON.stringify(doc);
  if (local) { if ((mem.get(key)?.etag) !== etag) throw new BlobPreconditionFailedError(); mem.set(key, { text, etag: `${Math.random()}` }); return; }
  await put(path(key), text, { access: 'private', contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60, ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }) });
}
export async function change(key, fn, fresh) {
  for (let n = 0; ; n++) {
    const now = await read(key);
    if (!now && !fresh) return null;
    const doc = now ? now.doc : fresh();
    fn(doc); doc.rev = (doc.rev || 0) + 1; doc.at = Date.now();
    try { await write(key, doc, now?.etag); return doc; } catch (e) {
      if (n > 4 || !(e instanceof BlobPreconditionFailedError || /exist/i.test(e?.message))) throw e;
      await new Promise(r => setTimeout(r, 80 * (n + 1) + Math.random() * 120));
    }
  }
}
export async function all(prefix) {
  if (local) return [...mem].filter(([k]) => k.startsWith(prefix)).map(([, v]) => JSON.parse(v.text));
  const out = []; let cursor;
  do { const r = await list({ prefix: `lines/${prefix}`, cursor }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : null; } while (cursor);
  const newest = out.sort((a, b) => b.pathname.localeCompare(a.pathname)).slice(0, 40);
  return (await Promise.all(newest.map(b => read(b.pathname.slice(6, -5))))).filter(Boolean).map(r => r.doc);
}
export const remove = async key => { if (local) mem.delete(key); else await del(path(key)); };
