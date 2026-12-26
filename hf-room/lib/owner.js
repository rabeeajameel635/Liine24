// Runs work with the owner's one sign-in, and renews it once when it has run out.
import { HF, Refused, isUnauthorized, withHiggsfield } from './higgsfield.js';
import { held, hold, renew } from './keep.js';
import { letIn } from './pass.js';
import { drop, readCookies, readJson, respond } from './session.js';
import { read } from './store.js';

// A device that signed in before 26 Dec still has its own sign-in in a cookie. The first one to arrive hands it over.
async function adopt(at, jar) {
  const old = readJson(jar[at.rt]);
  return old?.refresh && !await read(`sign/${at.id}`) ? hold(at, { access_token: jar[at.at] || '', refresh_token: old.refresh, expires_in: 60 }, old.client) : null;
}
export async function asOwner(request, label, work, options = {}) {
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const at = options.at || HF, jar = readCookies(request), cookies = [at.at, at.rt].filter(n => n in jar).map(drop);
  const signedOut = () => respond(401, { error: 'connect' }, { cookies });
  try {
    let s = await held(at) || await adopt(at, jar), renewed = false;
    if (s && (!s.access || s.until < Date.now())) { s = await renew(at, s); renewed = true; }
    if (!s) return signedOut();
    let out;
    try { out = await withHiggsfield(s.access, work, options); } catch (e) {
      // A 401 means nothing ran, so asking again cannot spend twice. No other failure is repeated.
      if (e instanceof Refused || !isUnauthorized(e) || renewed) throw e;
      s = await renew(at, s); if (!s) return signedOut();
      out = await withHiggsfield(s.access, work, options);
    }
    return respond(out.status || 200, out.body, { cookies });
  } catch (e) {
    console.error(label, e?.name, e?.message);
    if (e instanceof Refused) return respond(422, { error: 'refused', said: e.message });
    if (isUnauthorized(e)) return signedOut();
    return respond(502, { error: at === HF ? 'higgsfield' : 'away' });
  }
}
