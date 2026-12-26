import { randomBytes } from 'node:crypto';
import { beginLogin } from '../lib/higgsfield.js';
import { BASE, PENDING, cookie, origin, respond } from '../lib/session.js';

export async function GET(request) {
  const home = origin(request);
  try {
    const state = randomBytes(24).toString('base64url');
    const l = await beginLogin(`${home}${BASE}/api/callback`, state);
    const pending = JSON.stringify({ state, verifier: l.codeVerifier, client: l.client, issuer: l.issuer });
    return respond(302, null, { location: l.authorizationUrl.href, cookies: [cookie(PENDING, pending, 600)] });
  } catch (e) {
    console.error('login', e?.name, e?.message);
    return respond(302, null, { location: `${home}${BASE}?e=login` });
  }
}
