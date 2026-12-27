import { MODELS, TOOLS, LOOK } from './catalog.js';
import { calm, cover, film, roll } from './films.js';
import { frame, zoom } from './ios.js';
import { filmRoom } from './film.js';
import { dim, shine } from './light.js';
import { picture, said, small, still } from './picture.js';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

const items = new Map(), cards = new Map();
let pend = 0, type = '', next = null, busy = false, timer = 0, round = 0, ok = 0, failing = false;
// Everything newer than the last visit gets a "new" mark. The first visit marks nothing.
const seen = Number(store.get('hf-seen')) || Infinity;

const day = at => { if (!at) return 'بدون تاريخ'; const d = new Date(at), n = new Date(), gap = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return gap === 0 ? 'اليوم' : gap === 1 ? 'مبارح' : d.toLocaleDateString('ar-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }); };
const clock = at => (at ? new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
const pretty = m => (m || 'هيغزفيلد').replace(/_(\d+)_(\d+)/g, ' $1.$2').replace(/_/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase());
const title = it => `${{ video: 'فيديو', image: 'صورة', audio: 'صوت' }[it.type] || 'ملف'} ${pretty(it.model)}، ${day(it.at)} ${clock(it.at)}`;
function toast(t) { const n = $('toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => n.classList.remove('on'), 2200); }

// Videos load their first frame only when their card comes near the screen.
const near = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { e.target.src = e.target.dataset.src; near.unobserve(e.target); } }, { rootMargin: '300px' });

function card(it, tap = open) {
  const b = el('button', `card ${it.state}`), pic = el('span', 'pic'), name = el('span', 'name');
  b.type = 'button';
  if (it.state === 'working') { pic.append(el('span', '', 'عم يشتغل…')); tap = remake; }
  else if (it.state === 'failed' || !it.url) { pic.append(el('span', '', 'ما زبطت')); b.disabled = true; }
  else if (it.type === 'image') {
    pic.append(still(it, title(it), 640, { gone: i => i.replaceWith(el('span', '', 'الصورة ما فتحت')) }));
  } else if (it.type === 'video') {
    const v = el('video'); v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.tabIndex = -1; v.dataset.src = `${it.url}#t=0.1`;
    if (it.thumb) v.poster = it.thumb;
    near.observe(v); pic.append(v, el('span', 'play'));
  } else pic.append(it.type === 'audio' ? '' : el('span', '', '3D'), el('span', 'play'));
  if (it.state === 'done' && it.at > seen) pic.append(el('span', 'new', 'جديد'));
  if (it.type === 'audio' && it.state === 'done') { b.classList.add('sound'); const model = el('b', '', pretty(it.model)); model.dir = 'ltr'; name.append(model); pic.append(name); }
  b.append(pic);
  b.setAttribute('aria-label', `${{ video: 'فيديو', image: 'صورة', audio: 'صوت' }[it.type] || 'ملف'} ${pretty(it.model)} ${clock(it.at)}`);
  b.onclick = () => tap(it, b);
  return b;
}
function draw() {
  const groups = new Map();
  for (const it of [...items.values()].sort((a, b) => (b.at || 0) - (a.at || 0))) { const d = day(it.at); if (!groups.has(d)) groups.set(d, []); groups.get(d).push(it); }
  const kept = new Set();
  // Cards that did not change stay in place, so a refresh never restarts a video or moves the page.
  const box = $('days'); let at = box.firstChild;
  for (const [d, list] of groups) {
    let sec = [...box.children].find(s => s.dataset.day === d);
    if (!sec) { sec = el('section', 'day'); sec.dataset.day = d; sec.append(el('h2', '', d), el('div', 'grid')); }
    const lost = list.filter(i => i.state === 'failed').length; sec.firstChild.replaceChildren(d, ...(lost ? [Object.assign(el('button', '', lost === 1 ? 'وحدة ما زبطت، عدّلها' : `${lost} ما زبطوا، عدّل آخر وحدة`), { type: 'button', onclick: () => remake(list.find(i => i.state === 'failed')) })] : []));
    if (sec !== at) box.insertBefore(sec, at); else at = at.nextSibling;
    const grid = sec.lastChild; let spot = grid.firstChild;
    for (const it of list) {
      if (it.state === 'failed') continue;
      const key = `${it.state}|${it.url}`; let c = cards.get(it.id);
      if (!c || c.key !== key) { const node = card(it); if (c) { if (c.node === spot) spot = node; c.node.replaceWith(node); } c = { key, node }; cards.set(it.id, c); }
      if (c.node !== spot) grid.insertBefore(c.node, spot); else spot = spot.nextSibling;
      kept.add(it.id);
    }
  }
  for (const [id, c] of cards) if (!kept.has(id)) { c.node.remove(); cards.delete(id); }
  for (const s of [...box.children]) if (!s.lastChild.children.length) s.remove();
  $('empty').hidden = !!inside || items.size > 0;
  covers(); follow();
}
// Before the sign-in there is no work of the owner's to show, so Higgsfield's own demo films play: one at a time on a phone, side by side on a wide screen.
let reel = null;
function gateShow() {
  if (reel) return reel.go(); const wide = matchMedia('(min-width:800px)'); let at = 0, clock;
  const films = ['frozen', 'blue', 'tea', 'castle'].map(film);
  const show = n => { at = n % films.length; films.forEach((f, i) => f.classList.toggle('on', i === at)); if (!wide.matches) { roll(films[at]); setTimeout(() => films.forEach((f, i) => i !== at && !wide.matches && f.pause()), 1200); } };
  reel = { go() { clearInterval(clock); show(at); if (wide.matches) films.forEach(roll); else if (!calm) clock = setInterval(() => $('gate').hidden || document.hidden || show(at + 1), 5500); }, stop() { clearInterval(clock); films.forEach(f => f.pause()); } };
  // Shown only when all four first pictures are here, or after three seconds with the ones that came.
  const here = f => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = f.poster; });
  Promise.race([Promise.all(films.map(here)), new Promise(ok => setTimeout(ok, 3000))]).then(() => $('reel').classList.add('in'));
  $('reel').replaceChildren(...films); wide.onchange = () => $('gate').hidden || reel.go(); reel.go();
}
function gate(message) {
  clearTimeout(timer); round++; busy = false; items.clear(); cards.clear(); $('days').replaceChildren();
  $('room').hidden = $('live').hidden = true; $('gate').hidden = false; gateShow();
  $('err').hidden = !message; $('err').textContent = message || '';
}
function status() {
  $('live').hidden = !ok || !$('credits').textContent; $('live').classList.toggle('off', failing);
  $('warn').hidden = !failing; $('warn').textContent = failing ? 'هيغزفيلد ما ردّ. بجرّب كمان مرة لحالي.' : '';
}
const ask = (url, body) => { const go = () => fetch(`/higgs/api/${url}`, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return navigator.locks ? navigator.locks.request('hf-feed', go) : go(); }; // one tab at a time renews the sign-in

async function load(older = false) {
  if (busy) return; busy = true; clearTimeout(timer);
  const mine = round, q = new URLSearchParams();
  if (type) q.set('type', type);
  if (older) q.set('cursor', next);
  try {
    const r = await ask(`feed?${q}`);
    if (mine !== round) return;
    if (r.status === 401) { const over = ok; ok = 0; return gate(over ? 'انتهى الدخول. اوصل من جديد.' : why || ''); }
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    if (mine !== round) return;
    const first = !items.size;
    for (const it of d.items) items.set(it.id, it);
    if (older || first) next = d.next;
    if (d.credits != null) $('credits').textContent = Math.floor(d.credits).toLocaleString('en-US');
    ok = Date.now(); failing = false;
    $('gate').hidden = true; reel?.stop(); $('room').hidden = false; if (first && !folders.length) folderCall(); if (!cut.on) { cut.on = true; cut.load(); } if (showNext === '0') shows();
    const [ask4, which] = location.hash.slice(1).split('='); if (ask4 === 'film') { history.replaceState(null, '', location.pathname); cut.start(which); } else if (ask4 === 'see') { history.replaceState(null, '', location.pathname); if (items.has(which)) open(items.get(which)); } else if (Object.hasOwn(TOOLS, ask4)) { history.replaceState(null, '', location.pathname); studio(ask4); }
    draw();
    store.set('hf-seen', Math.max(Number(store.get('hf-seen')) || 0, ...d.items.map(i => i.at || 0)));
  } catch { if (mine !== round) return; failing = true; if (!ok) { gate('ما قدرت أوصل لهيغزفيلد هلقيت. جرّب كمان شوي.'); return; } }
  finally { if (mine === round) busy = false; }
  status(); plan();
  tail.disconnect(); if (next && !failing) tail.observe($('more')); // asks again when the end is still on screen
}
// Quick while something is being made, calm otherwise, silent when the page is hidden.
function plan() { clearTimeout(timer); if (document.hidden || !ok) return; const working = Date.now() - pend < 9e4 || [...items.values()].some(i => i.state === 'working' && Date.now() - i.at < 36e5); timer = setTimeout(load, failing ? 30000 : working ? 8000 : 25000); }

let current = null;
/* Saving to the phone's photos. A web page cannot write there by itself: the phone's own sheet does it, and it opens
   only straight from a press. So the file is made ready while the owner is looking, and one press is enough. */
let K = null;
const phone = matchMedia('(pointer: coarse)').matches && !!navigator.canShare;
const kept = t => { $('savelabel').textContent = t; };
const SAVE = { image: 'احفظ على الاستوديو', video: 'احفظ على الاستوديو' };
function keep(it) {
  K?.stop.abort(); K = { it, file: null, wanted: false, busy: false, stop: new AbortController() };
  $('save').hidden = it.type === '3d'; bar(0); kept((phone && SAVE[it.type]) || 'نزّل الملف');
  if (phone && it.type !== '3d') fetchFile(K);
}
const bar = f => { $('save').firstChild.style.transform = `scaleX(${f})`; };
async function fetchFile(k) {
  k.busy = true;
  try {
    const get = cache => fetch(k.it.url, { signal: k.stop.signal, cache });
    const r = await get('default').catch(e => { if (k.stop.signal.aborted) throw e; return get('reload'); }); if (!r.ok) throw new Error(r.status);
    const total = Number(r.headers.get('content-length')) || 0, parts = []; let have = 0;
    for (const reader = r.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); have += value.length; if (k === K && k.wanted && total) { bar(have / total); kept(`عم بنزّل ${Math.min(99, Math.round(have / total * 100))}%`); } }
    if (total && have < total) throw new Error('short');
    const type = (r.headers.get('content-type') || '').split(';')[0] || `${k.it.type}/${k.it.type === 'video' ? 'mp4' : 'png'}`;
    k.file = new File(parts, decodeURIComponent(new URL(k.it.url).pathname.split('/').pop()), { type });
  } catch { if (k === K && k.wanted) { bar(0); kept('ما نزل. اكبس كمان مرة'); } k.wanted = false; }
  k.busy = false; if (k === K && k.file && k.wanted) give(k);
}
async function give(k) {
  k.wanted = false; bar(0);
  if (!phone || !navigator.canShare({ files: [k.file] })) {
    const a = el('a'); a.href = URL.createObjectURL(k.file); a.download = k.file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return kept('نزل الملف');
  }
  kept(SAVE[k.it.type] || 'نزّل الملف');
  try { await navigator.share({ files: [k.file] }); } catch (e) { if (k === K && e.name !== 'AbortError') kept('جاهز، اكبس للحفظ'); }
}
$('save').onclick = () => { const k = K; if (!k) return; if (k.file) return give(k); k.wanted = true; kept('عم بنزّل…'); if (!k.busy) fetchFile(k); };
// The words arrive after the picture: once asked for, they stay with it.
const words = it => (it.prompt ? Promise.resolve(it.prompt) : it.asked ??= ask(`job?id=${it.id}`).then(r => r.json()).then(d => (it.prompt = d.prompt || '')).catch(() => { it.asked = null; return ''; }));
const tell = it => { $('vprompt').hidden = !it.prompt; $('vprompt').textContent = it.prompt; };
const seenBig = it => it.type === 'image' || it.type === 'video';
let row = []; // what the strip on top walks through: the work around the one that was opened
function fill(it, from) {
  current = it; let m;
  if (it.type === 'image') { m = picture([small(it.url, 1200), it.thumb, it.url], said(it) || title(it), { lazy: false }); m.classList.remove('soon'); }
  else if (it.type === '3d') m = el('p', '', 'ملف 3D: افتحه من الأصل');
  else { m = el(it.type); m.controls = true; m.autoplay = true; m.playsInline = true; m.src = it.url; m.onerror = () => m.replaceWith(el('p', '', 'الملف ما فتح. جرّب «الأصل».')); m.play().catch(() => {}); }
  $('vmodel').textContent = pretty(it.model); $('vtime').textContent = `${day(it.at)} ${clock(it.at)}`; tell(it);
  if (seenBig(it)) words(it).then(() => it === current && tell(it));
  const tile = (d, label, fn, first) => { const b = el('button', `tile${first ? ' first' : ''}`, label); b.type = 'button'; b.prepend(icon(d)); b.onclick = fn; return b; };
  const go = (t, slot) => () => { $('view').close(); studio(t, { [slot]: [it] }); };
  $('vacts').replaceChildren(
    ...(it.film ? [] : seenBig(it) ? [tile('M19 12a7 7 0 1 1-2-5M19 4v4h-4', 'إعادة توليد', () => remake(it), true)] : []),
    ...(it.type === 'image' ? [tile('M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', 'عدّلها', go('image', 'refs')), tile(ICON.video, 'حرّكها', go('video', 'frames'))] : it.type === 'video' && !it.film ? [tile('M4 6h16M4 12h16M4 18h9', 'التايم لاين', () => { $('view').close(); cut.add(it); }), tile(ICON.camera, 'غيّر الكاميرا', go('camera', 'clip')), tile(ICON.extend, 'كمّلها', go('extend', 'clip'))] : []),
    ...(it.type !== '3d' && !it.film ? [tile('M3 7h6l2 2h10v10H3z', 'المجلد', putAway)] : []),
    tile('M9 9h11v11H9zM5 15H4V4h11v1', 'انسخ الرابط', async () => { try { await navigator.clipboard.writeText(it.url); toast('الرابط انسخ'); } catch { toast('ما قدرت أنسخ. افتح الأصل وانسخ من هناك.'); } }),
    tile('M8 16L18 6M10 6h8v8', 'الأصل', () => window.open(it.url, '_blank', 'noopener')));
  K?.stop.abort(); keep(it);
  const box = seenBig(it) ? frame(from, m) : m; $('stage').replaceChildren(box); return box;
}
function strip(it) {
  const all = inside ? folders.find(f => f.id === inside)?.items || [] : [...items.values()].sort((a, b) => (b.at || 0) - (a.at || 0));
  const good = all.filter(i => i.url && (i.state || 'done') === 'done' && seenBig(i)), at = good.findIndex(i => i.id === it.id); row = at < 0 ? [] : good.slice(Math.max(0, at - 20), at + 21);
  $('filmstrip').replaceChildren(...(row.length > 1 ? row.map(i => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', `${i.type === 'video' ? 'فيديو' : 'صورة'} ${clock(i.at)}`); b.append(thumb(i)); b.onclick = () => { if (i === current) return; fill(i, b); mark(true); }; return b; }) : []));
}
function mark(soft) { [...$('filmstrip').children].forEach((b, n) => { const on = row[n].id === current.id; b.toggleAttribute('aria-current', on); if (on) { const s = $('filmstrip'), a = b.getBoundingClientRect(), c = s.getBoundingClientRect(); s.scrollBy({ left: a.left + a.width / 2 - c.left - c.width / 2, behavior: soft && !calm ? 'smooth' : 'instant' }); } }); }
function open(it, from) {
  const show = () => { const box = fill(it, from); strip(it); $('view').showModal(); $('view').scrollTop = 0; document.body.style.overflow = 'hidden'; mark(); return box; };
  if (seenBig(it)) zoom(from, $('view'), show); else { $('view').from = null; show(); }
}
// Making it again: the same words and the picture itself are waiting in the studio. Nothing is sent until the owner presses.
// What was sent from here is remembered whole, so a mistake is opened exactly as it left: words, attachments and settings.
const letters = (() => { try { return JSON.parse(store.get('hf-sent')) || []; } catch { return []; } })();
function remake(it) {
  const old = letters.find(l => l.ids.includes(it.id));
  if (old && it.state !== 'done') { studio(old.S.tool, { ...old.S }); Object.assign(S, old.S); $('prompt').value = old.prompt; again.at = null; form(); return; }
  if (it.state !== 'done') { studio(it.type === 'video' ? 'video' : 'image', { model: it.model }); return void again(it); }
  const m = $('stage').querySelector('img,video'), w = m?.naturalWidth || m?.videoWidth, h = m?.naturalHeight || m?.videoHeight, kind = it.type === 'video' ? 'video' : 'image';
  $('view').close(); studio(kind, { refs: it.type === 'image' ? [it] : [], model: it.model, shape: w && h ? w / h : 0 }); again(it);
}
async function again(it) {
  const p = $('prompt'), mine = again.at = {}; p.value = it.prompt || ''; price(); if (it.prompt) return;
  const was = p.placeholder; p.placeholder = 'بجيب نفس البرومبت…'; const t = await words(it); if (again.at !== mine) return; p.placeholder = was;
  if (t && !p.value) { p.value = t; price(); } else if (!t) $('say').textContent = 'هالملف ما إله برومبت محفوظ بهيغزفيلد. اكتب واحد.';
}
for (const d of document.querySelectorAll('dialog')) { d.addEventListener('close', () => { if (d.id === 'demo') $('dstage').replaceChildren(); if (d.id === 'view') { $('stage').replaceChildren(); K?.stop.abort(); K = null; } document.body.style.overflow = document.querySelector('dialog[open]') ? 'hidden' : ''; }); d.querySelector('[data-close]').onclick = () => d.close(); }
document.querySelector('.seg').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.dataset.type === type) return;
  for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
  type = b.dataset.type; round++; busy = false; next = null; items.clear(); cards.clear(); $('days').replaceChildren(); $('empty').hidden = true; load();
};
$('connect').onclick = e => { e.currentTarget.classList.add('busy'); e.currentTarget.textContent = 'عم بفتح هيغزفيلد…'; };
$('out').onclick = async () => { const r = await fetch('/higgs/api/logout', { method: 'POST' }).catch(() => null); if (r?.ok) { ok = 0; gate(); } else toast('ما انفصل. جرّب كمان مرة.'); };
// Coming back to the tab always asks again: the sign-in may have been made elsewhere meanwhile.
document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(timer) : load()));
window.addEventListener('focus', () => $('gate').hidden || load());
window.addEventListener('pageshow', e => { if (e.persisted) { $('connect').classList.remove('busy'); $('connect').textContent = 'اوصل هيغزفيلد'; load(); } });
const tail = new IntersectionObserver(l => { if (l[0].isIntersecting && next && !busy) load(true); }, { rootMargin: '700px' });

/* covers: the owner's latest work on top, a demo film on each tool */
let worn = '';
function thumb(it, w = 640) {
  if (it.type === 'image') return still(it, title(it), w, { lazy: w === 640 });
  const v = el('video'); v.muted = v.playsInline = true; v.preload = 'metadata'; v.tabIndex = -1; if (it.thumb) v.poster = it.thumb; v.src = `${it.url}#t=0.1`; return v;
}
const FACE = { video: 'self', image: 'slide', camera: 'cutout', extend: 'arch' };
const ICON = { video: 'M4 6h11v12H4zM15 10l5-3v10l-5-3', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4', camera: 'M4 9h16v10H4zM4 9l15-4M9 9l3-3M15 9l3-4', extend: 'M4 7h9v10H4zM16 12h5M18 9l3 3-3 3' };
function icon(d) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', d); s.append(p); return s; }
/* the ready-made shows */
let showNext = '0';
const ends = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting && showNext) { ends.unobserve(e.target); shows(); } }, { rootMargin: '0px 400px' });
async function shows() {
  const at = showNext; showNext = null; const r = await ask(`shows?cursor=${at}`).catch(() => null), d = r?.ok ? await r.json() : null, box = $('shows'); if (!d?.items) { showNext = at; return; }
  box.querySelector('.end')?.remove();
  for (const s of d.items) { const b = el('button'), pic = el('span', 'pic'); b.type = 'button'; if (s.pic) pic.append(picture([s.pic], s.name)); pic.append(el('span', 'play')); b.append(pic, el('b', '', s.name)); b.onclick = () => demo(s, b); box.append(b); }
  showNext = d.next; if (d.next) { const m = el('i', 'end'); box.append(m); ends.observe(m); }
  $('showbox').hidden = !box.children.length;
}
function demo(s, from) {
  const v = el('video'); v.src = s.video; v.controls = v.loop = v.autoplay = v.playsInline = true; if (s.pic) v.poster = s.pic; v.onerror = () => v.replaceWith(el('p', '', 'العرض ما فتح.')); v.play().catch(() => {});
  $('dname').textContent = s.name; $('dabout').textContent = s.about; $('duse').onclick = () => { $('demo').close(); studio('video'); $('prompt').value = s.about; $('prompt').dispatchEvent(new Event('input', { bubbles: true })); };
  zoom(from, $('demo'), () => { const box = frame(from, v); $('dstage').replaceChildren(box); $('demo').showModal(); $('demo').scrollTop = 0; document.body.style.overflow = 'hidden'; return box; });
}
/* folders */
let folders = [], inside = null;
const folderCall = async b => { const r = await fetch('/higgs/api/folders', b && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).catch(() => null), d = await r?.json().catch(() => null); if (r?.ok) { folders = d.list; drawFolders(); return true; } if (b) toast(d?.why === 'same' ? 'في مجلد بنفس الاسم.' : 'ما انحفظ. جرّب كمان مرة.'); return false; };
async function newFolder() { const name = prompt('اسم المجلد')?.trim(); return name && await folderCall({ op: 'new', name }) ? folders.at(-1) : null; }
function drawFolders() {
  const f = folders.find(x => x.id === inside); if (!f) inside = null;
  const chip = (text, n, on, fn) => { const b = el('button', '', text); b.type = 'button'; if (n != null) b.append(el('small', '', String(n))); b.setAttribute('aria-pressed', on); b.onclick = fn; return b; };
  $('folders').replaceChildren(chip('كل الشغل', null, !inside, () => { inside = null; drawFolders(); }), ...folders.map(x => chip(x.name, x.items.length, x.id === inside, () => { inside = x.id; drawFolders(); })), chip('+ مجلد', null, false, newFolder));
  $('days').hidden = $('more').hidden = !!inside; document.querySelector('.seg').hidden = !!inside; document.getElementById('inside')?.remove(); $('empty').hidden = !!inside || items.size > 0;
  if (!f) return; const box = el('div'); box.id = 'inside'; const tools = el('div', 'fline'), grid = el('div', 'grid');
  const re = el('button', '', 'غيّر الاسم'), del = el('button', '', 'احذف المجلد'); re.onclick = () => { const name = prompt('الاسم الجديد', f.name)?.trim(); if (name) folderCall({ op: 'rename', id: f.id, name }); }; del.onclick = () => { if (confirm(`بتحذف مجلد «${f.name}»؟ الملفات بتضل بشغلك.`)) folderCall({ op: 'delete', id: f.id }); };
  tools.append(re, del); grid.append(...f.items.map(i => card(i))); box.append(tools, f.items.length ? grid : el('p', 'empty', 'فاضي. افتح أي ملف واختار «حطها بمجلد».')); $('days').before(box);
}
function putAway() {
  const it = current, list = () => $('foldlist').replaceChildren(...folders.map(f => { const has = f.items.some(i => i.id === it.id), b = el('button', `btn ${has ? '' : 'soft'}`, f.name); b.type = 'button'; b.append(el('small', '', has ? 'موجودة، اكبس لتشيلها' : 'حطها هون')); b.onclick = async () => { b.disabled = true; if (await folderCall(has ? { op: 'drop', id: f.id, item: it.id } : { op: 'add', id: f.id, item: it })) toast(has ? 'انشالت من المجلد' : `انحطت بـ ${f.name}`); list(); }; return b; }), Object.assign(el('button', 'btn soft', '+ مجلد جديد'), { type: 'button', onclick: async () => { await newFolder(); list(); } }));
  list(); $('fold').showModal(); document.body.style.overflow = 'hidden';
}
$('tools').append(...Object.entries(TOOLS).map(([k, t]) => { const b = el('button', 'tool'), c = el('span', 'cover'); b.type = 'button'; c.append(cover(FACE[k]), icon(ICON[k])); b.append(c, el('b', '', t.name), el('small', '', t.line)); b.onclick = () => studio(k); return b; }));
function covers() {
  if (type) return;
  const done = [...items.values()].filter(i => i.state === 'done' && i.url).sort((a, b) => b.at - a.at);
  const key = done.slice(0, 8).map(i => i.id).join(); if (key === worn) return; worn = key;
  const top = done.find(i => i.type !== 'audio' && i.type !== '3d'); $('hero').hidden = !top;
  if (top) { const h = thumb(top, 1200); if (h.tagName === 'VIDEO' && !calm) { h.loop = h.autoplay = true; h.setAttribute('muted', ''); } $('heropic').replaceChildren(h); $('heroname').textContent = pretty(top.model); $('hero').onclick = () => open(top, $('heropic')); }
}

/* the studio */
const S = { tool: 'video', model: '', frames: [], refs: [], clip: [], look: {}, ratio: '16:9', res: '', sec: 5, audio: false, price: null, sending: false };
const saved = (() => { try { return JSON.parse(store.get('hf-studio')) || {}; } catch { return {}; } })();
for (const k of ['ratio', 'look', 'audio']) if (saved[k] != null) S[k] = saved[k];
let quoting = 0, stamp = 0;
function follow() {
  $('sent').hidden = !S.sent; if (!S.sent) { dim($('sent')); return; } const it = S.sent.map(i => items.get(i)).find(Boolean), done = it?.state === 'done' && it.url, lost = it?.state === 'failed', key = `${it?.id}${done}`;
  $('sentname').textContent = done ? 'نزلت' : lost ? 'ما زبطت' : 'انبعتت، عم تشتغل…'; $('sentnote').textContent = done ? 'اكبس وشوفها' : 'البرومبت ضايل تحت. عدّله وابعت كمان مرة.'; $('sent').disabled = !done;
  if ($('sent').key !== key) { $('sent').key = key; $('sentpic').replaceChildren(...(done && it.type !== 'audio' ? [thumb(it)] : [])); } if (done || lost) dim($('sent')); else shine($('sent'), document.querySelector('#slots img')); $('sent').onclick = done ? () => { $('studio').close(); open(it); } : null;
}
const shape = r => { const [w, h] = r.split(':'); return w / h; };
function studio(tool, media = {}) {
  S.into = null; S.tool = tool; S.frames = media.frames || []; S.refs = media.refs || []; S.clip = media.clip || [];
  const t = TOOLS[tool]; S.model = [media.model, saved[tool]].find(m => t.models.includes(m)) || t.models[0]; S.res = ''; again.at = null; S.sent = null; follow();
  if (media.shape) S.ratio = [...MODELS[S.model].ratios].sort((a, b) => Math.abs(Math.log(media.shape / shape(a))) - Math.abs(Math.log(media.shape / shape(b))))[0];
  $('say').textContent = ''; form(); if (!$('studio').open) { $('studio').showModal(); document.body.style.overflow = 'hidden'; } $('studio').scrollTop = 0;
}
// The menu shows the Arabic name with the director's English one, under its group when it has one.
const options = (sel, list, value) => { const groups = new Map(); sel.replaceChildren(); for (const [v, n, , en, group] of list) { const o = el('option', '', en ? `${n} · ${en}` : n); o.value = v; if (!group) { sel.append(o); continue; } if (!groups.has(group)) { const g = document.createElement('optgroup'); g.label = group; groups.set(group, g); sel.append(g); } groups.get(group).append(o); } sel.value = value; };
function field(id, label, list, value, set, on) {
  const l = el('label', `field${set ? ' set' : ''}`), s = el('select'), shown = el('span', '', (list.find(o => String(o[0]) === String(value)) || list[0])[1]); if (/^[\d:.kp]+$/.test(shown.textContent)) shown.dir = 'ltr';
  s.id = `f-${id}`; s.setAttribute('aria-label', label); options(s, list, value); s.onchange = () => { on(s.value); form(); $(`f-${id}`)?.focus(); }; l.append(shown, icon('M6 9l6 6 6-6'), s); return l;
}
// The latest work sits inside the form: one touch attaches it, with nothing to download or upload.
function quick(t) {
  const key = t.clip ? 'clip' : t.frames && !S.refs.length ? 'frames' : 'refs', max = key === 'clip' ? 1 : key === 'frames' ? t.frames : MODELS[S.model].refs, kind = key === 'clip' ? 'video' : 'image';
  const taken = new Set(S[key].map(i => i.id)), list = S[key].length < max ? [...items.values()].filter(i => i.type === kind && i.state === 'done' && i.url && !taken.has(i.id)).sort((a, b) => b.at - a.at).slice(0, 14) : [];
  $('quick').hidden = !list.length; const ids = `${key}${list.map(i => i.id)}`; if ($('quick').ids === ids) return; $('quick').ids = ids;
  $('quickname').textContent = `من شغلك، اكبس وبتنحط ${key === 'clip' ? '' : key === 'refs' ? 'مرجع' : S.frames.length ? 'آخر كادر' : 'أول كادر'}`.trim(); const x = $('quicks').scrollLeft;
  $('quicks').replaceChildren(...list.map(i => { const b = el('button'); b.type = 'button'; b.append(thumb(i)); b.setAttribute('aria-label', `أرفق ${kind === 'video' ? 'فيديو' : 'صورة'} ${clock(i.at)}`); b.onclick = () => { S[key].push(i); form(); }; return b; })); $('quicks').scrollLeft = x;
}
// Dragging changes the number only; the price is asked for once the finger rests.
function length(m) {
  const top = m.refSec && (S.refs.length || S.frames.length > 1) ? m.refSec : m.sec[1], l = el('label', 'length'), n = el('b'), i = el('input');
  const say = () => { n.textContent = `${S.sec} ثانية`; i.style.setProperty('--at', `${top > m.sec[0] ? (S.sec - m.sec[0]) / (top - m.sec[0]) * 100 : 100}%`); };
  i.type = 'range'; i.min = m.sec[0]; i.max = top; i.value = S.sec; i.setAttribute('aria-label', 'المدة بالثواني'); i.oninput = () => { S.sec = Number(i.value); say(); price(); }; say(); l.append(el('span', '', 'المدة'), n, i); return l;
}
function form() {
  const t = TOOLS[S.tool], m = MODELS[S.model];
  if (!m.res.includes(S.res)) S.res = m.res.at(-1);
  if (!m.ratios.includes(S.ratio)) S.ratio = '16:9';
  if (m.sec) S.sec = Math.min(m.refSec && (S.refs.length || S.frames.length > 1) ? m.refSec : m.sec[1], Math.max(m.sec[0], S.sec));
  $('sname').textContent = t.name; options($('tool'), Object.entries(TOOLS).map(([k, v]) => [k, v.name]), S.tool);
  $('mname').textContent = m.name; options($('model'), t.models.map(k => [k, MODELS[k].name]), S.model);
  $('prompt').placeholder = t.ask; $('audiorow').hidden = !m.audio; $('audio').checked = S.audio; $('audionote').textContent = S.audio ? 'الموديل بيعمل صوت من عنده' : 'مطفي، لأن الأغنية بتنحط بالمونتاج';
  const slot = (key, max, name, note) => {
    const d = el('div', 'slot');
    S[key].forEach((it, i) => { const b = el('button', 'has'); b.type = 'button'; b.append(thumb(it)); b.setAttribute('aria-label', `شيل ${name} ${i + 1}`); b.onclick = () => { S[key].splice(i, 1); form(); }; d.append(b); });
    if (S[key].length < max) { const b = el('button'); b.type = 'button'; b.append(icon('M12 5v14M5 12h14')); b.setAttribute('aria-label', name); b.onclick = () => picker(key, max, name); const p = el('p', '', name); p.append(el('small', '', note)); d.append(b); if (S[key].length < 3) d.append(p); }
    return d;
  };
  const other = k => S[k].length > 0;
  $('slots').replaceChildren(...(t.clip ? [slot('clip', 1, 'الفيديو', 'من شغلك أو من جوالك')] : [
    ...(t.frames && !other('refs') ? [slot('frames', t.frames, S.frames.length ? 'آخر كادر' : 'أول كادر', S.frames.length ? 'اختياري' : 'اللقطة بتبدأ منه')] : []),
    ...(!other('frames') ? [slot('refs', m.refs, 'مراجع', `الوجه، اللبس، المكان. لحد ${m.refs}`)] : [])]));
  quick(t);
  $('fields').replaceChildren(
    ...Object.entries(LOOK).filter(([k]) => m.kind === 'video' || k !== 'move').map(([k, l]) => field(k, l.name, [['', S.tool === 'camera' && l.original || l.any], ...l.of], S.look[k] || '', !!S.look[k], v => { S.look = { ...S.look, [k]: v }; })),
    ...(t.clip ? [] : [field('ratio', 'المقاس', m.ratios.map(r => [r, r]), S.ratio, false, v => { S.ratio = v; })]),
    ...(m.sec && S.tool !== 'camera' ? [length(m)] : []),
    ...(m.res.length > 1 ? [field('res', 'الدقة', m.res.map(r => [r, r]), S.res, false, v => { S.res = v; })] : []));
  store.set('hf-studio', JSON.stringify(Object.assign(saved, { [S.tool]: S.model, ratio: S.ratio, look: S.look, audio: S.audio })));
  price();
}
const body = () => ({ tool: S.tool, model: S.model, prompt: $('prompt').value, look: S.look, frames: S.frames.map(i => i.id), refs: S.refs.map(i => i.id), clip: S.clip.map(i => i.id), ratio: S.ratio, res: S.res, sec: S.sec, audio: S.audio });
function missing() { const t = TOOLS[S.tool]; if (t.clip && !S.clip.length) return 'حط الفيديو'; if (!$('prompt').value.trim() && !(t.clip && Object.values(S.look).some(Boolean))) return t.clip ? 'اختار كاميرا أو اكتب' : 'اكتب الوصف'; return ''; }
function button(label, note = '', on = false) { $('golabel').textContent = label; $('price').textContent = note; $('go').disabled = !on; }
// The price follows every change. The button wakes only when the price on it is the price of what is on the screen.
function price() {
  clearTimeout(quoting); const mine = ++stamp; S.price = null; if (S.sending) return;
  const m = missing(); if (m) return button(m);
  button('عم بحسب…');
  quoting = setTimeout(async () => {
    const r = await ask('make', body()).catch(() => null), d = await r?.json().catch(() => null); if (mine !== stamp) return;
    if (r?.status === 401) { $('studio').close(); ok = 0; return gate('انتهى الدخول. اوصل من جديد.'); }
    if (!r?.ok || !d) { button('ما زبط السعر'); $('say').textContent = d?.said ? `هيغزفيلد رفض: ${d.said}` : 'هيغزفيلد ما ردّ. غيّر إشي أو جرّب كمان شوي.'; return; }
    S.price = d.price; $('say').textContent = d.changed?.length ? `هيغزفيلد رح يعدّل: ${d.changed.join('، ')}` : ''; button(S.sent ? 'ولّد كمان مرة' : 'دوس', `${d.price} كريدت`, true);
  }, 700);
}
$('prompt').oninput = price; $('audio').onchange = e => { S.audio = e.target.checked; form(); };
$('model').onchange = e => { S.model = e.target.value; S.res = ''; form(); };
$('tool').onchange = e => { const to = e.target.value, a = TOOLS[to]; studio(to, a.clip ? { clip: S.clip } : { refs: S.refs, frames: a.frames ? S.frames : [] }); };
$('form').onsubmit = async e => {
  e.preventDefault(); if (S.price == null || S.sending) return;
  S.sending = true; const paid = S.price; button('عم ببعت…');
  const r = await ask('make', { ...body(), go: true, price: paid }).catch(() => null), d = await r?.json().catch(() => null);
  S.sending = false; S.price = null;
  if (r?.ok && d?.ok) {
    const { tool, model, frames, refs, clip, look, ratio, res, sec, audio } = S; S.sent = d.ids || []; if (S.into) cut.sent(S.sent[0]);
    letters.unshift({ ids: S.sent, prompt: $('prompt').value, S: { tool, model, frames, refs, clip, look, ratio, res, sec, audio } }); letters.length = Math.min(letters.length, 30); store.set('hf-sent', JSON.stringify(letters));
    // The form stays as it is. The button sleeps a moment, so one press can never become two.
    pend = Date.now(); button('انبعتت'); $('say').textContent = ''; follow(); $('studio').scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' }); setTimeout(() => S.sent && price(), 2500); return load();
  }
  if (r?.status === 409) { S.price = d.price; $('say').textContent = 'السعر تغيّر، وما انبعت إشي. شوف السعر الجديد.'; return button('دوس', `${d.price} كريدت`, true); }
  if (r?.status === 422 || r?.status === 400) { $('say').textContent = `هيغزفيلد رفض، وما انبعت إشي. ${d?.said || ''}`; return button('عدّل وجرّب'); }
  if (r?.status === 401) { $('studio').close(); ok = 0; return gate('انتهى الدخول، وما انبعت إشي. اوصل من جديد.'); }
  // No clear answer: it may be running already, so nothing is sent again by itself.
  $('say').textContent = 'ما وصلني رد أكيد. سكّر وشوف «شغلك» قبل ما تدوس كمان مرة، ممكن تكون اشتغلت.'; button('شوف شغلك أول');
};

/* choosing a picture or a clip */
let P = null;
function picker(key, max, name) {
  P = { key, max, kind: key === 'clip' ? 'video' : 'image', cursor: null }; $('pname').textContent = name; $('picks').replaceChildren(); $('file').accept = P.kind === 'video' ? 'video/mp4,video/quicktime' : 'image/*'; $('file').value = ''; $('filelabel').textContent = 'من جوالك'; $('pick').showModal(); morePicks();
}
const take = it => { if (S[P.key].length < P.max) S[P.key].push(it); $('pick').close(); form(); };
async function morePicks() {
  const mine = P; $('pmore').hidden = true; const q = new URLSearchParams({ type: mine.kind }); if (mine.cursor) q.set('cursor', mine.cursor);
  const r = await ask(`feed?${q}`).catch(() => null); if (mine !== P) return; if (!r?.ok) return toast('ما قدرت أجيب شغلك. جرّب من جوالك.');
  const d = await r.json(); if (mine !== P) return; mine.cursor = d.next; $('picks').append(...d.items.filter(i => i.state === 'done' && i.url).map(i => card(i, take))); $('pmore').hidden = !d.next;
}
$('pmore').onclick = morePicks;
async function shrink(file) { // phone photos arrive as JPEG, at most 4096 on the long side
  const b = await createImageBitmap(file), k = Math.min(1, 4096 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return new Promise((yes, no) => c.toBlob(x => (x ? yes(x) : no(new Error('picture'))), 'image/jpeg', .94));
}
// From the phone straight to Higgsfield; the room only hands out the address.
async function send(data, mime, kind, say) {
  const r = await ask('upload', { type: mime }), u = await r.json(); if (!r.ok) throw new Error('address');
  await new Promise((yes, no) => { const x = new XMLHttpRequest(); x.open('PUT', u.put); x.setRequestHeader('content-type', mime); x.upload.onprogress = p => say(`عم برفع ${Math.round(p.loaded / p.total * 100)}%`); x.onload = () => (x.status < 300 ? yes() : no(new Error(x.status))); x.onerror = no; x.send(data); });
  if (!(await ask('upload', { confirm: u.id, kind })).ok) throw new Error('confirm'); return u;
}
$('file').onchange = async e => {
  const f = e.target.files[0], mine = P; if (!f) return; const say = t => { if (mine === P) $('filelabel').textContent = t; };
  try {
    say('عم بجهّز…'); const data = mine.kind === 'video' || (/png|webp/.test(f.type) && f.size < 2e7) ? f : await shrink(f), u = await send(data, data.type || 'video/mp4', mine.kind, say);
    if (mine === P && $('pick').open) take({ id: u.id, type: mine.kind, url: u.url });
  } catch { say('ما ارتفع. جرّب كمان مرة'); } finally { e.target.value = ''; }
};
const cut = filmRoom({ $, el, icon, ask, toast, day, clock, card, S, studio, again, open, send });

const why = { login: 'الدخول ما كمل. جرّب كمان مرة.', refused: 'هيغزفيلد ما وافق على الدخول. جرّب كمان مرة واضغط موافقة.', expired: 'صفحة الدخول طوّلت وانتهت. جرّب كمان مرة.' }[new URLSearchParams(location.search).get('e')];
if (location.search) history.replaceState(null, '', '/higgs');
load(); // a failed way in matters only when there is no sign-in at all
