import { AT, RT, drop, origin, respond } from '../lib/session.js';

export async function POST(request) {
  if (request.headers.get('origin') !== origin(request)) return respond(403, { error: 'origin' });
  return respond(200, { ok: true }, { cookies: [drop(AT), drop(RT)] });
}
