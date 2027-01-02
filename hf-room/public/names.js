// A name and a shape for every piece of work. The name comes from the words it was made with, the shape from the picture itself,
// and both are remembered on this device, so the next visit opens with everything in its place.
const KEY = 'hf-known', MOST = 900; let all = {}, later;
try { all = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* a private window remembers nothing */ }
const learn = (id, what) => { const old = all[id]; delete all[id]; all[id] = { ...old, ...what }; clearTimeout(later); later = setTimeout(() => { const l = Object.entries(all); if (l.length > MOST) all = Object.fromEntries(l.slice(-MOST)); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* full */ } }, 600); };

/* The shape: width over height */
export const ratio = it => it.n || all[it.id]?.n || 0;
const keep = (it, w, h) => { if (!(w > 0 && h > 0)) return 0; const n = Math.round(w / h * 1000) / 1000; if (Math.abs(n - (all[it.id]?.n || 0)) > .01) learn(it.id, { n }); return n; };
// Gives the place its shape now, and corrects it when the picture itself arrives.
export function shape(node, it, media) {
  const set = n => n && node.style.setProperty('--n', Math.max(.5, Math.min(2.4, n))); set(ratio(it));
  if (media?.tagName === 'IMG') media.addEventListener('load', () => /^data:/.test(media.currentSrc || media.src) || set(keep(it, media.naturalWidth, media.naturalHeight)));
  else if (media?.tagName === 'VIDEO') media.addEventListener('loadedmetadata', () => set(keep(it, media.videoWidth, media.videoHeight)));
  return node;
}
// Asks a picture for its shape before anything is drawn. It never waits longer than two seconds and a half.
export const measure = it => (ratio(it) ? Promise.resolve(ratio(it)) : new Promise(ok => {
  setTimeout(ok, 2500, 0);
  if (it.type === 'video') { const v = document.createElement('video'); v.muted = true; v.preload = 'metadata'; v.onloadedmetadata = () => { ok(keep(it, v.videoWidth, v.videoHeight)); v.removeAttribute('src'); }; v.onerror = () => ok(0); v.src = it.url; }
  else { const i = new Image(); i.onload = () => ok(keep(it, i.naturalWidth, i.naturalHeight)); i.onerror = () => ok(0); i.src = it.thumb || it.url; }
}));

/* The name: the first words that say what is in the picture. Technical openings are passed over. */
const KIND = 'photograph|photo|picture|image|shot|frame|still|film still|video|clip|drawing|render|portrait', SIZE = 'single|vertical|horizontal|wide|professional|cinematic|realistic|photorealistic|high-end|4k';
const DULL = /^(start(s|ing)? (exactly )?(on|from)|one (single )?continuous|continuous shot|what (each|every)|@?(image|video|reference|ref)\s?\d|use (the|image)|keep |camera|lens|sound|audio|music|rules?|avoid|style|locked|physics|layout|the layout|format|aspect|no |light(ing)?:|performance|quality|resolution|\d+ ?(seconds?|s)\b\.?$)/i;
const OPEN = new RegExp(`^(create|generate|make|draw|design)?\\s*((an?|one|the)\\s+)?((${SIZE}),?\\s+)*((${KIND})s?\\s*(:|\\s(of|showing)\\s)\\s*)?((an?|one|the)\\s+)?`, 'i');
export function nameOf(words) {
  const text = String(words || '').replace(/<<<[^>]*>>>|[*_#`"“”«»]/g, '').trim(); if (!text) return '';
  // «The moment: …» and the first timed beat say what happens better than the opening does.
  const told = /(?:^|\n)\s*(?:the (?:moment|scene|shot|action)|scene|action|المشهد|اللقطة|الفكرة)\s*:\s*([^\n]{6,})/i.exec(text)?.[1], beat = /(?:^|\n)\s*0(?:\.0)?\s*(?:s|sec)?\s*(?:-|–|to|إلى)\s*[\d.]+\s*(?:s|sec|seconds)?\s*:\s*([^\n]{6,})/i.exec(text)?.[1];
  const lines = text.split(/\n+|(?<=[.!?؟])\s+/).map(s => s.trim()).filter(s => s.length > 3), said = lines.find(s => !DULL.test(s) && !/@image/i.test(s));
  let s = told || (DULL.test(lines[0] || '') ? beat || said : said || beat) || lines[0] || text;
  s = s.replace(/^\d+(\.\d+)?\s*(seconds|sec|s)\s+of\s+/i, '').replace(/^(one|two|three|four|five|six|seven|eight|ten|twelve|fifteen|sixteen|thirty)\s+seconds\s+of\s+/i, '').replace(OPEN, m => (m.length < s.length - 4 ? '' : m));
  // One thought is enough: the name stops at the first pause that leaves at least two words.
  const cut = [...s.matchAll(/[,،:;.؛!?؟(]|\s[-–]\s|\s(?:and|with|while)\s/gi)].find(m => s.slice(0, m.index).trim().split(/\s+/).length > (/[,،]/.test(m[0]) ? 2 : 1)); if (cut) s = s.slice(0, cut.index);
  const list = s.trim().split(/\s+/); let out = ''; for (const w of list) { if (out && (out + ' ' + w).length > 34) break; out += (out ? ' ' : '') + w; }
  if (out.length < s.trim().length) out = out.replace(/(\s+(a|an|the|of|in|on|at|to|is|are|for|from|by|as|into|over|behind|her|his|their|و|في|من|على|مع|عن))+$/i, '').replace(/^(\S+\s+\S+.*?)\s(?:in|on|at|over|under|into|from|by|في|على)\s\S+(?:\s\S+)?$/i, '$1');
  return out && out[0].toUpperCase() + out.slice(1);
}
const KINDS = { video: 'فيديو', image: 'صورة', audio: 'صوت' };
export const known = it => { const now = nameOf(it.prompt); if (now && now !== all[it.id]?.t) learn(it.id, { t: now }); return now || all[it.id]?.t || ''; };
// Writes the name. When the words did not come with the list they are asked for once, one at a time, and only for what is on the screen.
export function call(node, it) {
  const t = known(it); node.dir = 'auto'; node.textContent = t || KINDS[it.type] || 'ملف';
  if (!t && all[it.id]?.t !== '' && /^[0-9a-f-]{36}$/i.test(it.id)) { node.asks = it; watch.observe(node); } return node;
}
const line = []; let going = false, misses = 0;
const watch = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { watch.unobserve(e.target); line.push(e.target); } next(); }, { rootMargin: '120px' });
async function next() {
  if (going || !line.length || misses > 2) return; going = true; const node = line.shift(), it = node.asks;
  if (node.isConnected && !known(it) && all[it.id]?.t !== '') {
    const go = () => fetch(`/higgs/api/job?id=${it.id}`), r = await (navigator.locks ? navigator.locks.request('hf-feed', go) : go()).catch(() => null), d = r?.ok ? await r.json().catch(() => null) : null;
    if (d) { misses = 0; it.prompt ||= d.prompt || ''; learn(it.id, { t: nameOf(d.prompt) }); } else misses++;
  }
  const t = known(it); if (t) node.textContent = t; going = false; next();
}
