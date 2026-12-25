import { randomBytes } from 'node:crypto';
import { beginLogin } from '../lib/higgsfield.js';
import { PENDING, cookie, origin, respond } from '../lib/session.js';

export async function GET(request) {
  const home = origin(request);
  // Sign-in cookies belong to one address: start from it.
  if (new URL(request.url).host !== new URL(home).host) return respond(302, null, { location: `${home}/api/login` });
  try {
    const state = randomBytes(24).toString('base64url');
    const l = await beginLogin(`${home}/api/callback`, state);
    const pending = JSON.stringify({ state, verifier: l.codeVerifier, client: l.client, issuer: l.issuer });
    return respond(302, null, { location: l.authorizationUrl.href, cookies: [cookie(PENDING, pending, 600)] });
  } catch (e) {
    console.error('login', e?.name, e?.message);
    return respond(302, null, { location: `${home}/?e=login` });
  }
}
