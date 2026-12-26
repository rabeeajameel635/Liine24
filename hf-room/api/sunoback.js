import { SUNO, finishLogin } from '../lib/higgsfield.js';
import { drop, origin, readCookies, readJson, respond, sessionCookies } from '../lib/session.js';
export async function GET(request) {
  const home = origin(request), q = new URL(request.url).searchParams, p = readJson(readCookies(request)[SUNO.pending]);
  const back = (ok, cookies = []) => respond(302, null, { location: `${home}/lines?suno=${ok}`, cookies: [drop(SUNO.pending), ...cookies] });
  if (q.get('error')) console.error('suno refused', q.get('error'));
  if (!p || !q.get('code') || q.get('state') !== p.state || (q.get('iss') && q.get('iss') !== p.issuer)) return back('no');
  try { return back('yes', sessionCookies(await finishLogin({ code: q.get('code'), codeVerifier: p.verifier, client: p.client, redirectUri: `${home}/lines/api/sunoback` }, SUNO), p.client, null, SUNO)); }
  catch (e) { console.error('suno callback', e?.name, e?.message); return back('no'); }
}
