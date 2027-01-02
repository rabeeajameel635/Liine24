// The file goes from the phone straight to Higgsfield. This only hands out the address and confirms the arrival.
import { asOwner } from '../lib/owner.js';
import { payload } from '../lib/parse.js';
import { readJson, respond, sameSite } from '../lib/session.js';

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov' };
export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  const b = readJson(await request.text()) || {};
  if (/^[0-9a-f-]{36}$/.test(b.confirm || '')) return asOwner(request, 'confirm', async call => { await call('media_confirm', { type: b.kind === 'video' ? 'video' : 'image', media_id: b.confirm }); return { body: { ok: true } }; });
  const ext = TYPES[b.type];
  if (!ext) return respond(400, { error: 'type' });
  return asOwner(request, 'upload', async call => {
    const u = payload(await call('media_upload', { filename: `liine24-${Date.now()}.${ext}`, content_type: b.type })).uploads?.[0];
    if (!u || new URL(u.upload_url).origin !== 'https://upload.higgsfield.ai') throw new Error('Unknown upload address');
    return { body: { id: u.media_id, put: u.upload_url, url: u.url } };
  });
}
