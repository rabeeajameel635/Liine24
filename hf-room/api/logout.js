import { AT, RT, drop, respond, sameSite } from '../lib/session.js';

export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  return respond(200, { ok: true }, { cookies: [drop(AT), drop(RT)] });
}
