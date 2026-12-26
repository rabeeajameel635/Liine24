// The Higgsfield tokens live only in HttpOnly cookies in the owner's browser. The server stores nothing.
export const AT = '__Host-hf_at', RT = '__Host-hf_rt', PENDING = '__Host-hf_login';

export function readCookies(request) {
  const out = {};
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* not ours */ }
  }
  return out;
}
export const readJson = v => { try { return JSON.parse(v); } catch { return null; } };
export const cookie = (name, value, maxAge) =>
  `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${Math.floor(maxAge)}; HttpOnly; Secure; SameSite=Lax`;
export const drop = name => cookie(name, '', 0);

export function sessionCookies(tokens, client, previousRefresh, at = { at: AT, rt: RT }) {
  const refresh = tokens.refresh_token || previousRefresh;
  const life = Number(tokens.expires_in) || 3600;
  const out = [cookie(at.at, tokens.access_token, Math.max(life - 60, 30))];
  if (refresh) out.push(cookie(at.rt, JSON.stringify({ refresh, client }), 180 * 86400));
  return out;
}

// The room lives inside liine24.com, behind its lock. One fixed address, never taken from the request.
export const BASE = '/higgs';
export const origin = request => process.env.APP_ORIGIN || (process.env.VERCEL ? 'https://liine24.com' : new URL(request.url).origin);
export const sameSite = request => request.headers.get('origin') === origin(request);
export function respond(status, body, { cookies = [], location } = {}) {
  const headers = new Headers({ 'cache-control': 'no-store' });
  if (location) headers.set('location', location);
  if (body !== null) headers.set('content-type', 'application/json; charset=utf-8');
  for (const c of cookies) headers.append('set-cookie', c);
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}
