import { isUnauthorized, refresh, withHiggsfield } from '../lib/higgsfield.js';
import { toCredits, toFeed } from '../lib/parse.js';
import { AT, RT, drop, readCookies, readJson, respond, sessionCookies } from '../lib/session.js';

const TYPES = new Set(['image', 'video', 'audio']);
const signedOut = () => respond(401, { error: 'connect' }, { cookies: [drop(AT), drop(RT)] });

export async function GET(request) {
  const q = new URL(request.url).searchParams, jar = readCookies(request);
  const args = { size: 30, only_completed: false };
  if (TYPES.has(q.get('type'))) args.type = q.get('type');
  if (/^\d+(\.\d+)?$/.test(q.get('cursor') || '')) args.cursor = q.get('cursor');

  const session = readJson(jar[RT]);
  let access = jar[AT], cookies = [], renewed = false;
  const renew = async () => {
    const t = await refresh(session);
    access = t.access_token; renewed = true;
    cookies = sessionCookies(t, session.client, session.refresh);
  };
  const load = () => withHiggsfield(access, async call => {
    const [feed, credits] = await Promise.all([
      call('show_generations', args).then(toFeed),
      args.cursor ? null : call('balance').then(toCredits).catch(() => null),
    ]);
    return { ...feed, credits };
  });
  try {
    if (!access) { if (!session?.refresh) return signedOut(); await renew(); }
    let data;
    try { data = await load(); } catch (e) {
      if (!isUnauthorized(e) || renewed || !session?.refresh) throw e;
      await renew(); data = await load();
    }
    return respond(200, data, { cookies });
  } catch (e) {
    console.error('feed', e?.name, e?.message);
    if (isUnauthorized(e) || /InvalidGrant|InvalidClient|UnauthorizedClient/.test(e?.name || '')) return signedOut();
    return respond(502, { error: 'higgsfield' }, { cookies }); // keep the renewed sign-in even when the read failed
  }
}
