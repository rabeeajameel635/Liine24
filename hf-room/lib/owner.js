// Runs work as the signed-in owner, and renews the sign-in once when it has run out.
import { Refused, isUnauthorized, refresh, withHiggsfield } from './higgsfield.js';
import { AT, RT, drop, readCookies, readJson, respond, sessionCookies } from './session.js';

export async function asOwner(request, label, work, options) {
  const jar = readCookies(request), session = readJson(jar[RT]);
  let access = jar[AT], cookies = [], renewed = false;
  const signedOut = () => respond(401, { error: 'connect' }, { cookies: [drop(AT), drop(RT)] });
  const renew = async () => { const t = await refresh(session); access = t.access_token; renewed = true; cookies = sessionCookies(t, session.client, session.refresh); };
  try {
    if (!access) { if (!session?.refresh) return signedOut(); await renew(); }
    let out;
    try { out = await withHiggsfield(access, work, options); } catch (e) {
      // A 401 means nothing ran, so asking again cannot spend twice. No other failure is repeated.
      if (e instanceof Refused || !isUnauthorized(e) || renewed || !session?.refresh) throw e;
      await renew(); out = await withHiggsfield(access, work, options);
    }
    return respond(out.status || 200, out.body, { cookies });
  } catch (e) {
    console.error(label, e?.name, e?.message);
    if (e instanceof Refused) return respond(422, { error: 'refused', said: e.message }, { cookies });
    if (isUnauthorized(e) || /InvalidGrant|InvalidClient|UnauthorizedClient/.test(e?.name || '')) return signedOut();
    return respond(502, { error: 'higgsfield' }, { cookies }); // keep the renewed sign-in even when the call failed
  }
}
