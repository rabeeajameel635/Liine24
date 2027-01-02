// Higgsfield's own demo videos, to look at and borrow the move from.
import { asOwner } from '../lib/owner.js';
import { payload } from '../lib/parse.js';
import { respond } from '../lib/session.js';
const KIND = ['all', 'motion', 'effects', 'product-shot'], ours = v => (/^https:\/\/([a-z0-9-]+\.)*(higgsfield\.ai|cloudfront\.net)\//.test(v || '') ? v : null);
export async function GET(request) {
  const q = new URL(request.url).searchParams, kind = q.get('kind') || 'all', at = q.get('cursor') || '0';
  if (!KIND.includes(kind) || !/^\d{1,5}$/.test(at)) return respond(400, { error: 'bad' });
  return asOwner(request, 'shows', async call => {
    const p = payload(await call('get_presets', { source: 'viral', limit: 24, cursor: Number(at), ...(kind !== 'all' && { category: kind }) }));
    const items = (p.items || p.presets || []).filter(i => ours(i.preview_url)).map(i => ({ id: String(i.id), name: String(i.name), about: String(i.description || ''), video: ours(i.preview_url), pic: ours(i.thumbnail_url), wide: Number(i.preview_width) || 9, tall: Number(i.preview_height) || 16 }));
    return { body: { items, next: p.next_cursor == null || p.next_cursor === '' ? null : String(p.next_cursor), total: Number(p.total) || null } };
  });
}
