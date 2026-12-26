// Only liine24.com may reach the control room: its lock is checked there, and the site then signs the request
// with the identity Vercel gives it. No shared secret exists, so there is none to leak.
import { createRemoteJWKSet, decodeJwt, jwtVerify } from 'jose';
const SITE = 'prj_YejX0NEN44FRYYf7AfBtlNtkpFaZ', TEAM = 'team_8C9emOoYT2n7YkITNWY8VYF6';
const keys = new Map();
export async function letIn(request, { keysFor, always = false } = {}) {
  if (!process.env.VERCEL && !always) return true; // on a developer's own machine there is no lock
  try {
    const token = request.headers.get('x-liine-pass'), iss = decodeJwt(token).iss;
    if (!/^https:\/\/oidc\.vercel\.com(\/[a-z0-9-]+)?$/.test(iss)) return false;
    if (!keys.has(iss)) keys.set(iss, keysFor || createRemoteJWKSet(new URL(`${iss}/.well-known/jwks`)));
    const { payload: p } = await jwtVerify(token, keysFor || keys.get(iss), { issuer: iss, algorithms: ['RS256'] });
    const ok = p.project_id === SITE && p.owner_id === TEAM && p.environment === 'production';
    if (!ok) console.warn('pass', p.project, p.environment);
    return ok;
  } catch (e) { console.warn('pass', e?.code || e?.name); return false; }
}
