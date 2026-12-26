// The way in to a house and back: Higgsfield and Suno use the same two steps.
import { randomBytes } from 'node:crypto';
import { beginLogin, finishLogin } from './higgsfield.js';
import { arrived, held, hold, waitFor } from './keep.js';
import { letIn } from './pass.js';
import { origin, respond } from './session.js';

export async function goIn(request, at) {
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const home = origin(request);
  try {
    if (await held(at)) return respond(302, null, { location: home + at.home('') }); // already in: a page left open only looked signed out
    const state = randomBytes(24).toString('base64url'), l = await beginLogin(home + at.back, state, at);
    await waitFor(state, { house: at.id, verifier: l.codeVerifier, client: l.client, issuer: l.issuer });
    return respond(302, null, { location: l.authorizationUrl.href });
  } catch (e) { console.error('login', at.id, e?.name, e?.message); return respond(302, null, { location: home + at.home('login') }); }
}
export async function comeBack(request, at) {
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const home = origin(request), q = new URL(request.url).searchParams, to = e => { if (e) console.error('callback', at.id, e); return respond(302, null, { location: home + at.home(e) }); };
  try {
    if (q.get('error')) { console.error('callback said', q.get('error')); return to('refused'); }
    const w = await arrived(q.get('state'));
    if (!w || w.house !== at.id || !q.get('code')) return to(await held(at) ? '' : 'expired'); // the phone may open the same way back twice
    if (q.get('iss') && q.get('iss') !== w.issuer) return to('login');
    await hold(at, await finishLogin({ code: q.get('code'), codeVerifier: w.verifier, client: w.client, redirectUri: home + at.back }, at), w.client);
    return to('');
  } catch (e) { console.error('callback', e?.name, e?.message); return to('login'); }
}
