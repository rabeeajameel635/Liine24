import { asOwner } from '../lib/owner.js';
import { read } from '../lib/store.js';
import { toCredits, toFeed } from '../lib/parse.js';

export async function GET(request) {
  const q = new URL(request.url).searchParams, args = { size: 30, only_completed: false };
  if (['image', 'video', 'audio'].includes(q.get('type'))) args.type = q.get('type');
  if (/^\d+(\.\d+)?$/.test(q.get('cursor') || '')) args.cursor = q.get('cursor');
  return asOwner(request, 'feed', async call => {
    const [feed, credits, kept] = await Promise.all([call('show_generations', args).then(toFeed), args.cursor ? null : call('balance').then(toCredits).catch(() => null), read('folders').catch(() => null)]);
    const gone = new Set((kept?.doc.bin || []).map(i => i.id)); feed.items = feed.items.filter(i => !gone.has(i.id));
    return { body: { ...feed, credits } };
  });
}
