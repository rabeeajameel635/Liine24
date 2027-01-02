// The clips page of the studio. Three steps and no more: the clips, the songs inside one, and one song with its shots and its timeline.
import { zoom } from './ios.js';
import { sign } from './icons.js';
import { HUES, file, length, library, shotsIn, songsIn, square, tile } from './tiles.js';
const PLAY = 'M8 5.500v13l11-6.500z', STOP = 'M8 7h3v10H8zM13.500 7h3v10h-3z', PLUS = 'M12 5v14M5 12h14';
export function clipRoom({ $, el, icon, ask, toast, card, open, cut }) {
  const D = $('clips'), box = $('clipsbody'), ear = $('clipsear'); let L = null, at = { clip: null, song: null }, loading = null;
  const last = { get() { try { return JSON.parse(localStorage.getItem('hf-song')); } catch { return null; } }, set(v) { try { localStorage.setItem('hf-song', JSON.stringify(v)); } catch { /* private window */ } } };
  const clip = () => L?.clips.find(c => c.id === at.clip), song = () => clip()?.songs.find(s => s.p === at.song), hue = (x, l) => HUES[Math.max(0, l.indexOf(x)) % HUES.length];
  const button = (c, text, fn) => { const b = el('button', c, text); b.type = 'button'; b.onclick = fn; return b; };
  const plus = (name, fn) => { const m = el('i', 'mark'), p = el('span', 'pic'), b = tile('button', 'add', p, name); m.append(icon(PLUS)); p.append(m); b.onclick = fn; return b; };

  async function load() { loading ||= library().then(d => { L = d; return true; }, () => false).finally(() => { loading = null; }); return loading; }
  async function shelf() { const ok = await load(); $('clipbox').hidden = !ok && !L; if (!L) return; $('clipshelf').replaceChildren(...L.clips.slice(0, 8).map(c => { const b = clipTile(c); b.onclick = () => enter(c, null, b); return b; }), plus('كليب جديد', create)); }
  const clipTile = c => tile('button', hue(c, L.clips), square(c.pics, sign('music'), `غلاف ${c.name}`), c.name, c.songs.length || !c.videos.length ? songsIn(c.songs.length) : c.videos.length === 1 ? 'فيديو واحد' : `${c.videos.length} فيديو`);

  /* moving between the three steps: the square that was touched grows into the page it opens */
  function enter(c, s, from) { stop(); at = { clip: c?.id || null, song: s?.p || null }; if (s) last.set(at); zoom(from, D, () => { draw(); if (!D.open) { D.showModal(); document.body.style.overflow = 'hidden'; } D.scrollTop = 0; return box.querySelector('.songface .pic'); }); }
  const up = () => { stop(); if (at.song) at.song = null; else if (at.clip) at.clip = null; else return D.close(); draw(); D.scrollTop = 0; };
  D.querySelector('[data-close]').onclick = up;
  D.addEventListener('close', () => { stop(); shelf(); });

  function draw() {
    const c = clip(), s = song(); box.replaceChildren(); $('clipsname').textContent = s ? s.name : c ? c.name : 'الكليبات'; $('clipsname').dir = 'auto';
    if (!L) { box.append(el('div', 'tiles')); for (let i = 0; i < 4; i++) box.firstChild.append(el('span', 'soon blank')); return; }
    if (s) return one(c, s); if (c) return songs(c);
    const g = el('div', 'tiles'), was = last.get(), wc = L.clips.find(x => x.id === was?.clip), ws = wc?.songs.find(x => x.p === was?.song);
    if (ws) { const r = button('resume', '', () => enter(wc, ws, r)), t = el('span'); t.append(Object.assign(el('b', '', ws.name), { dir: 'auto' }), el('small', '', `كمّل من ${wc.name}`)); r.append(square(ws.pics.slice(0, 1), sign('music'), ''), t, icon('M15 5l-7 7 7 7')); r.classList.add('sq', hue(ws, wc.songs)); box.append(r); }
    g.append(...L.clips.map(x => { const b = clipTile(x); b.onclick = () => enter(x, null, b); return b; }), plus('كليب جديد', create)); box.append(g);
  }
  function songs(c) {
    const g = el('div', 'tiles');
    g.append(...c.songs.map(s => { const w = el('div', 'songsq'), b = tile('button', hue(s, c.songs), square(s.pics, sign('music'), `غلاف ${s.name}`), s.name, [length(s.dur), s.kind, s.items.length && shotsIn(s.items.length)].filter(Boolean).join('، ')); b.firstChild.append(el('span', 'no', String(s.n))); b.setAttribute('aria-label', `أغنية ${s.n}، ${s.name}`); b.onclick = () => enter(c, s, b); w.append(b, hear(s)); return w; }),
      plus('أغنية جديدة', () => { location.href = `/videos#f=${c.id}&k=audio`; }));
    if (!c.songs.length) box.append(el('p', 'hint', 'هالكليب بلا أغاني لسه. ارفع أول أغنية، وبتصير أغنية 1.')); box.append(g);
    if (c.videos.length) { const v = el('div', 'tiles'); v.append(...c.videos.map((x, i) => { const b = tile('button', 'sky', square([x.pic], sign('video'), `فيديو ${i + 1}`), `فيديو ${i + 1}`, length(x.dur)); b.onclick = () => { location.href = `/videos#f=${c.id}&k=video`; }; return b; })); box.append(el('h2', '', 'الفيديوهات'), v); }
    const f = el('p', 'fline'); f.append(button('', 'غيّر الاسم', async () => { const name = prompt('اسم الكليب', c.name)?.trim(); if (name && name !== c.name) await site({ op: 'rename', id: c.id, name }); }), button('', 'كل ملفاته', () => { location.href = `/videos#f=${c.id}`; })); box.append(f);
  }
  function one(c, s) {
    const top = el('div', 'songface'), side = el('div'), seek = el('div', 'seek'), r = document.createElement('input'), now = el('span', '', '0:00'), all = el('span', '', length(s.dur) || '0:00'); r.type = 'range'; r.min = 0; r.step = .1; r.max = s.dur || 1; r.value = 0; r.setAttribute('aria-label', 'مكانك بالأغنية'); seek.append(now, r, all);
    const face = square(s.pics, sign('music'), `غلاف ${s.name}`), play = hear(s); top.classList.add('sq', hue(s, c.songs)); play.tell = () => { const mine = ear.song === s.p, t = mine ? ear.currentTime : 0, d = (mine && ear.duration) || s.dur || 1; r.max = d; if (document.activeElement !== r || !ear.paused) r.value = t; r.style.setProperty('--at', `${t / d * 100}%`); now.textContent = length(t) || '0:00'; all.textContent = length(d) || '0:00'; };
    r.oninput = () => { aim(s); ear.currentTime = Number(r.value); play.tell(); }; side.append(el('small', '', [`أغنية ${s.n}`, s.kind].filter(Boolean).join('، ')), seek); top.append(face, play, side); box.append(top); play.tell();
    const line = cut.info(s.film), t = button('timeline tint gold', '', () => timeline(c, s)), b = el('span', 'badge'), w = el('span'); b.append(sign('cut')); w.append(el('b', '', line ? 'افتح التايم لاين' : 'اعمل تايم لاين'), el('small', '', line || 'الأغنية ولقطاتها بيجهزوا لحالهم')); t.append(b, w, icon('M15 5l-7 7 7 7')); box.append(t);
    const h = el('div', 'row'); h.append(el('h2', '', 'اللقطات')); if (s.items.length) h.append(button('pill', 'حط لقطات', () => pick(s))); box.append(h); if (!L.songs) return box.append(el('p', 'empty', 'لقطات الأغنية ما وصلت. ارجع وافتحها كمان مرة.'));
    if (!s.items.length) return box.append(el('p', 'hint', 'اختار لقطات هالأغنية من شغلك. أول أربعة بيصيروا غلافها.'), button('btn', 'حط لقطات', () => pick(s))); const g = el('div', 'grid'); g.append(...s.items.map(i => card({ ...i, song: s.p }, (it, from) => open(it, from, s.items.map(x => ({ ...x, song: s.p })))))); box.append(g);
  }

  /* hearing a song, from its square or from its page */
  const marks = new Set();
  function hear(s) { const b = button('hear', '', () => { if (ear.song === s.p && !ear.paused) return ear.pause(); aim(s); ear.play().catch(() => toast('الأغنية ما فتحت. جرّب كمان مرة.')); }); b.song = s.p; marks.add(b); show(b); return b; }
  function aim(s) { if (ear.song === s.p) return; ear.song = s.p; ear.src = file(s.p); }
  function show(b) { const on = ear.song === b.song && !ear.paused; b.replaceChildren(icon(on ? STOP : PLAY)); b.setAttribute('aria-label', on ? 'وقّفها' : 'اسمعها'); b.classList.toggle('on', on); }
  const tell = () => { for (const b of marks) if (b.isConnected) { show(b); b.tell?.(); } else marks.delete(b); };
  for (const e of ['play', 'pause', 'ended', 'loadedmetadata']) ear.addEventListener(e, tell); ear.addEventListener('timeupdate', () => { for (const b of marks) b.isConnected && b.tell?.(); });
  const stop = () => { ear.pause(); };

  /* changes */
  async function site(body) { const r = await fetch('/api/lib', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null), d = await r?.json().catch(() => null); if (!d?.ok) { toast('ما انحفظ. جرّب كمان مرة.'); return null; } await load(); if (D.open) draw(); shelf(); return d; }
  async function create() { const name = prompt('اسم الكليب')?.trim(); if (!name) return; const d = await site({ op: 'new', name }), c = d && L.clips.find(x => x.id === d.id); if (c) enter(c, null, null); }
  async function save(body) { const r = await ask('songs', body).catch(() => null); if (!r?.ok) { toast('ما انحفظ. جرّب كمان مرة.'); return false; } await load(); if (D.open) draw(); return true; }
  async function timeline(c, s) {
    stop(); if (cut.info(s.film)) return cut.start(s.film);
    const id = await cut.make({ name: s.name, items: s.items, song: { name: s.name, get: () => fetch(file(s.p)).then(r => (r.ok ? r.blob() : Promise.reject(new Error(r.status)))) } }); if (id) save({ op: 'film', song: s.p, film: id });
  }

  /* choosing shots: touched in order, and what the song already has carries a tick */
  let A = null;
  function pick(s) { stop(); A = { s, got: [], cursor: null }; $('songadds').replaceChildren(); mark(); $('songadd').showModal(); more(); }
  async function more() { const mine = A; $('songmore').hidden = true; const r = await ask(`feed?${mine.cursor ? `cursor=${mine.cursor}` : ''}`).catch(() => null); if (mine !== A) return; if (!r?.ok) { $('songmore').hidden = false; return toast('ما قدرت أجيب شغلك. جرّب كمان شوي.'); } const d = await r.json(); mine.cursor = d.next; $('songadds').append(...d.items.filter(i => i.state === 'done' && i.url && (i.type === 'image' || i.type === 'video')).map(i => { const b = card(i, () => { if (A.s.items.some(x => x.id === i.id)) return; const n = A.got.findIndex(x => x.id === i.id); if (n < 0) A.got.push(i); else A.got.splice(n, 1); mark(); }); b.it = i; return b; })); $('songmore').hidden = !d.next; mark(); }
  function mark() { for (const b of $('songadds').children) { const had = A.s.items.some(x => x.id === b.it.id), n = A.got.findIndex(x => x.id === b.it.id); let m = b.querySelector('.got'); b.classList.toggle('had', had); if (!had && n < 0) { m?.remove(); b.removeAttribute('aria-pressed'); continue; } if (!m) b.querySelector('.pic').append(m = el('span', 'got')); m.textContent = had ? '✓' : n + 1; b.setAttribute('aria-pressed', 'true'); } $('songgo').disabled = !A.got.length; $('songgo').textContent = A.got.length ? `حط ${shotsIn(A.got.length)}` : 'اختار بالترتيب'; }
  $('songmore').onclick = more; $('songgo').onclick = async () => { const mine = A; $('songgo').disabled = true; if (await save({ op: 'add', song: mine.s.p, items: mine.got })) { $('songadd').close(); toast('انحطت بالأغنية'); } else if (A === mine) mark(); };
  cut.changed(() => D.open && L && draw()); cut.library(() => (L?.clips || []).flatMap(c => c.songs.map(s => ({ url: file(s.p), name: s.name, from: [c.name, s.kind, length(s.dur)].filter(Boolean).join('، ') }))));
  const missed = () => box.replaceChildren(el('p', 'empty', 'الكليبات ما وصلت.'), button('btn', 'جرّب كمان مرة', () => { draw(); fill(); })), fill = async () => { const ok = await load(); if (D.open) { if (L) draw(); else if (!ok) missed(); } };
  return { shelf, drop: async it => { if (await save({ op: 'drop', song: it.song, item: it.id })) toast('انشالت من الأغنية. الأصل ضايل بشغلك.'); },
    start(id) { at = { clip: id || null, song: null }; draw(); D.from = null; if (!D.open) D.showModal(); document.body.style.overflow = 'hidden'; fill(); } };
}
