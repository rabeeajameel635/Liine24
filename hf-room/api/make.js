// The only place that spends. It asks Higgsfield for the price first, and runs only at the price the owner pressed on.
import { asOwner } from '../lib/owner.js';
import { payload } from '../lib/parse.js';
import { Bad, toRequest } from '../lib/ask.js';
import { readJson, respond, sameSite } from '../lib/session.js';

export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  const b = readJson(await request.text());
  let r;
  try { r = toRequest(b || {}); } catch (e) { if (e instanceof Bad) return respond(400, { error: 'bad', why: e.message }); throw e; }
  const go = b.go === true;
  if (go && !(Number.isFinite(b.price) && b.price >= 0)) return respond(400, { error: 'bad', why: 'price' });
  return asOwner(request, go ? 'make' : 'price', async call => {
    const quote = payload(await call(`estimate_${r.kind}_cost`, { params: r.params }));
    const price = Number(quote.cost?.credits_exact ?? quote.cost?.credits);
    if (quote.cost == null || !Number.isFinite(price)) throw new Error('No price from Higgsfield');
    const changed = Object.keys(quote.adjustments || {}).map(k => k.replace('params.', ''));
    if (!go) return { body: { price, changed } };
    if (price > b.price) return { status: 409, body: { error: 'price', price } };
    const made = payload(await call(`generate_${r.kind}`, { params: r.params }));
    if (made.unlim_choice) return { status: 422, body: { error: 'refused', said: 'Higgsfield asked which balance to use. Nothing was started.' } };
    const list = [made.jobs, made.items, made.generations, made.results].find(Array.isArray) || [made];
    const ids = list.map(j => j?.id ?? j?.job_id).filter(i => /^[0-9a-f-]{36}$/i.test(i || ''));
    return { body: { ok: true, ids } };
  }, { spend: go });
}
