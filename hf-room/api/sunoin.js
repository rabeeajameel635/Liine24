import { randomBytes } from 'node:crypto';
import { SUNO, beginLogin } from '../lib/higgsfield.js';
import { cookie, origin, respond } from '../lib/session.js';
export async function GET(request) {
  const home = origin(request);
  try {
    const state = randomBytes(24).toString('base64url'), l = await beginLogin(`${home}/lines/api/sunoback`, state, SUNO);
    return respond(302, null, { location: l.authorizationUrl.href, cookies: [cookie(SUNO.pending, JSON.stringify({ state, verifier: l.codeVerifier, client: l.client, issuer: l.issuer }), 600)] });
  } catch (e) { console.error('suno login', e?.name, e?.message); return respond(302, null, { location: `${home}/lines?suno=no` }); }
}
