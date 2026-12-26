// One picture or clip, with the words it was made from. The list Higgsfield sends has no prompts, so they are asked for one at a time.
import { asOwner } from '../lib/owner.js';
import { toWords } from '../lib/parse.js';
import { respond } from '../lib/session.js';

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return respond(400, { error: 'bad' });
  return asOwner(request, 'job', async call => ({ body: { id, prompt: toWords(await call('job_display', { id }), id) } }));
}
