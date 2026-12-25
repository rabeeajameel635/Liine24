'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

const items = new Map(), cards = new Map();
let type = '', next = null, busy = false, timer = 0, round = 0, ok = 0, failing = false;
// Everything newer than the last visit gets a "new" mark. The first visit marks nothing.
const seen = Number(store.get('hf-seen')) || Infinity;

const day = at => { if (!at) return 'بدون تاريخ'; const d = new Date(at), n = new Date(), gap = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return gap === 0 ? 'اليوم' : gap === 1 ? 'مبارح' : d.toLocaleDateString('ar-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }); };
const clock = at => (at ? new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
const pretty = m => (m || 'هيغسفيلد').replace(/_(\d+)_(\d+)/g, ' $1.$2').replace(/_/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase());
const small = (url, w) => (/^https:\/\/(d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net\//.test(url) ? `/_vercel/image?url=${encodeURIComponent(url)}&w=${w}&q=75` : url);
function toast(t) { const n = $('toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => n.classList.remove('on'), 2200); }

// Videos load their first frame only when their card comes near the screen.
const near = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { e.target.src = e.target.dataset.src; near.unobserve(e.target); } }, { rootMargin: '300px' });

function card(it) {
  const b = el('button', `card ${it.state}`), pic = el('span', 'pic'), name = el('span', 'name');
  b.type = 'button';
  if (it.state === 'working') { pic.append(el('span', '', 'عم يشتغل…')); b.disabled = true; }
  else if (it.state === 'failed' || !it.url) { pic.append(el('span', '', 'ما زبطت')); b.disabled = true; }
  else if (it.type === 'image') {
    const i = new Image(); i.loading = 'lazy'; i.alt = ''; i.src = it.thumb || small(it.url, 640);
    i.onerror = () => { i.onerror = () => i.replaceWith(el('span', '', 'الصورة ما فتحت')); i.src = it.url; };
    pic.append(i);
  } else if (it.type === 'video') {
    const v = el('video'); v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.tabIndex = -1; v.dataset.src = `${it.url}#t=0.1`;
    if (it.thumb) v.poster = it.thumb;
    near.observe(v); pic.append(v, el('span', 'play'));
  } else pic.append(el('span', '', it.type === 'audio' ? 'صوت' : '3D'), el('span', 'play'));
  if (it.state === 'done' && it.at > seen) pic.append(el('span', 'new', 'جديد'));
  const model = el('b', '', pretty(it.model)); model.dir = 'ltr';
  name.append(model, el('time', '', clock(it.at)));
  b.append(pic, name);
  b.setAttribute('aria-label', `${{ video: 'فيديو', image: 'صورة', audio: 'صوت' }[it.type] || 'ملف'} ${pretty(it.model)} ${clock(it.at)}`);
  b.onclick = () => open(it);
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
    if (sec !== at) box.insertBefore(sec, at); else at = at.nextSibling;
    const grid = sec.lastChild; let spot = grid.firstChild;
    for (const it of list) {
      const key = `${it.state}|${it.url}`; let c = cards.get(it.id);
      if (!c || c.key !== key) { const node = card(it); if (c) { if (c.node === spot) spot = node; c.node.replaceWith(node); } c = { key, node }; cards.set(it.id, c); }
      if (c.node !== spot) grid.insertBefore(c.node, spot); else spot = spot.nextSibling;
      kept.add(it.id);
    }
  }
  for (const [id, c] of cards) if (!kept.has(id)) { c.node.remove(); cards.delete(id); }
  for (const s of [...box.children]) if (!s.lastChild.children.length) s.remove();
  $('empty').hidden = items.size > 0;
}
function gate(message) {
  clearTimeout(timer); round++; busy = false; items.clear(); cards.clear(); $('days').replaceChildren();
  $('room').hidden = $('live').hidden = true; $('gate').hidden = false;
  $('err').hidden = !message; $('err').textContent = message || '';
}
function status() {
  const l = $('live'); l.hidden = !ok; l.classList.toggle('off', failing);
  l.lastChild.textContent = failing ? `آخر تحديث ${clock(ok)}` : `محدّث ${clock(ok)}`;
  $('warn').hidden = !failing; $('warn').textContent = failing ? 'هيغسفيلد ما ردّ. بجرّب كمان مرة لحالي.' : '';
}
const ask = url => (navigator.locks ? navigator.locks.request('hf-feed', () => fetch(url)) : fetch(url)); // one tab at a time renews the sign-in

async function load(older = false) {
  if (busy) return; busy = true; clearTimeout(timer);
  const mine = round, q = new URLSearchParams();
  if (type) q.set('type', type);
  if (older) q.set('cursor', next);
  try {
    const r = await ask(`/api/feed?${q}`);
    if (mine !== round) return;
    if (r.status === 401) return gate(ok ? 'انتهى الدخول. اوصل من جديد.' : '');
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    if (mine !== round) return;
    const first = !items.size;
    for (const it of d.items) items.set(it.id, it);
    if (older || first) next = d.next;
    if (d.credits != null) $('credits').textContent = `الرصيد ${d.credits.toLocaleString('en-US')}`;
    ok = Date.now(); failing = false;
    $('gate').hidden = true; $('room').hidden = false;
    draw();
    store.set('hf-seen', Math.max(Number(store.get('hf-seen')) || 0, ...d.items.map(i => i.at || 0)));
  } catch { if (mine !== round) return; failing = true; if (!ok) { gate('ما قدرت أوصل لهيغسفيلد هلقيت. جرّب كمان شوي.'); return; } }
  finally { if (mine === round) busy = false; }
  status(); plan();
  tail.disconnect(); if (next && !failing) tail.observe($('more')); // asks again when the end is still on screen
}
// Quick while something is being made, calm otherwise, silent when the page is hidden.
function plan() { clearTimeout(timer); if (document.hidden || !ok) return; const working = [...items.values()].some(i => i.state === 'working' && Date.now() - i.at < 36e5); timer = setTimeout(load, failing ? 30000 : working ? 8000 : 25000); }

let current = null;
function open(it) {
  current = it; const s = $('stage'); let m;
  if (it.type === 'image') { m = new Image(); m.alt = ''; m.src = small(it.url, 1200); m.onerror = () => { m.onerror = null; m.src = it.url; }; }
  else if (it.type === '3d') m = el('p', '', 'ملف 3D: افتحه من الأصل');
  else { m = el(it.type); m.controls = true; m.autoplay = true; m.playsInline = true; m.src = it.url; m.onerror = () => m.replaceWith(el('p', '', 'الملف ما فتح. جرّب «افتح الأصل».')); }
  s.replaceChildren(m);
  $('vmodel').textContent = pretty(it.model); $('vtime').textContent = `${day(it.at)} ${clock(it.at)}`;
  $('vprompt').hidden = !it.prompt; $('vprompt').textContent = it.prompt; $('vopen').href = it.url;
  $('view').showModal(); $('view').scrollTop = 0; document.body.style.overflow = 'hidden';
}
$('view').addEventListener('close', () => { $('stage').replaceChildren(); document.body.style.overflow = ''; });
$('close').onclick = () => $('view').close();
$('vcopy').onclick = async () => { try { await navigator.clipboard.writeText(current.url); toast('الرابط انسخ'); } catch { toast('ما قدرت أنسخ. افتح الأصل وانسخ من هناك.'); } };
document.querySelector('.seg').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.dataset.type === type) return;
  for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
  type = b.dataset.type; round++; busy = false; next = null; items.clear(); cards.clear(); $('days').replaceChildren(); $('empty').hidden = true; load();
};
$('connect').onclick = e => { e.currentTarget.classList.add('busy'); e.currentTarget.textContent = 'عم بفتح هيغسفيلد…'; };
$('out').onclick = async () => { const r = await fetch('/api/logout', { method: 'POST' }).catch(() => null); if (r?.ok) { ok = 0; gate(); } else toast('ما انفصل. جرّب كمان مرة.'); };
document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(timer) : ok && load()));
window.addEventListener('pageshow', e => { if (e.persisted) { $('connect').classList.remove('busy'); $('connect').textContent = 'اوصل هيغسفيلد'; } });
const tail = new IntersectionObserver(l => { if (l[0].isIntersecting && next && !busy) load(true); }, { rootMargin: '700px' });

const why = { login: 'الدخول ما كمل. جرّب كمان مرة.', refused: 'هيغسفيلد ما وافق على الدخول. جرّب كمان مرة واضغط موافقة.', expired: 'صفحة الدخول طوّلت وانتهت. جرّب كمان مرة.' }[new URLSearchParams(location.search).get('e')];
if (location.search) history.replaceState(null, '', '/');
if (why) gate(why); else load();
