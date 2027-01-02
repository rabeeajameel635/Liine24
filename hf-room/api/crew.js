// Sends one member of the crew to work on a card. The answer lands on the card by itself, so the page may close meanwhile.
import { waitUntil } from '@vercel/functions';
import { readJson, respond, sameSite } from '../lib/session.js';
import { letIn } from '../lib/pass.js';
import { all, change, read } from '../lib/store.js';
import { MODEL, check, design, news, whyNot } from '../lib/crew.js';
import { DOES, NEWS } from '../lines/plan.js';
import { ID } from './lines.js';
const GATE = 'https://ai-gateway.vercel.sh/v1';

// Is the door to the models open? Looking costs nothing.
export async function GET(request) {
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const token = request.headers.get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN;
  if (!token) return respond(200, { door: 'none' });
  const ask = p => fetch(GATE + p, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(9000) });
  try {
    const [c, m] = await Promise.all([ask('/credits'), ask('/models?include_availability')]);
    if (!c.ok) { console.warn('door', c.status); return respond(200, { door: 'shut' }); }
    const { balance } = await c.json(), list = m.ok ? (await m.json()) : { data: [] };
    const can = Object.fromEntries(Object.entries(MODEL).map(([who, id]) => { const e = list.data.find(x => x.id === id)?.model_eligibility; return [who, e ? e.status : 'unknown']; }));
    console.log('door', JSON.stringify({ can, why: Object.values(MODEL).map(id => list.data.find(x => x.id === id)?.model_eligibility?.reason), account: list.request_context_availability }));
    return respond(200, { door: 'open', balance: Number(balance), can });
  } catch (e) { console.warn('door', e?.name); return respond(200, { door: 'shut' }); }
}

const NAME = { news: 'Grok', check: 'Claude', design: 'GPT' };
export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const b = readJson(await request.text()) || {};
  if (!ID.test(b.id || '') || !Object.hasOwn(NAME, b.job)) return respond(400, { error: 'bad' });
  if ((await read('show'))?.doc.off?.[DOES[b.job]]) return respond(423, { error: 'muted' });
  const key = `ep/${b.id}`, run = `${Date.now()}${Math.random()}`; let taken = null, why = null;
  const e = await change(key, d => {
    taken = why = null;
    if (d.job?.state === 'working' && Date.now() - d.job.at < 33e4) { taken = true; return; }
    if (b.job === 'check' && !NEWS.every(n => d.parts[n].head)) { why = 'news'; return; }
    if (b.job === 'design' && !d.ok?.news) { why = 'gate'; return; }
    d.job = { what: b.job, who: NAME[b.job], state: 'working', at: Date.now(), run };
  });
  if (!e) return respond(404, { error: 'none' });
  if (taken) return respond(409, { error: 'working' });
  if (why) return respond(400, { error: 'bad', why });
  const work = (async () => {
    let done;
    try {
      if (b.job === 'news') {
        const avoid = (await all('ep/')).filter(x => x.id !== b.id).slice(0, 12).flatMap(x => NEWS.map(n => x.parts[n].head)).filter(Boolean);
        const found = await news(avoid); done = d => { d.parts = found; d.ok = {}; delete d.checked; };
      } else if (b.job === 'check') {
        const seen = await check(e.parts); done = d => { for (const n of NEWS) d.parts[n] = { ...d.parts[n], ...seen[n] }; d.checked = Date.now(); d.ok = {}; };
      } else { const html = await design(e.how, String(b.note || '').slice(0, 600)); done = d => { d.how = { ...d.how, html }; delete d.ok.final; }; }
    } catch (x) { const code = whyNot(x); console.error('crew', b.job, code, x?.name, x?.statusCode || '', String(x?.message).slice(0, 300)); done = d => { d.job = { ...d.job, state: 'failed', why: code }; }; }
    await change(key, d => {
      if (d.job?.run !== run) return; // a newer run owns the card now
      done(d); if (d.job.state === 'working') { d.job = null; d.log = [...(d.log || []), { who: NAME[b.job], what: { news: 'جاب الأخبار', check: 'فحص وكتب الإخراج', design: 'صمّم الفكرة' }[b.job], at: Date.now() }].slice(-40); }
    });
  })().catch(x => console.error('crew card', x?.message));
  if (process.env.VERCEL) waitUntil(work);
  return respond(202, { ok: true });
}
