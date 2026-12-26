import { finishLogin } from '../lib/higgsfield.js';
import { BASE, PENDING, drop, origin, readCookies, readJson, respond, sessionCookies } from '../lib/session.js';

export async function GET(request) {
  const home = origin(request), q = new URL(request.url).searchParams;
  const pending = readJson(readCookies(request)[PENDING]);
  const back = (e, cookies = []) => respond(302, null, { location: `${home}${BASE}${e ? `?e=${e}` : ''}`, cookies: [drop(PENDING), ...cookies] });
  if (q.get('error')) { console.error('callback refused', q.get('error')); return back('refused'); }
  if (!pending || !q.get('code') || q.get('state') !== pending.state) return back('expired');
  if (q.get('iss') && q.get('iss') !== pending.issuer) return back('login');
  try {
    const tokens = await finishLogin({ code: q.get('code'), codeVerifier: pending.verifier, client: pending.client, redirectUri: `${home}${BASE}/api/callback` });
    return back('', sessionCookies(tokens, pending.client));
  } catch (e) {
    console.error('callback', e?.name, e?.message);
    return back('login');
  }
}
