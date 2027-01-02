import { COPIES, MODELS, TOOLS, LOOK } from './catalog.js';
import { sign } from './icons.js';
import { calm, cover, film, roll } from './films.js';
import { frame, zoom } from './ios.js';
import { filmRoom } from './film.js';
import { dim, shine } from './light.js';
import { filmed, picture, still } from './picture.js';
import { call, known, shape as fit } from './names.js';
import { wall } from './wall.js';
import { bricks } from './bricks.js';
import { clipRoom } from './clips.js';
import { canPicture, copyPicture, copyText } from './copy.js';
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
function toast(t, label, act) { const n = $('toast'); n.textContent = t; if (act) { const b = el('button', '', label); b.type = 'button'; b.onclick = () => { n.classList.remove('on'); act(); }; n.append(b); }
  // An open page covers everything under it, so the words are lifted above it each time.
  if (n.showPopover) { if (n.matches(':popover-open')) n.hidePopover(); n.showPopover(); void n.offsetWidth; } n.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => { n.classList.remove('on'); toast.t = setTimeout(() => n.matches(':popover-open') && n.hidePopover(), 250); }, act ? 7000 : 2200); }
const title = it => `${{ video: 'فيديو', image: 'صورة', audio: 'صوت' }[it.type] || 'ملف'} ${known(it) || pretty(it.model)}، ${day(it.at)} ${clock(it.at)}`;
const badge = name => { const s = el('span', 'badge'); s.append(sign(name)); return s; };

// Videos load their first frame only when their card comes near the screen.
const near = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { e.target.src = e.target.dataset.src; near.unobserve(e.target); } }, { rootMargin: '300px' });

function card(it, tap = open) {
  const b = el('button', `card ${it.state}`), pic = el('span', 'pic'), name = el('span', 'name');
  b.type = 'button';
  if (it.state === 'working') { pic.append(el('span', '', 'عم يشتغل…')); tap = remake; }
  else if (it.state === 'failed' || !it.url) { pic.append(el('span', '', 'ما زبطت')); b.disabled = true; }
  else if (it.type === 'image') {
    const i = still(it, title(it)); pic.append(i); fit(b, it, i);
  } else if (it.type === 'video') {
    const v = el('video'); v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.tabIndex = -1; v.dataset.src = `${it.url}#t=0.1`;
    near.observe(filmed(v, it.thumb, title(it))); pic.append(v, el('span', 'play')); fit(b, it, v);
  } else pic.append(it.type === 'audio' ? '' : el('span', '', '3D'), el('span', 'play'));
  if (it.state === 'done' && it.at > seen) pic.append(el('span', 'new', 'جديد'));
  if (it.type === 'audio' && it.state === 'done') { b.classList.add('sound'); const model = el('b', '', pretty(it.model)); model.dir = 'ltr'; name.append(model); pic.append(name); }
  b.append(pic); if (it.state === 'done' && it.url) b.append(call(el('span', 'cap'), it));
  b.setAttribute('aria-label', `${{ video: 'فيديو', image: 'صورة', audio: 'صوت' }[it.type] || 'ملف'} ${known(it) || pretty(it.model)} ${clock(it.at)}`);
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
  const here = f => new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = f.poster; });
  Promise.race([Promise.all(films.map(here)), new Promise(ok => setTimeout(ok, 3000))]).then(all => { $('reel').classList.add('in'); $('reel').hidden = !!all && !all.some(Boolean); });
  $('reel').replaceChildren(...films); wide.onchange = () => $('gate').hidden || reel.go(); reel.go();
}
// What happened is the headline, and what to do about it stands under it.
const HELLO = $('gatename').textContent;
function gate(message, down = false) {
  clearTimeout(timer); round++; busy = false; items.clear(); cards.clear(); $('days').replaceChildren();
  $('room').hidden = $('live').hidden = $('wait').hidden = true; $('gate').hidden = false; gateShow();
  const [what, ...then] = (message || HELLO).split('. '); $('gatename').textContent = what; $('err').hidden = !message; $('err').textContent = then.join('. ');
  $('connect').hidden = down; $('retry').hidden = !down; $('retry').classList.remove('busy');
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
    for (const it of d.items) if (!gone.has(it.id)) items.set(it.id, it);
    if (older || first) next = d.next;
    if (d.credits != null) $('credits').textContent = Math.floor(d.credits).toLocaleString('en-US');
    ok = Date.now(); failing = false;
    $('gate').hidden = $('wait').hidden = true; reel?.stop(); $('room').hidden = false; if (first && !folders.length) folderCall(); if (!cut.on) { cut.on = true; cut.load(); clips.refresh(true); } else if (!clips.ready()) clips.refresh(true); if (showNext === '0') shows();
    const [ask4, which] = location.hash.slice(1).split('='); if (ask4 === 'film') { history.replaceState(null, '', location.pathname); cut.start(which); } else if (ask4 === 'clips') { history.replaceState(null, '', location.pathname); clips.start(which); } else if (ask4 === 'see') { history.replaceState(null, '', location.pathname); if (items.has(which)) open(items.get(which)); } else if (Object.hasOwn(TOOLS, ask4)) { history.replaceState(null, '', location.pathname); studio(ask4); }
    draw();
    store.set('hf-seen', Math.max(Number(store.get('hf-seen')) || 0, ...d.items.map(i => i.at || 0)));
  } catch { if (mine !== round) return; failing = true; if (!ok) { gate('هيغزفيلد ما ردّ. جرّب كمان شوي.', true); return; } }
  finally { if (mine === round) busy = false; }
  status(); plan();
  tail.disconnect(); if (next && !failing) tail.observe($('more')); // asks again when the end is still on screen
}
// Quick while something is being made, calm otherwise, silent when the page is hidden.
function plan() { clearTimeout(timer); if (document.hidden || !ok) return; const working = Date.now() - pend < 9e4 || [...items.values()].some(i => i.state === 'working' && Date.now() - i.at < 36e5); timer = setTimeout(load, failing ? 30000 : working ? 8000 : 25000); }

bricks($('room'), $('picks'), $('adds'), $('clipsbody'), $('songadds'));
let current = null;
/* Saving to the phone's photos. A web page cannot write there by itself: the phone's own sheet does it, and it opens
   only straight from a press. So the file is made ready while the owner is looking, and one press is enough. */
let K = null;
const phone = matchMedia('(pointer: coarse)').matches && !!navigator.canShare;
const kept = t => { $('savelabel').textContent = t; };
const SAVE = { image: 'احفظ على الاستوديو', video: 'احفظ على الاستوديو' };
// A file that is being copied is let through to its end, even when its picture is left.
const leave = () => { if (!K?.copying) K?.stop.abort(); K = null; };
function keep(it) {
  leave(); K = { it, file: null, wanted: false, busy: false, stop: new AbortController() };
  $('save').hidden = it.type === '3d'; bar(0); kept((phone && SAVE[it.type]) || 'نزّل الملف');
  if (phone && it.type !== '3d') whole(K).catch(() => {});
}
const bar = f => { $('save').firstChild.style.transform = `scaleX(${f})`; };
// The file is brought once, for saving and for copying alike. A failed try is forgotten, so the next press asks again.
const whole = k => (k.file ? Promise.resolve(k.file) : (k.job ||= fetchFile(k).then(() => { if (!k.file) { k.job = null; throw new Error('file'); } return k.file; })));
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
$('save').onclick = () => { const k = K; if (!k) return; if (k.file) return give(k); k.wanted = true; kept('عم بنزّل…'); whole(k).catch(() => {}); };
// The words arrive after the picture: once asked for, they stay with it.
// Answers null when they did not arrive, and nothing when the file has none.
const words = it => (it.prompt ? Promise.resolve(it.prompt) : it.asked ??= ask(`job?id=${it.id}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => (it.prompt = d.prompt || '')).catch(() => { it.asked = null; return null; }));
const tell = it => { $('vprompt').hidden = !it.prompt; $('vprompt').textContent = it.prompt; };
const seenBig = it => it.type === 'image' || it.type === 'video';
let row = [], among = null; // what the strip on top walks through: the work around the one that was opened, or the song it was opened from
// The two copies stand first, under the picture itself. Each says what it did in its own place, and a copy that did not work stays ready for another press.
function pair(it) {
  const put = (b, t, good) => { b.lastChild.textContent = t; b.classList.toggle('good', !!good); clearTimeout(b.t); if (t !== b.say) b.t = setTimeout(() => put(b, b.say), good ? 1800 : 3200); };
  const make = (name, hue, say, fn) => { const b = el('button', `copy tint ${hue}`); b.type = 'button'; b.say = say; b.append(badge(name), el('b', '', say)); b.onclick = () => fn(b); return b; };
  const words2 = make('words', 'violet', 'انسخ البرومبت', async b => { if (!it.prompt) { b.lastChild.textContent = 'عم بجيبه…'; return arrive(); } const good = await copyText(it.prompt); put(b, good ? 'انتسخ' : 'ما انتسخ. اكبس كمان مرة', good); }); words2.disabled = !it.prompt;
  const arrive = () => words(it).then(t => { words2.disabled = t === ''; if (t) tell(it); words2.lastChild.textContent = t ? words2.say : t === '' ? 'بلا برومبت' : 'ما وصل، اكبس كمان'; }); arrive();
  if (it.type !== 'image' || !canPicture()) return [words2];
  return [make('copy', 'sky', 'انسخ الصورة', async b => { const k = K; if (!k || b.going) return; b.going = k.copying = true; b.classList.add('busy'); b.lastChild.textContent = 'عم بنسخ…'; clearTimeout(b.t); const how = await copyPicture(whole(k)); b.going = k.copying = false; b.classList.remove('busy'); if (!b.isConnected || !$('view').open) return how === 'late' ? undefined : toast(how === 'done' ? 'الصورة انتسخت' : 'الصورة ما انتسخت. افتحها واكبس كمان مرة.'); put(b, { done: 'انتسخت', late: b.say, lost: 'ما وصلت. اكبس كمان مرة', refused: 'اكبس كمان مرة' }[how], how === 'done'); }), words2];
}
function fill(it, from) {
  current = it; let m;
  if (it.type === 'image') { m = still(it, title(it), 1200, { lazy: false }); }
  else if (it.type === '3d') m = el('p', '', 'ملف 3D: افتحه من الأصل');
  else { m = el(it.type); m.controls = true; m.autoplay = true; m.playsInline = true; m.src = it.url; m.onerror = () => m.replaceWith(el('p', '', 'الملف ما فتح. جرّب «الأصل».')); m.play().catch(() => {}); }
  call($('vmodel'), it); $('vtime').textContent = `${pretty(it.model)}، ${day(it.at)} ${clock(it.at)}`; tell(it);
  if (seenBig(it)) words(it).then(() => { if (it === current) { tell(it); call($('vmodel'), it); } });
  const tile = (name, hue, label, fn) => { const b = el('button', `tile tint ${hue}`); b.type = 'button'; b.append(badge(name), el('b', '', label)); b.onclick = fn; return b; };
  const go = (t, slot) => () => { $('view').close(); studio(t, { [slot]: [it] }); };
  $('vcopy').replaceChildren(...(seenBig(it) && !it.film ? pair(it) : []));
  const acts = it.bin ? [tile('back', 'mint', 'رجّعها', () => { $('view').close(); bringBack(it); })] : [
    ...(!it.film && seenBig(it) ? [tile('again', 'sky', 'إعادة توليد', () => remake(it))] : []),
    ...(it.type === 'image' ? [tile('edit', 'violet', 'عدّلها', go('image', 'refs')), tile('motion', 'mint', 'حرّكها', go('video', 'frames'))] : it.type === 'video' && !it.film ? [tile('cut', 'violet', 'التايم لاين', () => { $('view').close(); cut.add(it); }), tile('camera', 'mint', 'غيّر الكاميرا', go('camera', 'clip')), tile('extend', 'gold', 'كمّلها', go('extend', 'clip'))] : []),
    ...(it.type !== '3d' && !it.film ? [tile('folder', 'gold', 'المجلد', putAway)] : [])];
  acts.push(tile('link', 'steel', 'الرابط', async () => toast(await copyText(it.url) ? 'الرابط انتسخ' : 'ما قدرت أنسخ. افتح الأصل وانسخ من هناك.')),
    tile('open', 'steel', 'الأصل', () => window.open(it.url, '_blank', 'noopener')), ...(it.song ? [tile('back', 'rose', 'شيلها منها', () => { $('view').close(); clips.drop(it); })] : it.film || it.bin ? [] : [tile('trash', 'rose', 'احذفها', () => bin(it))]));
  // Four in a row; the first one takes the room that is left, so no row ends with a hole.
  acts[0].style.gridColumn = `span ${1 + (4 - acts.length % 4) % 4}`; $('vacts').replaceChildren(...acts);
  keep(it);
  const box = seenBig(it) ? frame(from, m) : m; $('stage').replaceChildren(box); return box;
}
function strip(it) {
  const all = among || (inside ? folders.find(f => f.id === inside)?.items || [] : [...items.values()].sort((a, b) => (b.at || 0) - (a.at || 0)));
  const good = all.filter(i => i.url && (i.state || 'done') === 'done' && seenBig(i)), at = good.findIndex(i => i.id === it.id); row = at < 0 ? [] : good.slice(Math.max(0, at - 20), at + 21);
  $('filmstrip').replaceChildren(...(row.length > 1 ? row.map(i => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', `${i.type === 'video' ? 'فيديو' : 'صورة'} ${clock(i.at)}`); b.append(thumb(i)); b.onclick = () => { if (i === current) return; fill(i, b); mark(true); }; return b; }) : []));
}
function mark(soft) { [...$('filmstrip').children].forEach((b, n) => { const on = row[n].id === current.id; b.toggleAttribute('aria-current', on); if (on) { const s = $('filmstrip'), a = b.getBoundingClientRect(), c = s.getBoundingClientRect(); s.scrollBy({ left: a.left + a.width / 2 - c.left - c.width / 2, behavior: soft && !calm ? 'smooth' : 'instant' }); } }); }
function open(it, from, list) {
  among = Array.isArray(list) ? list : null;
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
  if (t && !p.value) { p.value = t; price(); } else if (t === null) $('say').textContent = 'البرومبت ما وصل. جرّب كمان مرة.'; else if (!t) $('say').textContent = 'هالملف ما إله برومبت محفوظ بهيغزفيلد. اكتب واحد.';
}
for (const d of document.querySelectorAll('dialog')) { d.addEventListener('close', () => { if (d.id === 'demo') $('dstage').replaceChildren(); if (d.id === 'view') { $('stage').replaceChildren(); leave(); } document.body.style.overflow = document.querySelector('dialog[open]') ? 'hidden' : ''; }); d.querySelector('[data-close]').onclick = () => d.close(); }
document.querySelector('.seg').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.dataset.type === type) return;
  for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
  type = b.dataset.type; round++; busy = false; next = null; items.clear(); cards.clear(); $('days').replaceChildren(); $('empty').hidden = true; load();
};
$('connect').onclick = e => { e.currentTarget.classList.add('busy'); e.currentTarget.textContent = 'عم بفتح هيغزفيلد…'; };
$('retry').onclick = () => { $('retry').classList.add('busy'); load(); };
$('out').onclick = async () => { const r = await fetch('/higgs/api/logout', { method: 'POST' }).catch(() => null); if (r?.ok) { ok = 0; gate(); } else toast('ما انفصل. جرّب كمان مرة.'); };
// Coming back to the tab always asks again: the sign-in may have been made elsewhere meanwhile.
document.addEventListener('visibilitychange', () => { if (document.hidden) return clearTimeout(timer); load(); if (ok) clips.refresh(); });
window.addEventListener('focus', () => $('gate').hidden || load());
window.addEventListener('pageshow', e => { if (e.persisted) { if (ok) clips.refresh(true); $('connect').classList.remove('busy'); $('connect').textContent = 'اوصل هيغزفيلد'; load(); } });
const tail = new IntersectionObserver(l => { if (l[0].isIntersecting && next && !busy) load(true); }, { rootMargin: '700px' });

/* covers: the owner's latest work on top, a demo film on each tool */
let worn = '';
function thumb(it, w = 640, lazy = w === 640) {
  if (it.type === 'image') return still(it, title(it), w, { lazy });
  const v = el('video'); v.muted = v.playsInline = true; v.preload = 'metadata'; v.tabIndex = -1; filmed(v, it.thumb, title(it)); v.src = `${it.url}#t=0.1`; return v;
}
const TONE = { shot: 'sky', angle: 'violet', move: 'mint', light: 'gold' }, PAINT = { video: 'mint', image: 'sky', camera: 'violet', extend: 'gold' }, NUM = ['نسخة', 'نسختين', '3 نسخ', '4 نسخ'];
const FACE = { video: 'self', image: 'slide', camera: 'cutout', extend: 'arch' };
function icon(d) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', d); s.append(p); return s; }
/* the ready-made shows */
let showNext = '0';
const ends = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting && showNext) { ends.unobserve(e.target); shows(); } }, { rootMargin: '0px 400px' });
async function shows() {
  const at = showNext; showNext = null; const r = await ask(`shows?cursor=${at}`).catch(() => null), d = r?.ok ? await r.json() : null, box = $('shows'); if (!d?.items) { showNext = at; return; }
  box.querySelector('.rest')?.remove();
  for (const s of d.items) { const b = el('button'), pic = el('span', 'pic'); b.type = 'button'; if (s.pic) pic.append(picture([s.pic], s.name)); pic.append(el('span', 'play')); b.append(pic, el('b', '', s.name)); b.onclick = () => demo(s, b); box.append(b); }
  showNext = d.next; if (d.next) { const m = el('i', 'rest'); box.append(m); ends.observe(m); }
  $('showbox').hidden = !box.children.length;
}
function demo(s, from) {
  const v = el('video'); v.src = s.video; v.controls = v.loop = v.autoplay = v.playsInline = true; if (s.pic) v.poster = s.pic; v.onerror = () => v.replaceWith(el('p', '', 'العرض ما فتح.')); v.play().catch(() => {});
  $('dname').textContent = s.name; $('dabout').textContent = s.about; $('duse').onclick = () => { $('demo').close(); studio('video'); $('prompt').value = s.about; $('prompt').dispatchEvent(new Event('input', { bubbles: true })); };
  zoom(from, $('demo'), () => { const box = frame(from, v); $('dstage').replaceChildren(box); $('demo').showModal(); $('demo').scrollTop = 0; document.body.style.overflow = 'hidden'; return box; });
}
/* folders */
let folders = [], inside = null, dropped = [];
const gone = new Set(), HUES = ['mint', 'violet', 'sky', 'gold', 'rose', 'steel'];
const folderCall = async b => { const r = await fetch('/higgs/api/folders', b && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).catch(() => null), d = await r?.json().catch(() => null); if (!r?.ok && !b && ++folderCall.n < 3) { await new Promise(go => setTimeout(go, 900 * folderCall.n)); return folderCall(); } if (r?.ok) { folders = d.list; dropped = d.bin || []; gone.clear(); for (const i of dropped) { gone.add(i.id); items.delete(i.id); } drawFolders(); return true; } if (b) toast(d?.why === 'same' ? 'في مجلد بنفس الاسم.' : 'ما انحفظ. جرّب كمان مرة.'); return false; };
folderCall.n = 0; // a list that did not come is asked for again by itself
async function newFolder() { const name = prompt('اسم المجلد')?.trim(); return name && await folderCall({ op: 'new', name }) ? folders.at(-1) : null; }
function drawFolders() {
  const trash = inside === 'bin' && dropped.length ? { id: 'bin', name: 'المحذوف', items: dropped.map(i => ({ ...i, bin: true })) } : null, held = x => x.items.filter(i => !gone.has(i.id)), f = trash || folders.find(x => x.id === inside); if (!f) inside = null;
  const chip = (name, hue, text, n, on, fn) => { const b = el('button', `tint ${hue}`); b.type = 'button'; b.append(badge(name), el('small', '', n == null ? '' : String(n)), el('b', '', text)); b.setAttribute('aria-pressed', on); b.onclick = fn; return b; };
  $('folders').replaceChildren(chip('all', 'steel', 'كل الشغل', null, !inside, () => { inside = null; drawFolders(); }), ...folders.map((x, n) => chip('folder', HUES[n % 5], x.name, held(x).length, x.id === inside, () => { inside = x.id; drawFolders(); })), chip('add', 'steel', 'مجلد جديد', null, false, newFolder), ...(dropped.length ? [chip('trash', 'rose', 'المحذوف', dropped.length, inside === 'bin', () => { inside = 'bin'; drawFolders(); })] : []));
  $('days').hidden = $('more').hidden = !!inside; document.querySelector('.seg').hidden = !!inside; document.getElementById('inside')?.remove(); $('empty').hidden = !!inside || items.size > 0;
  if (!f) return; const box = el('div'); box.id = 'inside'; const tools = el('div', 'fline'), grid = el('div', 'grid');
  const re = el('button', '', 'غيّر الاسم'), del = el('button', '', 'احذف المجلد'); re.onclick = () => { const name = prompt('الاسم الجديد', f.name)?.trim(); if (name) folderCall({ op: 'rename', id: f.id, name }); }; del.onclick = () => { if (confirm(`بتحذف مجلد «${f.name}»؟ الملفات بتضل بشغلك.`)) folderCall({ op: 'delete', id: f.id }); };
  const list = trash ? f.items : held(f); if (trash) tools.append(el('p', '', 'افتح أي ملف واكبس «رجّعها». الأصل ضايل بهيغزفيلد.')); else tools.append(re, del); grid.append(...list.map(i => card(i))); box.append(tools, list.length ? grid : el('p', 'empty', 'فاضي. افتح أي ملف واختار «حطها بمجلد».')); $('days').before(box);
}
// Deleting takes the file off every page at once. It is kept in the bin, so a wrong press costs nothing.
async function bin(it) {
  $('view').close(); gone.add(it.id); items.delete(it.id); drawFolders(); draw();
  if (await folderCall({ op: 'bin', item: it })) { draw(); return toast('انحذفت', 'رجّعها', () => bringBack(it)); }
  gone.delete(it.id); items.set(it.id, it); drawFolders(); draw();
}
async function bringBack(it) { if (await folderCall({ op: 'back', item: it.id })) { const { bin: _, ...good } = it; items.set(it.id, good); draw(); toast('رجعت لشغلك'); } }
function putAway() {
  const it = current, list = () => $('foldlist').replaceChildren(...folders.map(f => { const has = f.items.some(i => i.id === it.id), b = el('button', `btn ${has ? '' : 'soft'}`, f.name); b.type = 'button'; b.append(el('small', '', has ? 'موجودة، اكبس لتشيلها' : 'حطها هون')); b.onclick = async () => { b.disabled = true; if (await folderCall(has ? { op: 'drop', id: f.id, item: it.id } : { op: 'add', id: f.id, item: it })) toast(has ? 'انشالت من المجلد' : `انحطت بـ ${f.name}`); list(); }; return b; }), Object.assign(el('button', 'btn soft', '+ مجلد جديد'), { type: 'button', onclick: async () => { await newFolder(); list(); } }));
  list(); $('fold').showModal(); document.body.style.overflow = 'hidden';
}
$('tools').append(...Object.entries(TOOLS).map(([k, t]) => { const b = el('button', `tool ${PAINT[k]}`), c = el('span', 'cover'); b.type = 'button'; c.append(cover(FACE[k]), badge(k)); b.append(c, el('b', '', t.name), el('small', '', t.line)); b.onclick = () => studio(k); return b; }));
const hero = wall($('hero'), {
  make: it => { const b = el('button'); b.type = 'button'; b.onclick = () => open(it, b.firstChild); return b; },
  face: (it, first) => { const h = thumb(it, 1200, !first); if (h.tagName === 'VIDEO') { h.loop = true; h.setAttribute('muted', ''); } return h; },
  when: (it, first) => `${first ? 'آخر شغلك، ' : ''}${day(it.at)} ${clock(it.at)}` });
function covers() {
  if (type) return;
  const done = [...items.values()].filter(i => i.state === 'done' && i.url).sort((a, b) => b.at - a.at);
  const key = done.slice(0, 8).map(i => i.id).join(); if (key === worn) return; worn = key;
  const mine = done.filter(seenBig); $('hero').hidden = !mine.length; if (mine.length) hero(mine);
}

/* the studio */
const S = { tool: 'video', model: '', frames: [], refs: [], clip: [], look: {}, ratio: '16:9', res: '', sec: 5, count: 1, audio: false, price: null, sending: false };
const saved = (() => { try { return JSON.parse(store.get('hf-studio')) || {}; } catch { return {}; } })();
for (const k of ['ratio', 'look', 'audio']) if (saved[k] != null) S[k] = saved[k];
let quoting = 0, stamp = 0;
function follow() {
  $('sent').hidden = !S.sent; if (!S.sent) { dim($('sent')); return; } const all = S.sent.map(i => items.get(i)).filter(Boolean), ready = all.filter(i => i.state === 'done' && i.url), it = ready[0] || all[0], done = ready.length > 0, busy = all.some(i => i.state === 'working') || all.length < S.sent.length, lost = !done && it?.state === 'failed', key = `${it?.id}${done}`, n = S.sent.length;
  $('sentname').textContent = done ? (n === 1 ? 'نزلت' : `نزل ${ready.length} من ${n}`) : lost ? 'ما زبطت' : n === 1 ? 'انبعتت، عم تشتغل…' : `انبعت ${n} نسخ، عم يشتغلوا…`; $('sentnote').textContent = done ? 'اكبس وشوفها' : 'البرومبت ضايل تحت. عدّله وابعت كمان مرة.'; $('sent').disabled = !done;
  if ($('sent').key !== key) { $('sent').key = key; $('sentpic').replaceChildren(...(done && it.type !== 'audio' ? [thumb(it)] : [])); } if (!busy || lost) dim($('sent')); else shine($('sent'), document.querySelector('#slots img')); $('sent').onclick = done ? () => { $('studio').close(); open(it); } : null;
}
const shape = r => { const [w, h] = r.split(':'); return w / h; };
function studio(tool, media = {}) {
  S.into = null; S.tool = tool; S.frames = media.frames || []; S.refs = media.refs || []; S.clip = media.clip || [];
  const t = TOOLS[tool]; S.model = [media.model, saved[tool]].find(m => t.models.includes(m)) || t.models[0]; S.res = ''; S.count = 1; again.at = null; S.sent = null; forget(); follow();
  if (media.shape) S.ratio = [...MODELS[S.model].ratios].sort((a, b) => Math.abs(Math.log(media.shape / shape(a))) - Math.abs(Math.log(media.shape / shape(b))))[0];
  $('say').textContent = ''; form(); if (!$('studio').open) { $('studio').showModal(); document.body.style.overflow = 'hidden'; } $('studio').scrollTop = 0;
}
/* Choosing. The menu is ours, not the phone's: one press picks and the menu leaves by itself. */
const MAN = 'M50 14a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM50 36c13 0 19 8 19 19v24c0 4-6 4-6 0V58h-2v66c0 6-9 6-9 0V86h-4v38c0 6-9 6-9 0V58h-2v21c0 4-6 4-6 0V55c0-11 6-19 19-19z';
const CROP = { xwide: '-140 -108 380 268', wide: '-70 -14 240 160', full: '-26 -2 152 140', cowboy: '-12 4 124 104', medium: '2 6 96 80', mclose: '12 8 76 62', close: '20 6 60 48', xclose: '35 10 30 28' };
const SWATCH = { american: '#efe2d0,#8a6f5a 55%,#1d1a1a', liine: '#f0b765,#27406b 45%,#0d1b36', donia: '#fbeee6,#e6cbbd', window: '#ffffff,#cfe0ee 60%,#8ca6bd', sun: '#fff3c4 48%,#3a3128 52%', gold: '#ffe0a3,#e9964a 60%,#7c4328', stage: '#fff6dc 8%,#4b3a3f 40%,#120f16', moon: '#dfeafc,#5c7fb4 55%,#16264a' };
function sample(id, v) {
  if (id === 'ratio') { const i = el('i', 'shape'), r = shape(v), k = Math.min(34 / r, 34); i.style.width = `${Math.round(k * r)}px`; i.style.height = `${Math.round(k)}px`; return i; }
  if (id === 'light' && SWATCH[v]) { const i = el('i', 'swatch'); i.style.background = v === 'stage' ? `radial-gradient(circle at 50% 30%,${SWATCH[v]})` : `linear-gradient(120deg,${SWATCH[v]})`; return i; }
  if (id === 'shot' && CROP[v]) { const s = icon(MAN); s.setAttribute('viewBox', CROP[v]); s.setAttribute('class', 'man'); s.setAttribute('preserveAspectRatio', 'xMidYMid slice'); return s; }
  if (id === 'shot' && v) { const i = el('span', 'man'); i.append(sign(v)); return i; }
  return null;
}
// list: [value, name, , English name, group, sign, hue]
function menu(id, name, hue, list, value, on) {
  const box = $('menulist'), wide = id === 'ratio' || id === 'res' || id === 'count'; $('menuname').textContent = name; box.className = `body ${hue}${wide ? ' four' : ''}`; box.replaceChildren(); let group = null, grid = null, open = true;
  for (const [v, text, , en, g = '', mark, own] of list) {
    if (!grid || g !== group) { if (g) box.append(el('h3', '', g)); grid = el('div', 'opts'); box.append(grid); group = g; }
    const b = el('button', `opt tint ${own || hue}`), on2 = String(v) === String(value); b.type = 'button'; b.setAttribute('aria-pressed', on2); if (v === '') b.classList.add('any'); const pic = mark ? badge(mark) : sample(id, v), t = el('span'); t.append(el('b', '', text)); if (en) { const e = el('small', '', en); e.dir = 'ltr'; t.append(e); } if (/^[\d:.kp]+$/.test(text)) t.dir = 'ltr';
    if (pic) { pic.classList.add('cue'); b.append(pic); } b.append(t); b.onclick = () => { if (!open) return; open = false; on(v); $('menu').close(); $(`f-${id}`)?.focus({ preventScroll: true }); }; grid.append(b);
  }
  $('menu').showModal(); document.body.style.overflow = 'hidden'; $('menu').scrollTop = 0; const now = box.querySelector('[aria-pressed=true]'); if (now) { const r = now.getBoundingClientRect(), m = $('menu').getBoundingClientRect(); if (r.bottom > m.bottom - 40) $('menu').scrollTop = now.offsetTop - $('menu').clientHeight / 2; now.focus({ preventScroll: true }); }
}
function field(id, hue, label, list, value, set, on) {
  const text = (list.find(o => String(o[0]) === String(value)) || list[0])[1], b = el('button', `field tint ${hue}${set ? '' : ' free'}`), shown = el('b', '', text); if (/^[\d:.kp]+$/.test(text)) shown.dir = 'ltr';
  b.type = 'button'; b.id = `f-${id}`; b.setAttribute('aria-label', `${label}: ${text}`); b.setAttribute('aria-haspopup', 'dialog'); b.append(badge(id), shown); b.onclick = () => menu(id, label, hue, list, value, v => { on(v); form(); }); return b;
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
  $('sname').textContent = t.name; $('toolsign').replaceChildren(sign(S.tool)); $('tool').className = `pill ${PAINT[S.tool]}`;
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
  const few = [
    ...Object.entries(LOOK).filter(([k]) => m.kind === 'video' || k !== 'move').map(([k, l]) => field(k, TONE[k], l.name, [['', S.tool === 'camera' && l.original || l.any], ...l.of], S.look[k] || '', !!S.look[k], v => { S.look = { ...S.look, [k]: v }; })),
    ...(t.clip ? [] : [field('ratio', 'steel', 'المقاس', m.ratios.map(r => [r, r]), S.ratio, true, v => { S.ratio = v; })]),
    ...(m.res.length > 1 ? [field('res', 'steel', 'الدقة', m.res.map(r => [r, r]), S.res, true, v => { S.res = v; })] : []),
    field('count', 'rose', 'عدد النسخ', Array.from({ length: COPIES }, (_, n) => [n + 1, NUM[n]]), S.count, S.count > 1, v => { S.count = v; })];
  const model = field('model', 'steel', 'الموديل', t.models.map(k => [k, MODELS[k].name]), S.model, true, v => { S.model = v; S.res = ''; }); model.classList.add('model'); model.style.gridColumn = `span ${3 - few.length % 3}`;
  $('fields').replaceChildren(...few, model, ...(m.sec && S.tool !== 'camera' ? [length(m)] : []));
  store.set('hf-studio', JSON.stringify(Object.assign(saved, { [S.tool]: S.model, ratio: S.ratio, look: S.look, audio: S.audio })));
  price();
}
const body = () => ({ tool: S.tool, model: S.model, prompt: said(), look: S.look, frames: S.frames.map(i => i.id), refs: S.refs.map(i => i.id), clip: S.clip.map(i => i.id), ratio: S.ratio, res: S.res, sec: S.sec, count: S.count, audio: S.audio });
function missing() { const t = TOOLS[S.tool]; if (t.clip && !S.clip.length) return 'حط الفيديو'; if (!said().trim() && !(t.clip && Object.values(S.look).some(Boolean))) return t.clip ? 'اختار كاميرا أو اكتب' : 'اكتب الوصف'; return ''; }
function button(label, note = '', on = false) { $('golabel').textContent = label; $('price').textContent = note; $('go').disabled = !on; }
const cost = p => `${S.count > 1 ? `${NUM[S.count - 1]}، ` : ''}${p} كريدت`;
// The price follows every change. The button wakes only when the price on it is the price of what is on the screen.
function price() {
  clearTimeout(quoting); const mine = ++stamp; S.price = null; tools2(); if (S.sending || pen.busy) return;
  const m = missing(); if (m) return button(m);
  button('عم بحسب…');
  quoting = setTimeout(async () => {
    const r = await ask('make', body()).catch(() => null), d = await r?.json().catch(() => null); if (mine !== stamp) return;
    if (r?.status === 401) { $('studio').close(); ok = 0; return gate('انتهى الدخول. اوصل من جديد.'); }
    if (!r?.ok || !d) { button('ما زبط السعر'); $('say').textContent = d?.said ? `هيغزفيلد رفض: ${d.said}` : 'هيغزفيلد ما ردّ. غيّر إشي أو جرّب كمان شوي.'; return; }
    S.price = d.price; $('say').textContent = d.changed?.length ? `هيغزفيلد رح يعدّل: ${d.changed.join('، ')}` : ''; button(S.sent ? 'ولّد كمان مرة' : 'دوس', cost(d.price), true);
  }, 700);
}
$('prompt').oninput = () => { if (pen.send) pen.send = 'en'; $('pensay').textContent = ''; price(); }; $('audio').onchange = e => { S.audio = e.target.checked; form(); };
$('tool').onclick = () => menu('tool', 'الأداة', PAINT[S.tool], Object.entries(TOOLS).map(([k, v]) => [k, v.name, , , , k, PAINT[k]]), S.tool, to => { const a = TOOLS[to], text = said(); studio(to, a.clip ? { clip: S.clip } : { refs: S.refs, frames: a.frames ? S.frames : [] }); $('prompt').value = text; price(); });

/* Claude beside the request: it studies the words and writes them again in both languages: English on top, his Arabic under it.
   After he changes the Arabic, one press makes the English say the same. The language he touched last is the one that is sent, and it says so. */
const pen = { busy: null, send: '', old: null };
function said() { return $(pen.send === 'ar' ? 'arab' : 'prompt').value; }
function forget() { pen.busy?.abort(); Object.assign(pen, { busy: null, send: '', old: null }); $('arab').value = ''; $('pensay').textContent = ''; tools2(); }
function tools2() {
  const has = !!said().trim(), both = !!pen.send; $('claude').disabled = !pen.busy && !has; $('claudesay').textContent = pen.busy ? 'كلود بيدرسها… وقّف' : pen.send === 'ar' ? 'خلّي الإنجليزي زيه' : both ? 'رتّبها كمان مرة' : 'كلود يرتّبها'; $('pair').hidden = $('enline').hidden = !both; $('enline').classList.toggle('on', pen.send === 'en'); $('arline').classList.toggle('on', pen.send === 'ar');
  $('unpen').hidden = pen.old == null || !!pen.busy; $('wipe').hidden = !has || !!pen.busy; $('prompt').readOnly = $('arab').readOnly = !!pen.busy; if (pen.busy) shine(document.querySelector('.panel'), document.querySelector('#slots img')); else dim(document.querySelector('.panel'));
}
const WHYPEN = { credit: 'كلود واقف: رصيده بحساب Vercel فاضي. كلامك زي ما هو.', door: 'كلود واقف: باب Vercel ما فتح. كلامك زي ما هو.', busy: 'كلود مشغول هلقيت. جرّب كمان شوي.', slow: 'كلود طوّل وما ردّ. جرّب كمان مرة.' };
$('claude').onclick = async () => {
  if (pen.busy) { pen.busy.abort(); pen.busy = null; return price(); } const text = said(), match = pen.send === 'ar'; if (!text.trim()) return; const stop = pen.busy = new AbortController(); $('pensay').textContent = ''; document.activeElement?.blur(); button('كلود بيكتب…'); price();
  const r = await fetch('/lines/api/write', { method: 'POST', signal: AbortSignal.any ? AbortSignal.any([stop.signal, AbortSignal.timeout(90000)]) : stop.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body(), ...(match && { english: $('prompt').value }), pictures: [...S.frames, ...S.refs].map(i => i.url) }) }).catch(() => null), d = await r?.json().catch(() => null);
  if (pen.busy !== stop) return; pen.busy = null; // stopped, or the studio moved on to something else
  if (r?.ok && d?.ar && d?.en) { if (!match) pen.old = pen.send ? pen.old : text; pen.send = 'en'; $('prompt').value = d.en; $('arab').value = d.ar; $('pensay').textContent = match ? 'صار الإنجليزي زي العربي.' : 'غيّر بالعربي زي ما بدك، واكبس كلود، والإنجليزي بيصير زيه.'; } else $('pensay').textContent = WHYPEN[d?.why] || 'كلود ما كمّل. كلامك زي ما هو، جرّب كمان مرة.';
  price();
};
$('arab').oninput = () => { pen.send = 'ar'; $('pensay').textContent = ''; price(); };
$('wipe').onclick = () => { const old = said(); forget(); pen.old = old; $('prompt').value = ''; price(); };
$('unpen').onclick = () => { const old = pen.old; forget(); $('prompt').value = old; price(); };
$('claudesign').append(sign('claude')); $('wipe').append(sign('trash')); $('unpen').append(sign('back'));
$('form').onsubmit = async e => {
  e.preventDefault(); if (S.price == null || S.sending) return;
  S.sending = true; const paid = S.price; button('عم ببعت…');
  const r = await ask('make', { ...body(), go: true, price: paid }).catch(() => null), d = await r?.json().catch(() => null);
  S.sending = false; S.price = null;
  if (r?.ok && d?.ok) {
    const { tool, model, frames, refs, clip, look, ratio, res, sec, count, audio } = S; S.sent = d.ids || []; if (S.into) cut.sent(S.sent[0]);
    letters.unshift({ ids: S.sent, prompt: said(), S: { tool, model, frames, refs, clip, look, ratio, res, sec, count, audio } }); letters.length = Math.min(letters.length, 30); store.set('hf-sent', JSON.stringify(letters));
    // The form stays as it is. The button sleeps a moment, so one press can never become two.
    pend = Date.now(); button('انبعتت'); $('say').textContent = ''; follow(); $('studio').scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' }); setTimeout(() => S.sent && price(), 2500); return load();
  }
  if (r?.status === 409) { S.price = d.price; $('say').textContent = 'السعر تغيّر، وما انبعت إشي. شوف السعر الجديد.'; return button('دوس', cost(d.price), true); }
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
const clips = clipRoom({ $, el, icon, ask, toast, card, open, cut });

const why = { login: 'الدخول ما كمل. جرّب كمان مرة.', refused: 'هيغزفيلد ما وافق على الدخول. جرّب كمان مرة واضغط موافقة.', expired: 'صفحة الدخول طوّلت وانتهت. جرّب كمان مرة.' }[new URLSearchParams(location.search).get('e')];
if (location.search) history.replaceState(null, '', '/higgs');
load(); // a failed way in matters only when there is no sign-in at all
