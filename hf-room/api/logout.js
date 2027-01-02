// Signs out everywhere, because there is only one sign-in.
import { HF } from '../lib/higgsfield.js';
import { forget } from '../lib/keep.js';
import { letIn } from '../lib/pass.js';
import { respond, sameSite } from '../lib/session.js';

export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  await forget(HF);
  return respond(200, { ok: true });
}
