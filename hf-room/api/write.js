// Claude writes the owner's request again, in Arabic and English. It changes nothing by itself and never starts a generation.
import { MODELS, TOOLS, lookWords } from '../public/catalog.js';
import { match, rewrite, whyNot } from '../lib/crew.js';
import { letIn } from '../lib/pass.js';
import { readJson, respond, sameSite } from '../lib/session.js';
const FILE = /^https:\/\/(d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net\/[^\s"'<>]+$/;
const smaller = url => `https://liine24-hf-room.vercel.app/_vercel/image?url=${encodeURIComponent(url)}&w=1200&q=75`;
export async function POST(request) {
  if (!sameSite(request)) return respond(403, { error: 'origin' });
  if (!await letIn(request)) return respond(403, { error: 'lock' });
  const b = readJson(await request.text()) || {}, text = typeof b.prompt === 'string' ? b.prompt.trim() : '';
  if (!text || text.length > 4000 || !Object.hasOwn(TOOLS, b.tool) || !TOOLS[b.tool].models.includes(b.model)) return respond(400, { error: 'bad' });
  const m = MODELS[b.model], pictures = (Array.isArray(b.pictures) ? b.pictures : []).filter(u => typeof u === 'string' && FILE.test(u));
  try {
    if (typeof b.english === 'string' && b.english.trim()) return respond(200, await match({ ar: text, en: b.english.trim().slice(0, 4000) }));
    return respond(200, await rewrite({ text, kind: m.kind, tool: { video: 'a new video shot', image: 'a new picture', camera: 'filming an existing clip again with another camera', extend: 'what happens after an existing clip ends' }[b.tool], model: m.name, look: lookWords(b.look), ratio: TOOLS[b.tool].clip ? '' : m.ratios.includes(b.ratio) ? b.ratio : '', sec: m.sec && b.tool !== 'camera' && Number.isInteger(b.sec) ? b.sec : 0, refs: pictures.length, images: pictures.slice(0, 6).map(smaller) }));
  } catch (e) { const why = whyNot(e); console.error('write', why, e?.name, e?.statusCode || '', String(e?.message).slice(0, 300)); return respond(502, { error: 'claude', why }); }
}
