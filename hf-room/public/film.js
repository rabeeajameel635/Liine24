// The timeline. The shots stand under each other, numbered. A shot is held until it floats, carried to its place, or touched to open and be cut from the inside.
import { calm } from './ios.js';
import { dim, shine } from './light.js';
export function filmRoom({ $, el, icon, ask, toast, day, clock, card, S, studio, again, open, send }) {
  const D = $('film'), list = $('shots'), post = b => ask('films', b), P9 = { on: 0, i: -1, t: 0, playing: false, warm: '' };
  let films = [], F = null, undo = [], redo = [], opened = null, dirty = false, saving = null, saveIn = 0, watchIn = 0, exporting = false;
  const key = () => Math.random().toString(36).slice(2, 9), len = c => (c.id ? c.out - c.in : c.len), live = () => F.clips.filter(c => c.id), total = () => live().reduce((t, c) => t + len(c), 0);
  const starts = c => { let t = 0; for (const x of live()) { if (x === c) break; t += len(x); } return t; };
  const time = ms => { const s = Math.max(0, Math.floor(ms / 1000 + .05)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, secs = ms => `${(ms / 1000).toFixed(1)} ث`;
  const many = n => (n === 0 ? 'فاضي' : n === 1 ? 'لقطة وحدة' : n === 2 ? 'لقطتين' : n < 11 ? `${n} لقطات` : `${n} لقطة`);

  /* saving: a moment after the last change, one at a time, never over a newer copy */
  const state = () => ({ name: F.name, ratio: F.ratio, clips: F.clips, song: F.song }), copy = () => JSON.stringify(state());
  function edit(fn, quiet) { if (!quiet) { undo.push(copy()); if (undo.length > 60) undo.shift(); redo = []; } fn(); draw(); later(); }
  function later() { dirty = true; clearTimeout(saveIn); saveIn = setTimeout(save, 500); }
  async function save() {
    clearTimeout(saveIn); if (saving) { await saving; } if (!dirty || !F) return !dirty; const f = F; dirty = false;
    saving = post({ op: 'save', id: f.id, rev: f.rev, film: state() }).then(async r => {
      const d = await r.json().catch(() => null); if (r.ok) { f.rev = d.rev; f.at = d.at; return true; }
      if (r.status === 409) { await load(); const now = films.find(x => x.id === f.id); if (F === f && now) { toast('انعدّل من جهاز ثاني. جبت آخر نسخة.'); show(now); } return false; } throw new Error(r.status);
    }).catch(() => { dirty = true; if (F === f) { toast('لسه ما انحفظ. بجرّب كمان مرة لحالي.'); saveIn = setTimeout(save, 5000); } return false; });
    const ok = await saving; saving = null; return ok;
  }
  const back = (from, to) => { if (!from.length) return; to.push(copy()); Object.assign(F, JSON.parse(from.pop())); if (!F.clips.some(c => c.k === opened)) opened = null; halt(); draw(); later(); };
  $('undo').onclick = () => back(undo, redo); $('redo').onclick = () => back(redo, undo);
  async function load() { let r; for (let n = 0; n < 3; n++) { r = await post().catch(() => null); if (r?.ok) break; await new Promise(go => setTimeout(go, 900 * (n + 1))); } const d = r?.ok ? await r.json() : null; if (d) { films = d.list; shelf(); } return !!d; }

  /* still frames, taken one after the other by a single hidden player */
  const eye = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto' }), kept = new Map(); let line = Promise.resolve();
  const once = (n, ev, ms) => new Promise((yes, no) => { const t = setTimeout(() => done(no), ms), done = f => { clearTimeout(t); n.removeEventListener(ev, good); n.removeEventListener('error', bad); f(); }, good = () => done(yes), bad = () => done(no); n.addEventListener(ev, good); n.addEventListener('error', bad); });
  const seek = async (v, s) => { if (Math.abs(v.currentTime - s) < .01 && v.readyState > 1) return; const w = once(v, 'seeked', 5000); v.currentTime = s; await w; };
  function still(url, ms, c, wide = 160) {
    const id = `${url}@${Math.round(ms / 100)}`, paint = src => { c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.classList.add('on'); };
    if (kept.has(id)) return paint(kept.get(id));
    line = line.then(async () => {
      if (!c.isConnected) return; if (kept.has(id)) return paint(kept.get(id));
      if (eye.at !== url) { eye.at = url; const w = once(eye, 'loadeddata', 9000); eye.src = url; eye.load(); await w; }
      await seek(eye, Math.min(ms / 1000 + .02, Math.max(0, eye.duration - .06))); const n = document.createElement('canvas'), k = wide * 2 / eye.videoWidth; n.width = eye.videoWidth * k; n.height = eye.videoHeight * k; n.getContext('2d').drawImage(eye, 0, 0, n.width, n.height); if (kept.size > 400) kept.delete(kept.keys().next().value); kept.set(id, n); paint(n);
    }).catch(() => { eye.at = ''; });
  }
  async function measure(url) { const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'metadata' }), w = once(v, 'loadedmetadata', 15000); v.src = url; await w; const out = { dur: Math.floor(v.duration * 1000), shape: v.videoWidth / v.videoHeight }; v.removeAttribute('src'); v.load(); return out; }

  /* the picture on top: two players take turns, so a cut is a cut and not a pause */
  const V = [$('va'), $('vb')], song = $('songplay');
  const aim = (v, c, ms) => { const s = ms / 1000; v.want = s; if (v.at !== c.url) { v.at = c.url; v.src = c.url; v.load(); } else if (v.readyState > 0) v.currentTime = s; };
  for (const v of V) { v.addEventListener('loadedmetadata', () => { if (v.want) v.currentTime = v.want; }); v.addEventListener('waiting', () => setTimeout(() => { if (P9.playing && v === V[P9.on] && v.readyState < 3) song.pause(); }, 220)); }
  const hasSong = () => F?.song && P9.t < F.song.dur - F.song.in - 60, find = t => { const l = live(); let s = 0; for (let i = 0; i < l.length; i++) { const n = len(l[i]); if (t < s + n || i === l.length - 1) return { i, c: l[i], s, off: Math.min(Math.max(0, t - s), n) }; s += n; } return null; };
  function warm() { const n = live()[P9.i + 1], v = V[1 - P9.on]; if (n) { v.muted = !!F.song; aim(v, n, n.in); } }
  function look(t) { // stand still on one moment of the film
    const f = find(t); P9.t = t; $('screen').classList.toggle('empty', !f); if (!f) { P9.i = -1; return tell(); }
    P9.i = f.i; aim(V[P9.on], f.c, f.c.in + f.off); face(); tell();
  }
  const face = () => V.forEach((v, n) => v.classList.toggle('on', n === P9.on));
  function play() {
    const all = total(); if (!all) return; if (P9.t >= all - 60) P9.t = 0; const f = find(P9.t), v = V[P9.on], o = V[1 - P9.on]; P9.i = f.i; P9.playing = true;
    V.forEach(x => { x.muted = !!F.song; x.playbackRate = 1; }); if (!P9.free) { P9.free = true; o.play().catch(() => {}); o.pause(); } // a phone lets a player speak only if it was touched once
    aim(v, f.c, f.c.in + f.off); face(); v.play().catch(() => halt()); if (hasSong()) { song.currentTime = (F.song.in + P9.t) / 1000; song.play().catch(() => {}); } warm(); tell(); requestAnimationFrame(tick);
  }
  function halt() { P9.playing = false; V.forEach(v => v.pause()); song.pause(); tell(); }
  function tick() {
    if (!P9.playing) return; const l = live(), c = l[P9.i]; if (!c) return halt(); const v = V[P9.on], s = starts(c), led = F.song && !song.paused && !song.ended, on = v.readyState > 1 && !v.seeking;
    // The song stops while a picture is still arriving, and joins again on the same moment.
    if (!led && on && !v.paused && hasSong() && performance.now() - (P9.asked || 0) > 250) { P9.asked = performance.now(); song.currentTime = (F.song.in + s + v.currentTime * 1000 - c.in) / 1000; song.play().catch(() => {}); }
    const pos = led ? song.currentTime * 1000 - F.song.in : on ? s + v.currentTime * 1000 - c.in : P9.t; P9.t = Math.max(s, Math.min(pos, s + len(c)));
    if (pos >= s + len(c) - 12 || v.ended) {
      if (!l[P9.i + 1]) { halt(); P9.t = total(); return tell(); }
      const n = V[1 - P9.on]; n.playbackRate = 1; P9.i++; P9.on = 1 - P9.on; n.play().catch(() => halt()); face(); v.pause(); warm(); reveal(rows.get(l[P9.i].k)?.li);
    } else if (led && on) { // the song is never touched: the silent picture hurries or waits a little until they meet
      const off = c.in + pos - s - v.currentTime * 1000; if (Math.abs(off) > 700) v.currentTime = (c.in + pos - s) / 1000; else v.playbackRate = Math.abs(off) < 35 ? 1 : 1 + Math.max(-.25, Math.min(.25, off / 600));
    }
    tell(); requestAnimationFrame(tick);
  }
  function tell() {
    const all = F ? total() : 0; $('ftime').textContent = time(P9.t); $('fall').textContent = time(all); const r = $('fseek'); r.max = all || 1; if (document.activeElement !== r || P9.playing) r.value = P9.t; r.style.setProperty('--at', `${all ? P9.t / all * 100 : 0}%`); r.disabled = !all;
    const c = F && live()[P9.i]; for (const n of list.children) n.classList.toggle('now', P9.playing && n.dataset.k === c?.k); if (c && opened === c.k) needle(c); bar();
  }
  $('fseek').oninput = e => { if (P9.playing) halt(); look(Number(e.target.value)); };
  V.forEach(v => { v.onclick = () => (P9.playing ? halt() : play()); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (P9.playing) halt(); if (dirty) save(); } });

  /* the list */
  const rows = new Map();
  function row(c) {
    const li = el('li', 'shot'), head = el('button', 'shothead'), no = el('b', 'no'), pic = el('span', 'shotpic'), cv = document.createElement('canvas'), what = el('span', 'what'), grip = el('span', 'grip'), body = el('div', 'shotbody'); head.type = 'button'; li.dataset.k = c.k;
    grip.append(icon('M5 9h14M5 15h14')); pic.append(cv); what.append(el('b'), el('small')); head.append(no, pic, what, grip); li.append(head, body);
    head.onclick = () => { if (justMoved) return; toggle(c.k); }; head.onkeydown = e => { const by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!by || !e.altKey) return; e.preventDefault(); const i = F.clips.findIndex(x => x.k === c.k), j = i + by; if (j >= 0 && j < F.clips.length) { edit(() => F.clips.splice(j, 0, ...F.clips.splice(i, 1))); rows.get(c.k).head.focus(); } };
    return { li, head, no, cv, what, body };
  }
  function draw() {
    const want = new Set(F.clips.map(c => c.k)); for (const [k, r] of rows) if (!want.has(k)) { r.li.remove(); rows.delete(k); }
    let at = list.firstElementChild, t = 0;
    F.clips.forEach((c, i) => {
      let r = rows.get(c.k); if (!r) rows.set(c.k, r = row(c)); if (r.li !== at) list.insertBefore(r.li, at); else at = at.nextElementSibling;
      r.no.textContent = i + 1; r.li.classList.toggle('making', !!c.next); r.what.firstChild.textContent = c.id ? secs(len(c)) : c.lost ? 'ما زبطت' : 'عم تنعمل…'; r.what.lastChild.textContent = c.lost ? 'اكبس وعدّلها' : c.id && c.next ? 'البديل عم ينعمل…' : c.id ? `من ${time(t)}` : 'بتنزل هون لحالها'; r.head.setAttribute('aria-label', `لقطة ${i + 1}، ${r.what.textContent}`); r.head.setAttribute('aria-expanded', opened === c.k);
      const face = c.id && `${c.url}@${Math.round(c.in / 100)}`; if (face && r.face !== face) { r.face = face; still(c.url, c.in, r.cv); } if (c.id) t += len(c); if (c.next) { const near = F.clips.slice(0, i + 1).reverse().find(x => x.id && rows.get(x.k)?.cv.classList.contains('on')); shine(r.li, near && rows.get(near.k).cv); } else dim(r.li);
      const isOpen = opened === c.k; r.li.classList.toggle('open', isOpen); if (isOpen) inside(c, r); else if (r.trim) { r.trim = null; const b = r.body; setTimeout(() => { if (!r.trim) b.replaceChildren(); }, calm ? 0 : 350); }
    });
    $('noshots').hidden = F.clips.length > 0; $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; if ($('filmname') !== document.activeElement) $('filmname').value = F.name; $('screen').style.setProperty('--n', { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1 }[F.ratio]); $('fratio').textContent = F.ratio;
    $('export').disabled = exporting || !live().length; const o = F.out?.[0]; $('lastout').hidden = !o; $('fdelete').hidden = false; $('songname').textContent = F.song ? F.song.name || 'الأغنية' : 'حط أغنية'; $('songrow').classList.toggle('has', !!F.song); wave($('songwave'), F.song, 0, F.song?.dur, F.song && [F.song.in, F.song.in + total()]);
    if (F.song && song.at !== F.song.url) { song.at = F.song.url; song.src = F.song.url; } if (!F.song && song.at) { song.at = ''; song.removeAttribute('src'); song.load(); }
    if (!P9.playing) { P9.t = Math.min(P9.t, total()); const f = find(P9.t); if (f) { P9.i = f.i; if (V[P9.on].at !== f.c.url) look(P9.t); } else look(0); } tell(); watch();
  }
  function toggle(k) { const c = F.clips.find(x => x.k === k); if (!c) return; if (c.lost) return redoLost(c); if (!c.id) return toast('لسه عم تنعمل. بتنزل هون لحالها.'); opened = opened === k ? null : k; if (P9.playing) halt(); draw(); if (opened) { look(starts(c)); setTimeout(() => reveal(rows.get(k)?.li), calm ? 0 : 330); } }

  // Brings a shot between the picture on top and the bar below. When it is taller than that, its lower end wins: the tools are there.
  function reveal(li) { if (!li) return; const r = li.getBoundingClientRect(), top = $('ftop').getBoundingClientRect().bottom + 6, low = $('composer').getBoundingClientRect().top - 10, by = r.bottom > low ? r.bottom - low : r.top < top ? Math.max(r.top - top, r.bottom - low) : 0; if (by) D.scrollBy({ top: by, behavior: calm ? 'instant' : 'smooth' }); }

  /* inside one shot: the whole take is there, and its two ends are held by the fingers */
  function inside(c, r) {
    if (r.trim?.url === c.url) return r.trim.set(c);
    const box = el('div', 'inside'), strip = el('div', 'take'), pics = el('div', 'pics'), keep = el('div', 'keep'), a = el('i', 'end a'), b = el('i', 'end b'), at = el('i', 'needle'), w = document.createElement('canvas'), note = el('p', 'trimnote'), tools = el('div', 'shottools'); w.className = 'wave';
    const n = Math.max(4, Math.min(9, Math.round(Math.min(innerWidth, 720) / 62))); for (let i = 0; i < n; i++) { const x = document.createElement('canvas'); pics.append(x); } keep.append(a, b); strip.append(pics, keep, at);
    const tool = (d, t, fn) => { const x = el('button', '', t); x.type = 'button'; const s = el('i'); s.append(icon(d)); x.prepend(s); x.onclick = fn; return x; }, me = () => F.clips.find(x => x.k === c.k);
    tools.append(tool('M12 3v18M8 8L4 12l4 4M16 8l4 4-4 4', 'اقسمها', () => split(me())), tool('M4 8h13l-3-3M20 16H7l3 3', 'بدّلها', () => pick(me().k)), tool('M19 12a7 7 0 1 1-2-5M19 4v4h-4', 'ولّد بديل', () => remakeShot(me())), tool('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', 'احذفها', () => { edit(() => { F.clips = F.clips.filter(x => x.k !== c.k); opened = null; }); toast('انحذفت. السهم فوق بيرجّعها.'); }));
    box.append(strip, w, note, tools); r.body.replaceChildren(box);
    const set = c => { const f = v => `${v / c.dur * 100}%`; keep.style.right = f(c.in); keep.style.left = `${100 - c.out / c.dur * 100}%`; a.setAttribute('aria-valuenow', c.in); b.setAttribute('aria-valuenow', c.out); const s = starts(c), hit = beatAt(s + len(c)); note.replaceChildren(`${secs(len(c))} من ${secs(c.dur)}`, ...(hit ? [el('b', '', 'عالدقّة')] : [])); w.hidden = !F.song; if (F.song) wave(w, F.song, F.song.in + s - c.in, F.song.in + s - c.in + c.dur, [F.song.in + s, F.song.in + s + len(c)], true); };
    r.trim = { url: c.url, set, at }; set(c); requestAnimationFrame(() => [...pics.children].forEach((x, i) => still(c.url, c.dur * (i + .5) / n, x, 90)));
    // Both ends change the length, so the end of the shot in the film is what looks for a beat.
    const end = (h, which) => {
      h.tabIndex = 0; h.setAttribute('role', 'slider'); h.setAttribute('aria-label', which === 'in' ? 'بداية اللقطة' : 'نهاية اللقطة'); h.setAttribute('aria-valuemin', 0); h.setAttribute('aria-valuemax', c.dur); let g = null;
      const to = (v, free) => { const x = me(), s = starts(x), px = c.dur / strip.clientWidth; v = which === 'in' ? Math.max(0, Math.min(v, x.out - 300)) : Math.min(c.dur, Math.max(v, x.in + 300)); if (!free && F.song) { const L = which === 'in' ? x.out - v : v - x.in, hit = beatAt(s + L, px * 9); if (hit) { const vv = which === 'in' ? x.out - (hit.t - s) : x.in + (hit.t - s); if (vv >= 0 && vv <= c.dur && Math.abs(vv - v) <= px * 9 + 1 && (which === 'in' ? x.out - vv : vv - x.in) >= 300) v = vv; } } x[which] = Math.round(v); set(x); P9.t = which === 'in' ? s : s + len(x); P9.i = live().indexOf(x); aimSoon(x, which === 'in' ? x.in : Math.max(x.in, x.out - 40)); r.what.firstChild.textContent = secs(len(x)); };
      h.onpointerdown = e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); if (P9.playing) halt(); h.setPointerCapture(e.pointerId); g = { x: e.clientX, v: me()[which], was: copy() }; box.classList.add('cutting'); };
      h.onpointermove = e => { if (g) to(g.v - (e.clientX - g.x) / strip.clientWidth * c.dur); };
      h.onpointerup = h.onpointercancel = () => { if (!g) return; const was = g.was; g = null; box.classList.remove('cutting'); if (was !== copy()) { undo.push(was); redo = []; draw(); later(); } };
      h.onkeydown = e => { const by = { ArrowRight: -100, ArrowLeft: 100 }[e.key]; if (!by) return; e.preventDefault(); undo.push(copy()); redo = []; to(me()[which] + by, true); draw(); later(); };
    };
    end(a, 'in'); end(b, 'out');
    // Touching the take itself moves the picture to that moment.
    let hold = false; const go = e => { const x = me(), q = strip.getBoundingClientRect(), v = Math.max(x.in, Math.min(x.out - 1, (q.right - e.clientX) / q.width * c.dur)); P9.t = starts(x) + v - x.in; P9.i = live().indexOf(x); aimSoon(x, v); tell(); };
    strip.onpointerdown = e => { if (e.button) return; hold = true; if (P9.playing) halt(); strip.setPointerCapture(e.pointerId); go(e); }; strip.onpointermove = e => hold && go(e); strip.onpointerup = strip.onpointercancel = () => { hold = false; };
  }
  let soon = null; function aimSoon(c, ms) { const v = V[P9.on], busy = v.seeking && v.at === c.url; soon = [c, ms]; if (!busy) { soon = null; aim(v, c, ms); face(); } }
  for (const v of V) v.addEventListener('seeked', () => { if (soon && v === V[P9.on]) { const [c, ms] = soon; soon = null; aim(v, c, ms); } });
  function needle(c) { const r = rows.get(c.k); if (r?.trim) r.trim.at.style.right = `${Math.min(100, (c.in + P9.t - starts(c)) / c.dur * 100)}%`; }
  function split(c) { const at = Math.round(c.in + P9.t - starts(c)); if (at - c.in < 300 || c.out - at < 300) return toast('حرّك الخط لنص اللقطة، وبعدها اقسم.'); edit(() => { const i = F.clips.indexOf(c), b = { ...c, k: key(), in: at }; delete b.next; c.out = at; F.clips.splice(i + 1, 0, b); opened = null; }); toast('صارت لقطتين'); }
  function beatAt(t, reach = 26) { if (!F.song) return null; const x = F.song.in + t; let best = null; for (const b of F.song.beats) { const d = Math.abs(b - x); if (d <= reach && (!best || d < best.d)) best = { d, t: b - F.song.in }; if (b > x + reach) break; } return best; }
  function wave(c, s, from, to, on, beats) {
    if (!s || !c.isConnected) return; const W = c.clientWidth, H = c.clientHeight; if (!W) return void requestAnimationFrame(() => c.clientWidth && wave(c, s, from, to, on, beats)); const k = Math.min(3, devicePixelRatio || 1), g = c.getContext('2d'); c.width = W * k; c.height = H * k; g.scale(k, k); const n = Math.floor(W / 5), px = ms => W - (ms - from) / (to - from) * W;
    if (beats) { g.fillStyle = 'rgba(35,39,46,.16)'; for (const b of s.beats) if (b >= from && b <= to) g.fillRect(px(b) - .5, 0, 1, H); }
    for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n; let m = 0; for (let j = Math.floor(a / 100); j <= Math.floor(b / 100); j++) m = Math.max(m, parseInt(s.wave[j] || '0', 36) || 0); const h = Math.max(2, m / 35 * (H - 4)), mid = (a + b) / 2; g.fillStyle = on && mid >= on[0] && mid <= on[1] ? '#23272e' : '#c3c7cc'; g.beginPath(); g.roundRect(px(b) + 1, (H - h) / 2, 3, h, 1.5); g.fill(); }
  }

  /* carrying a shot */
  let H = null, justMoved = false;
  list.addEventListener('pointerdown', e => { const head = e.target.closest('.shothead'); if (!head || e.button || H || F.clips.length < 2) return; const grip = !!e.target.closest('.grip'); H = { li: head.parentElement, id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; if (grip) lift(); else H.wait = setTimeout(lift, 240); });
  addEventListener('pointermove', e => { if (!H || e.pointerId !== H.id || H.end) return; if (!H.on) { if (Math.hypot(e.clientX - H.x, e.clientY - H.y) > 8) { clearTimeout(H.wait); H = null; } return; } H.y = e.clientY; carry(); });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (!H || e.pointerId !== H.id) return; clearTimeout(H.wait); if (H.on) drop(); else H = null; });
  list.addEventListener('touchmove', e => { if (H?.on && e.cancelable) e.preventDefault(); }, { passive: false }); list.addEventListener('contextmenu', e => e.preventDefault());
  function lift() {
    if (P9.playing) halt(); const li = H.li; if (opened) { const was = li.getBoundingClientRect().top; opened = null; list.classList.add('still'); draw(); D.scrollTop += li.getBoundingClientRect().top - was; }
    H.all = [...list.children]; H.i = H.j = H.all.indexOf(li); H.boxes = H.all.map(n => ({ top: n.offsetTop, h: n.offsetHeight })); H.gap = H.all.length > 1 ? H.boxes[1].top - H.boxes[0].top - H.boxes[0].h : 0; H.scroll = D.scrollTop; H.from = H.y; H.on = true; list.classList.remove('still'); list.classList.add('sorting'); li.classList.add('lifted'); navigator.vibrate?.(8); requestAnimationFrame(edge); carry();
  }
  function carry() {
    const { boxes, all, i, li } = H, me = boxes[i], dy = H.y - H.from + D.scrollTop - H.scroll, mid = me.top + dy + me.h / 2; H.dy = dy; li.style.translate = `0 ${dy}px`;
    let j = 0; boxes.forEach((b, n) => { if (n !== i && mid > b.top + b.h / 2 + (n > i ? -1 : 1) * me.h * .1) j++; }); if (j !== H.j) { H.j = j; navigator.vibrate?.(4); }
    all.forEach((n, m) => { if (m === i) return; const by = m > i && m <= j ? -1 : m < i && m >= j ? 1 : 0; n.style.translate = by ? `0 ${by * (me.h + H.gap)}px` : ''; rows.get(n.dataset.k).no.textContent = m + 1 + by; }); rows.get(li.dataset.k).no.textContent = j + 1;
  }
  function edge() { if (!H?.on || H.end) return; const top = $('ftop').getBoundingClientRect().bottom, low = $('composer').getBoundingClientRect().top, d = H.y < top + 50 ? H.y - top - 50 : H.y > low - 50 ? H.y - low + 50 : 0; if (d) { const was = D.scrollTop; D.scrollTop += Math.max(-13, Math.min(13, d * .22)); if (D.scrollTop !== was) carry(); } requestAnimationFrame(edge); }
  function drop() {
    const { li, boxes, i, j, dy } = H; H.end = true; justMoved = true; setTimeout(() => { justMoved = false; }, 60);
    const to = j > i ? boxes[j].top + boxes[j].h - boxes[i].h - boxes[i].top : boxes[j].top - boxes[i].top, done = () => { const all = H.all; H = null; list.classList.add('still'); list.classList.remove('sorting'); li.classList.remove('lifted', 'landing'); all.forEach(n => { n.style.translate = ''; }); if (i !== j) edit(() => F.clips.splice(j, 0, ...F.clips.splice(i, 1))); else draw(); requestAnimationFrame(() => requestAnimationFrame(() => list.classList.remove('still'))); if (i !== j) look(starts(F.clips[j])); };
    if (calm || Math.abs(to - dy) < 2) return done(); li.classList.add('landing'); li.style.translate = `0 ${to}px`; setTimeout(done, 260);
  }

  /* the bar below: add, write, song, play */
  const words = $('fwords'); function bar() { const b = $('fgo'), w = words.value.trim(); if (w) shine($('composer'), V[P9.on], true); else dim($('composer')); const face = w ? 'send' : P9.playing ? 'stop' : 'play'; if (b.dataset.face === face) { b.disabled = !w && !(F && total()); return; } b.dataset.face = face; b.disabled = !w && !(F && total()); b.setAttribute('aria-label', { send: 'جهّز اللقطة', stop: 'وقّف', play: 'شغّل' }[face]); b.replaceChildren(icon({ send: 'M12 19V5M6 11l6-6 6 6', stop: 'M8 8h8v8H8z', play: 'M8 5.500v13l11-6.500z' }[face])); }
  words.oninput = bar; words.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (words.value.trim()) $('fgo').click(); } };
  $('fgo').onclick = () => { const w = words.value.trim(); if (!w) return P9.playing ? halt() : play(); halt(); S.ratio = F.ratio; studio('video'); S.into = {}; $('prompt').value = w; $('prompt').dispatchEvent(new Event('input', { bubbles: true })); words.value = ''; bar(); };
  $('fadd').onclick = $('noshots').onclick = () => pick(null); $('fsong').onclick = $('songrow').onclick = songs;
  // The studio has sent something for this film: its place is kept, and it is filled when the shot arrives.
  function sent(id) { if (!F || !id) return; const k = S.into?.k, c = k && F.clips.find(x => x.k === k); edit(() => { if (c) { c.next = id; delete c.lost; } else F.clips.push({ k: key(), next: id, len: S.sec * 1000 }); }); }
  function remakeShot(c) { halt(); S.sec = Math.max(1, Math.ceil(len(c) / 1000)); studio('video', { model: c.model, shape: { '16:9': 1.78, '9:16': .5625, '1:1': 1 }[F.ratio] }); S.into = { k: c.k }; again({ id: c.id }); }
  function redoLost(c) { studio('video'); S.into = { k: c.k }; if (c.old) again({ id: c.old }); }
  function watch() { clearTimeout(watchIn); if (F && F.clips.some(c => c.next)) watchIn = setTimeout(arrive, 7000); }
  async function arrive() {
    const f = F; for (const c of f?.clips.filter(c => c.next) || []) {
      const id = c.next, r = await ask(`films?job=${id}`).catch(() => null), d = r?.ok ? await r.json() : null; if (F !== f || c.next !== id || !d) continue;
      if (d.state === 'failed') { edit(() => { delete c.next; if (!c.id) { c.lost = true; c.old = id; } }, true); toast('لقطة ما زبطت.'); }
      if (d.state === 'done') try { const m = await measure(d.url); if (F !== f || c.next !== id) continue; edit(() => { const L = c.id ? len(c) : m.dur; delete c.next; delete c.len; Object.assign(c, { id, src: 'job', url: d.url, dur: m.dur, in: 0, out: Math.min(L, m.dur) }); }, true); const n = rows.get(c.k); if (n) { n.li.classList.add('arrived'); setTimeout(() => n.li.classList.remove('arrived'), 1400); } toast('نزلت لقطة جديدة'); } catch { /* asked again in a moment */ }
    } watch();
  }

  /* choosing shots: touched in order, they take their numbers there */
  let A = null;
  function pick(k) { halt(); A = { k, got: [], cursor: null }; $('addname').textContent = k ? 'اختار البديل' : 'اختار لقطات'; $('adds').replaceChildren(); $('addfile').value = ''; $('addlabel').textContent = 'من جوالك'; $('addup').hidden = false; mark(); $('addshots').showModal(); more(); }
  async function more() { const mine = A; $('addmore').hidden = true; const r = await ask(`feed?type=video${mine.cursor ? `&cursor=${mine.cursor}` : ''}`).catch(() => null); if (mine !== A) return; if (!r?.ok) return toast('ما قدرت أجيب شغلك. جرّب كمان شوي.'); const d = await r.json(); mine.cursor = d.next; $('adds').append(...d.items.filter(i => i.state === 'done' && i.url).map(i => { const b = card(i, () => tap(i)); b.it = i; return b; })); $('addmore').hidden = !d.next; mark(); }
  function tap(i) { if (A.k) return put([i]); const n = A.got.findIndex(x => x.id === i.id); if (n < 0) A.got.push(i); else A.got.splice(n, 1); mark(); }
  function mark() { for (const b of $('adds').children) { const n = A.got.findIndex(x => x.id === b.it.id); let s = b.querySelector('.got'); if (n < 0) { s?.remove(); b.removeAttribute('aria-pressed'); continue; } if (!s) b.querySelector('.pic').append(s = el('span', 'got')); s.textContent = n + 1; b.setAttribute('aria-pressed', 'true'); } $('addfoot').hidden = !!A.k; $('addgo').disabled = !A.got.length; $('addgo').textContent = A.got.length ? `حط ${many(A.got.length)}` : 'اختار بالترتيب'; }
  async function put(got) {
    const mine = A; if (mine.busy) return; mine.busy = true; $('addgo').disabled = true; $('addgo').textContent = 'عم بحطهم…'; const ready = await Promise.all(got.map(i => measure(i.url).then(m => ({ ...m, i })).catch(() => null))); mine.busy = false; const good = ready.filter(x => x && x.dur >= 100); if (mine !== A) return;
    if (good.length < got.length) toast(good.length ? 'في لقطة ما فتحت، والباقي انحط.' : 'اللقطة ما فتحت. جرّب كمان مرة.'); if (!good.length) return mark(); const make = x => ({ id: x.i.id, src: x.i.up ? 'video_input' : 'job', url: x.i.url, dur: x.dur, in: 0, out: x.dur, model: x.i.model || '' }), first = !F.clips.length;
    edit(() => { if (mine.k) { const c = F.clips.find(x => x.k === mine.k), L = len(c); delete c.next; Object.assign(c, make(good[0])); c.out = Math.min(L, c.dur); return; } if (first) F.ratio = good[0].shape > 1.15 ? '16:9' : good[0].shape < .87 ? '9:16' : '1:1'; F.clips.push(...good.map(x => ({ k: key(), ...make(x) }))); });
    $('addshots').close(); if (first) look(0); else if (!mine.k) setTimeout(() => reveal(list.lastElementChild), 80);
  }
  $('addmore').onclick = more; $('addgo').onclick = () => put(A.got);
  $('addfile').onchange = async e => { const f = e.target.files[0], mine = A; if (!f) return; const say = t => { if (mine === A) $('addlabel').textContent = t; }; try { const u = await send(f, f.type || 'video/mp4', 'video', say); if (mine !== A) return; const i = { id: u.id, url: u.url, up: true }; if (mine.k) return put([i]); mine.got.push(i); say('ارتفع'); mark(); } catch { say('ما ارتفع'); } };

  /* the song: its beats are read here, it is wrapped as Higgsfield wants it, and it stays with the film */
  let Q = null; const ear = $('songtry');
  async function songs() {
    halt(); Q = {}; const mine = Q; $('songsheet').showModal(); songNow(); $('songlist').replaceChildren(el('p', 'empty', 'عم بجيب أغانيك…')); const [a, b] = await Promise.all([ask('films?songs').then(r => r.json()).catch(() => null), ask('feed?type=audio').then(r => r.json()).catch(() => null)]); if (mine !== Q) return;
    const own = shelfSongs(), all = [...own, ...[...(a?.list || []), ...(b?.items || []).filter(i => i.state === 'done' && i.url).map(i => ({ ...i, name: '' }))].filter(s => /\.(mp3|m4a|aac|mp4|wav)$/i.test(new URL(s.url).pathname)).sort((x, y) => (y.at || 0) - (x.at || 0))];
    $('songlist').replaceChildren(...(all.length ? all.map(s => { const r = el('div', 'songitem'), p = el('button', 'round'), t = el('button', 'songpick', s.name.replace(/\.\w+$/, '').replace(/_/g, ' ') || 'صوت'); p.type = t.type = 'button'; p.append(icon('M8 5.500v13l11-6.500z')); p.setAttribute('aria-label', 'اسمعها'); p.onclick = () => { if (ear.src === new URL(s.url, location.href).href && !ear.paused) return ear.pause(); ear.src = s.url; ear.play().catch(() => {}); }; t.dir = 'auto'; t.append(el('small', '', s.from || `${day(s.at)} ${clock(s.at)}`)); t.onclick = () => use(() => fetch(s.url).then(x => (x.ok ? x.blob() : Promise.reject(new Error(x.status)))), s.name); r.append(t, p); return r; }) : [el('p', 'empty', 'ما في أغاني لسه. ارفع وحدة من جوالك.')]));
  }
  function songNow() { const s = F.song; $('songnow').hidden = !s; if (!s) return; const r = $('songstart'); r.max = Math.max(0, s.dur - 1000); r.value = s.in; const say = () => { $('songfrom').textContent = time(s.in); r.style.setProperty('--at', `${s.in / r.max * 100}%`); wave($('songbig'), s, 0, s.dur, [s.in, s.in + total()]); }; $('songtitle').textContent = s.name || 'الأغنية'; let was = null; r.oninput = () => { was ??= copy(); s.in = Number(r.value); const near = s.beats.find(b => Math.abs(b - s.in) < 120); if (near) s.in = near; say(); }; r.onchange = () => { if (was) { undo.push(was); redo = []; was = null; draw(); later(); } }; say(); $('songoff').onclick = () => { edit(() => { F.song = null; }); songNow(); }; }
  async function use(get, name, film) { // a song sent with its own timeline goes on when this sheet is closed
    const mine = Q; if (mine.busy) return; mine.busy = true; ear.pause(); const say = t => { $('songsay').hidden = !t; $('songsay').textContent = t; };
    try {
      say('عم بجيب الأغنية…'); const blob = await get(); say('عم بسمع الدقّات…'); const { wrap } = await import('./song.js'), box = await wrap(blob), heard = await listen(blob); const u = await send(box.blob, 'video/mp4', 'video', t => say(t.replace('عم برفع', 'عم بجهّزها'))); if (!F || (film ? F.id !== film : mine !== Q)) return;
      edit(() => { F.song = { id: u.id, url: u.url, name: (name || '').replace(/\.\w+$/, '').replace(/_/g, ' ').slice(0, 80), dur: Math.floor(box.seconds * 1000), in: 0, ...heard }; }); say(''); if ($('songsheet').open) songNow(); $('songsheet').scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' }); toast('الأغنية تحت اللقطات');
    } catch (e) { const what = e.message === 'wav' ? 'هالجوال ما بيقدر يجهّز WAV. حط نسخة MP3.' : e.message === 'kind' ? 'هالملف مش MP3 ولا M4A ولا WAV. جرّب نسخة MP3.' : 'الأغنية ما ركبت. جرّب كمان مرة.'; if (mine === Q) say(what); else if (film) toast(what); } finally { mine.busy = false; }
  }
  $('songfile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) use(async () => f, f.name); };
  const quiet = () => { ear.pause(); ear.removeAttribute('src'); Q = null; $('songsay').hidden = true; }; $('songsheet').addEventListener('close', quiet);

  /* sending it out */
  $('export').onclick = async () => {
    if (exporting) return; halt(); const f = F, o = f.out?.[0]; if (live().length < f.clips.length) toast('اللقطات اللي لسه عم تنعمل مش رح تدخل.'); const label = t => { $('exportlabel').textContent = t; };
    if (o && o.rev === f.rev && !dirty) return watchOut(o);
    exporting = true; D.classList.add('saving'); $('export').disabled = true; label('عم بحفظ…'); shine($('screen'), V[P9.on], true);
    try {
      for (let n = 0; dirty || saving; n++) { if (n > 5) throw new Error('save'); await save(); } label('عم بركّب…'); const r = await post({ op: 'export', id: f.id, rev: f.rev }), d = await r.json(); if (!r.ok) { toast(d.said ? 'هيغزفيلد رفض التركيب.' : 'ما زبط التصدير. جرّب كمان مرة.'); return; }
      f.out = [{ job: d.job, at: Date.now(), rev: f.rev }, ...(f.out || [])]; for (let n = 0; n < 150; n++) { await new Promise(y => setTimeout(y, 2500)); const s = await ask(`films?job=${d.job}`).then(x => x.json()).catch(() => null); if (s?.state === 'failed') { f.out.shift(); return void toast('التركيب ما زبط. جرّب كمان مرة.'); } if (s?.state === 'done') { if (F === f && D.open) shown(s, f); return; } } toast('التركيب طوّل. افتحه بعد شوي من «آخر نسخة».');
    } catch { toast('ما زبط التصدير. جرّب كمان مرة.'); } finally { exporting = false; D.classList.remove('saving'); label('صدّر'); dim($('screen')); if (F) draw(); }
  };
  const shown = (s, f) => open({ id: s.id, type: 'video', url: s.url, at: f.out[0].at, state: 'done', model: f.name, prompt: `${many(f.clips.filter(c => c.id).length)} · ${time(f.clips.filter(c => c.id).reduce((t, c) => t + len(c), 0))}`, film: true }, null);
  async function watchOut(o) { const s = await ask(`films?job=${o.job}`).then(x => x.json()).catch(() => null); if (s?.state === 'done') shown(s, F); else toast(s?.state === 'working' ? 'لسه عم تتركّب.' : 'ما لقيتها. صدّر من جديد.'); }
  $('lastout').onclick = () => watchOut(F.out[0]);
  $('fratio').onclick = () => { const all = ['16:9', '9:16', '1:1']; edit(() => { F.ratio = all[(all.indexOf(F.ratio) + 1) % 3]; }); };
  $('filmname').onchange = e => { const v = e.target.value.trim(); if (v && v !== F.name) edit(() => { F.name = v; }); else e.target.value = F.name; }; $('filmname').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('fdelete').onclick = async () => { if (!confirm(`بتحذف «${F.name}»؟ اللقطات نفسها بتضل بشغلك.`)) return; dirty = false; clearTimeout(saveIn); const r = await post({ op: 'delete', id: F.id }).catch(() => null); if (!r?.ok) return toast('ما انحذف. جرّب كمان مرة.'); D.close(); films = (await r.json()).list; shelf(); };

  /* the shelf in the room */
  function shelf() {
    $('films').replaceChildren(...films.map(f => { const b = el('button'), p = el('span', 'pic'), c = f.clips.find(x => x.id), cv = document.createElement('canvas'), t = f.clips.filter(x => x.id); b.type = 'button'; p.append(cv); const n = el('span', 'filmname'); n.append(el('b', '', f.name), el('small', '', `${many(f.clips.length)}، ${time(t.reduce((a, x) => a + x.out - x.in, 0))}`)); b.append(p, n); b.onclick = () => show(f); if (c) setTimeout(() => still(c.url, c.in, cv, 220)); return b; }), Object.assign(el('button', 'newfilm'), { type: 'button', onclick: () => fresh() }));
    const n = $('films').lastChild, p = el('span', 'pic'); p.append(icon('M12 5v14M5 12h14')); n.append(p, el('span', 'filmname')); n.lastChild.append(el('b', '', 'تايم لاين جديد'));
  }
  async function fresh(clips = [], ratio = '16:9', called = '') { let n = films.length + 1; while (films.some(f => f.name === `فيلم ${n}`)) n++; const r = await post({ op: 'new', film: { name: called || `فيلم ${n}`, ratio, clips } }).catch(() => null); if (!r?.ok) return void toast('ما فتح تايم لاين جديد. جرّب كمان مرة.'); const d = await r.json(); films = d.list; shelf(); show(films.find(f => f.id === d.id)); return d.id; }
  function show(f) { if (!f) return; if (F && F !== f && dirty) save(); if (F?.id !== f.id) { undo = []; redo = []; } F = f; opened = null; P9.t = 0; P9.i = -1; halt(); for (const r of rows.values()) r.li.remove(); rows.clear(); if (!D.open) { D.from = null; D.showModal(); document.body.style.overflow = 'hidden'; } D.scrollTop = 0; draw(); look(0); if (F.clips.some(c => c.next)) arrive(); }
  D.addEventListener('close', () => { halt(); clearTimeout(watchIn); if (dirty) save(); shelf(); onchange(); });
  // A timeline made from a song: its film shots stand in order, and the song is laid under them.
  let onchange = () => {}, shelfSongs = () => [];
  async function make({ name, items, song }) {
    if (!films.length && !await load()) return void toast('التايم لاين ما ردّ. جرّب كمان مرة.'); const got = (await Promise.all(items.filter(i => i.type === 'video').map(i => measure(i.url).then(m => ({ i, m })).catch(() => null)))).filter(Boolean), shape = got[0]?.m.shape || 1.78;
    const id = await fresh(got.map(({ i, m }) => ({ k: key(), id: i.id, src: 'job', url: i.url, dur: m.dur, in: 0, out: m.dur, model: i.model || '' })), shape > 1.15 ? '16:9' : shape < .87 ? '9:16' : '1:1', name.slice(0, 60)); if (id) { if (got.length < items.filter(i => i.type === 'video').length) toast('في لقطة ما فتحت، والباقي انحط.'); songs(); use(song.get, song.name, id); } return id;
  }
  const info = id => { const f = films.find(x => x.id === id); return f ? `${many(f.clips.length)}، ${time(f.clips.filter(c => c.id).reduce((t, c) => t + len(c), 0))}` : ''; };
  async function add(it) { let m; try { m = await measure(it.url); } catch { return toast('اللقطة ما فتحت. جرّب كمان مرة.'); } const c = { k: key(), id: it.id, src: it.up ? 'video_input' : 'job', url: it.url, dur: m.dur, in: 0, out: m.dur, model: it.model || '' }, own = it.line && films.find(f => f.id === it.line); if (!films.length) return fresh([c], m.shape > 1.15 ? '16:9' : m.shape < .87 ? '9:16' : '1:1'); show(own || (D.open && F ? F : films[0])); edit(() => F.clips.push(c)); toast(`انحطت بـ ${F.name}`); }
  return { load, sent, add, make, info, changed: fn => { onchange = fn; }, library: fn => { shelfSongs = fn; }, start: async want => { if (!films.length) await load(); const f = want === 'new' ? null : films.find(x => x.id === want) || films[0]; if (f) show(f); else fresh(); } };
}

// Hears the song once: its shape, ten marks a second, and the moments that hit.
export async function listen(blob) {
  const ctx = new OfflineAudioContext(1, 1, 22050), a = await ctx.decodeAudioData(await blob.arrayBuffer()), L = a.getChannelData(0), R = a.numberOfChannels > 1 ? a.getChannelData(1) : L, hop = 256, n = Math.floor(L.length / hop), low = new Float32Array(n), all = new Float32Array(n), peak = new Float32Array(Math.ceil(a.duration * 10)); let y = 0, top = 0;
  for (let i = 0; i < n; i++) { let e = 0, b = 0; for (let j = i * hop, z = j + hop; j < z; j++) { const v = (L[j] + R[j]) / 2; y += .045 * (v - y); e += v * v; b += y * y; const p = Math.floor(j / 2205), m = Math.abs(v); if (m > peak[p]) { peak[p] = m; if (m > top) top = m; } } low[i] = Math.log10(1e-6 + b / hop); all[i] = Math.log10(1e-6 + e / hop); if (i % 4000 === 0) await new Promise(r => setTimeout(r)); }
  const rise = new Float32Array(n), w = 2; for (let i = w; i < n; i++) rise[i] = Math.max(0, low[i] - low[i - w]) + .6 * Math.max(0, all[i] - all[i - w]);
  const beats = [], span = Math.round(.75 * 22050 / hop); let last = -1e9;
  for (let i = w; i < n - 3; i++) { if (rise[i] < rise[i - 1] || rise[i] < rise[i + 1] || rise[i] < rise[i + 2]) continue; let s = 0, m = 0, c = 0; for (let j = Math.max(0, i - span); j < Math.min(n, i + span); j++) { s += rise[j]; if (rise[j] > m) m = rise[j]; c++; } if (rise[i] < .45 * m || rise[i] < 2.2 * s / c || rise[i] < .12) continue; const t = Math.round((i - w / 2) * hop / 22.05); if (t - last < 170) continue; last = t; beats.push(t); }
  return { wave: Array.from(peak, v => Math.round(Math.sqrt(v / (top || 1)) * 35).toString(36)).join(''), beats: beats.slice(0, 4000) };
}
