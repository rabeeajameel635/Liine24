// The cards: read them, and change one thing at a time. Nothing here spends.
import { readJson, respond, sameSite } from '../lib/session.js';
import { letIn } from '../lib/pass.js';
import { all, change, read, remove } from '../lib/store.js';
import { CREW, FACTS, NEWS, TEXT, blank, ready } from '../lines/plan.js';
import { IDEAS } from '../lines/ideas.js';
export const ID = /^\d{8}-[ap]m-[a-z0-9]{4}$/;
const MEDIA = /^https:\/\/(d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net\/[^\s"'<>]+$/;
const slim = e => (e.how?.html ? { ...e, how: { ...e.how, html: true } } : e);
const show = async () => (await read('show'))?.doc || { refs: { slab: {}, look: {} }, intro: {} };
class No extends Error {}

export async function GET(request) {
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const id = new URL(request.url).searchParams.get('id');
  if (id) { const r = ID.test(id) && await read(`ep/${id}`); return r ? respond(200, { edition: slim(r.doc) }) : respond(404, { error: 'none' }); }
  const [editions, s] = await Promise.all([all('ep/'), show()]);
  return respond(200, { editions: editions.map(slim).sort((a, b) => b.id.localeCompare(a.id)), show: s });
}

const media = m => { if (m === null) return null; if (!m || typeof m.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(m.id) || !MEDIA.test(m.url)) throw new No('media'); return { id: m.id, url: m.url, at: Date.now() }; };
const asked = a => { if (a === null) return null; if (!a || !['image', 'clip'].includes(a.kind) || typeof a.prompt !== 'string') throw new No('ask'); return { kind: a.kind, prompt: a.prompt.slice(0, 5000), id: /^[0-9a-f-]{36}$/i.test(a.id || '') ? a.id : null, at: Date.now() }; };
const put = (p, set) => {
  for (const [k, v] of Object.entries(set || {})) {
    if (k === 'image' || k === 'clip') p[k] = media(v);
    else if (k === 'ask') p.ask = asked(v);
    else if (Object.hasOwn(TEXT, k) && typeof v === 'string') { const t = v.trim().slice(0, TEXT[k]); if (k === 'link' && t && !/^https:\/\/\S+$/.test(t)) throw new No('link'); p[k] = t; }
    else throw new No(k);
  }
};
const note = (e, who, what) => { e.log = [...(e.log || []), { who, what, at: Date.now() }].slice(-40); };

export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const b = readJson(await request.text()) || {};
  try {
    if (b.op === 'new') {
      if (!['am', 'pm'].includes(b.slot) || !/^\d{8}$/.test(b.day)) throw new No('new');
      const list = await all('ep/'), used = new Set(list.map(e => e.how?.idea)), id = `${b.day}-${b.slot}-${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`;
      const idea = IDEAS.find(i => !used.has(i.id)) || IDEAS[list.length % IDEAS.length];
      const e = await change(`ep/${id}`, d => note(d, 'رَبيع', 'فتح الحلقة'), () => ({ ...blank(id, Math.max(0, ...list.map(x => x.n || 0)) + 1, b.slot), how: { idea: idea.id, title: idea.title, beats: idea.beats } }));
      return respond(200, { edition: slim(e) });
    }
    if (b.op === 'mute') { if (!Object.hasOwn(CREW, b.who) || typeof b.off !== 'boolean') throw new No('who'); return respond(200, { show: await change('show', d => { d.off = { ...d.off, [b.who]: b.off }; }, () => ({ refs: { slab: {}, look: {} }, intro: {} })) }); }
    if (b.op === 'show') return respond(200, { show: await change('show', d => { if (!['slab', 'look', 'intro'].includes(b.part)) throw new No('part'); put(b.part === 'intro' ? d.intro : d.refs[b.part], b.set); }, () => ({ refs: { slab: {}, look: {} }, intro: {} })) });
    if (!ID.test(b.id || '')) throw new No('id');
    if (b.op === 'delete') { await remove(`ep/${b.id}`); return respond(200, { ok: true }); }
    const e = await change(`ep/${b.id}`, d => {
      if (b.op === 'part') {
        if (!NEWS.includes(b.part)) throw new No('part');
        const p = d.parts[b.part], was = JSON.stringify(FACTS.map(k => p[k] || ''));
        put(p, b.set);
        if (JSON.stringify(FACTS.map(k => p[k] || '')) !== was) { d.ok = {}; delete d.flow; if (p.check) p.check = { verdict: 'edited', why: 'تعدّل بإيدك بعد الفحص.', at: Date.now() }; }
        if ('clip' in b.set || 'image' in b.set) delete d.ok.final;
      } else if (b.op === 'write') { // Claude, working from the chat, writes its check straight onto the cards
        for (const n of NEWS) if (b.parts?.[n]) { const { check, ...set } = b.parts[n]; put(d.parts[n], set); if (['ok', 'fixed', 'weak'].includes(check?.verdict)) d.parts[n].check = { verdict: check.verdict, why: String(check.why || '').slice(0, 300), at: Date.now() }; }
        if (b.flow !== undefined) { if (!Array.isArray(b.flow) || b.flow.length !== 2 || !b.flow.every(t => typeof t === 'string' && t.trim() && t.length <= 4000)) throw new No('flow'); d.flow = b.flow.map(t => t.trim()); }
        if (NEWS.every(n => ready(d.parts[n]) && d.parts[n].check)) d.checked = Date.now();
        d.ok = {}; note(d, 'Claude', 'كتب الأخبار والإخراج');
      } else if (b.op === 'idea') {
        const i = IDEAS.find(x => x.id === b.idea); if (!i) throw new No('idea');
        d.how = { idea: i.id, title: i.title, beats: i.beats }; delete d.ok.final;
      } else if (b.op === 'ok') {
        if (b.gate === 'news') { if (!NEWS.every(n => ready(d.parts[n]))) throw new No('unfinished'); d.ok.news = Date.now(); note(d, 'رَبيع', 'اعتمد الأخبار'); }
        else if (b.gate === 'final') { if (!d.ok.news || !d.how?.html || !NEWS.every(n => d.parts[n].clip?.url)) throw new No('unfinished'); d.ok.final = Date.now(); note(d, 'رَبيع', 'اعتمد الحلقة'); }
        else throw new No('gate');
      } else throw new No('op');
    });
    return e ? respond(200, { edition: slim(e) }) : respond(404, { error: 'none' });
  } catch (x) {
    if (x instanceof No) return respond(400, { error: 'bad', why: x.message });
    console.error('lines', x?.name, x?.message); return respond(502, { error: 'store' });
  }
}
