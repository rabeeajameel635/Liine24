// Plays an edition: real clips and pictures where they exist, a quiet night where they do not, and all the words on top.
// Every moment is a pure function of time, so the same code can later be photographed frame by frame into the final file.
import { LENGTH, SLOTS } from './plan.js';
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => { x = cl(x); return x * x * (3 - 2 * x); }, seg = (t, a, b) => ease((t - a) / (b - a)), mix = (a, b, x) => a + (b - a) * x;
const NAVY = '#07142b', GOLD = '217,168,78', INK = '#0b1a33', RED = '#a3203a';
export const slotAt = t => SLOTS.find(s => t < s.to) || SLOTS.at(-1);

function night(c, W, H, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050d1e'); g.addColorStop(.55, '#102647'); g.addColorStop(1, '#040a17'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 3; i++) { const x = W * (.2 + i * .35) + Math.sin(t * .25 + i * 2) * 60, y = H * (.62 + i * .03), f = c.createRadialGradient(x, y, 0, x, y, 420); f.addColorStop(0, 'rgba(150,180,215,.15)'); f.addColorStop(1, 'rgba(150,180,215,0)'); c.fillStyle = f; c.fillRect(0, 0, W, H); }
}
const DRAW = {
  intro: night, n1: night, n2: night, n3: night, n4: night,
  how(c, W, H, t, how) { c.fillStyle = '#fbfaf7'; c.fillRect(0, 0, W, H); const b = how?.beats || [], i = Math.max(0, b.findLastIndex(x => t >= x.t)), u = t - (b[i]?.t || 0), inn = seg(u, 0, .9), left = (b[i + 1]?.t ?? 30) - t, out = i === b.length - 1 ? 1 : seg(left, 0, .4); c.globalAlpha = Math.min(inn, out); c.lineCap = 'round'; c.save(); c.translate(0, 34); ASK[i >= 1 && i <= 4 && how?.idea === 'four-questions' ? i : 0](c, W, H, u, i); c.restore(); c.globalAlpha = 1; },
};
const line = (c, x1, y1, x2, y2, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const ASK = [
  (c, W, H, u, i) => { const p = seg(u, .1, 2.4); line(c, W * .14, H * .6, W * .14 + W * .72 * p, H * .6, RED, 3); dot(c, W * .14 + W * .72 * p, H * .6, 11 + Math.sin(u * 2) * 1.5, `rgb(${GOLD})`); for (let k = 0; k < i && i < 5; k++) dot(c, W * .14 + k * 26, H * .64, 5, INK); },
  (c, W, H, u) => { const p = seg(u, .4, 2); for (let k = 0; k < 15; k++) { const x = W * .2 + (k % 5) * W * .15, y = H * .5 + Math.floor(k / 5) * 74, me = k === 7; dot(c, x, y, me ? 19 + p * 13 : mix(19, 9, p), me ? INK : `rgba(11,26,51,${mix(.55, .13, p)})`); if (me) { c.strokeStyle = RED; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 50, -1.6, -1.6 + 6.283 * seg(u, 1.3, 2.7)); c.stroke(); } } },
  (c, W, H, u) => { const p = seg(u, .9, 3), y = H * .57, r = 62, x = mix(W * .25, W * .75, p); c.setLineDash([3, 13]); line(c, W * .25, y, W * .75, y, 'rgba(11,26,51,.35)', 3); c.setLineDash([]); c.strokeStyle = 'rgba(11,26,51,.3)'; c.lineWidth = 3; c.beginPath(); c.roundRect(W * .25 - r, y - r, r * 2, r * 2, 8); c.stroke(); c.save(); c.translate(x, y); c.rotate(p * Math.PI / 2); c.fillStyle = p > .97 ? RED : INK; c.beginPath(); c.roundRect(-r, -r, r * 2, r * 2, mix(8, r, p)); c.fill(); c.restore(); },
  (c, W, H, u) => { const a = mix(-2.7, -.75, seg(u, .3, 3.4)), x = W / 2, y = H * .59, lx = x + Math.cos(a) * 215, ly = y + Math.sin(a) * 190; const g = c.createRadialGradient(lx, ly, 0, lx, ly, 130); g.addColorStop(0, `rgba(${GOLD},.75)`); g.addColorStop(1, `rgba(${GOLD},0)`); c.fillStyle = g; c.fillRect(0, H * .3, W, H * .5); dot(c, lx, ly, 17, `rgb(${GOLD})`); c.fillStyle = 'rgba(11,26,51,.14)'; c.beginPath(); c.ellipse(x - Math.cos(a) * 105, y + 88, 140, 17, 0, 0, 7); c.fill(); const s = c.createRadialGradient(x + Math.cos(a) * 46, y + Math.sin(a) * 46, 5, x, y, 98); s.addColorStop(0, '#fff'); s.addColorStop(1, INK); dot(c, x, y, 80, s); },
  (c, W, H, u) => { const p = seg(u, .5, 3.3), w = mix(400, 150, p), h = w * 1.05, x = mix(W * .5, W * .62, p), y = mix(H * .57, H * .55, p); for (let k = 0; k < 6; k++) line(c, W * .16 + k * W * .136, H * .48, W * .16 + k * W * .136, H * .66, 'rgba(11,26,51,.12)', 3); dot(c, W * .62, H * .55, 30, INK); c.strokeStyle = RED; c.lineWidth = 4; const q = 34; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = x + sx * w / 2, cy = y + sy * h / 2; c.beginPath(); c.moveTo(cx - sx * q, cy); c.lineTo(cx, cy); c.lineTo(cx, cy - sy * q); c.stroke(); } },
];

export class Film {
  constructor(box, onTime) {
    this.box = box; this.onTime = onTime; this.t = 0; this.playing = false; this.src = ''; this.cv = el('canvas'); this.cv.width = 540; this.cv.height = 960; this.media = el('div', 'fm'); this.words = el('div', 'fw'); this.words.dir = 'ltr';
    box.append(this.cv, this.media, this.words); this.tick = this.tick.bind(this);
    addEventListener('message', e => { if (this.frame && e.source === this.frame.contentWindow && e.data === 'how-ready') { this.heard = true; this.draw(); } });
  }
  set(e, show) { this.e = e; this.show = show; this.src = this.text = null; this.draw(); }
  play() { if (this.playing || !this.e) return; if (this.t >= LENGTH - .05) this.t = 0; this.playing = true; this.last = performance.now(); requestAnimationFrame(this.tick); this.draw(); }
  pause() { this.playing = false; this.media.querySelector('video')?.pause(); this.onTime?.(this); }
  seek(t) { this.t = cl(t, 0, LENGTH); this.jump = true; this.draw(); }
  tick(now) { if (!this.playing) return; this.t += Math.min(.1, (now - this.last) / 1000); this.last = now; if (this.t >= LENGTH) { this.t = LENGTH - .01; this.draw(); return this.pause(); } this.draw(); requestAnimationFrame(this.tick); }
  draw() {
    if (!this.e) return;
    const s = slotAt(this.t), u = this.t - s.from, p = s.id === 'intro' ? this.show?.intro : s.id === 'how' ? null : this.e.parts[s.id], key = s.id === 'how' ? (this.e.how?.html ? `how:${this.e.id}:${this.e.rev}` : '') : p?.clip?.url || p?.image?.url || '';
    if (key !== this.src) this.load(key, s, p);
    if (!key || this.bad || (this.frame && !this.heard)) DRAW[s.id](this.cv.getContext('2d'), 540, 960, u, this.e.how);
    const v = this.video, n = this.frame;
    if (v) { if (this.playing && v.paused) v.play().catch(() => {}); if (!this.playing && !v.paused) v.pause(); if ((this.jump || Math.abs(v.currentTime - u) > .35) && v.readyState && !v.seeking) v.currentTime = Math.min(u, (v.duration || 99) - .05); }
    else if (n) { if (this.heard) n.contentWindow.postMessage({ seek: u }, '*'); }
    else if (this.media.firstChild) this.media.firstChild.style.transform = `scale(${1.02 + u * .008})`;
    this.jump = false; this.write(s, u, p); this.onTime?.(this);
  }
  load(key, s, p) {
    this.src = key; this.video = this.frame = null; this.bad = this.heard = false; this.media.replaceChildren(); if (!key) return;
    if (s.id === 'how') { const f = this.frame = el('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.title = 'HOW'; f.tabIndex = -1; f.src = `/lines/api/how?id=${this.e.id}&v=${this.e.rev}`; this.media.append(f); f.style.transform = `scale(${this.box.clientWidth / 1080})`; return; }
    const m = p.clip?.url ? el('video') : new Image(); m.onerror = () => { if (this.src === key) { this.bad = true; this.video = null; this.media.replaceChildren(); this.draw(); } };
    if (p.clip?.url) { m.playsInline = true; m.muted = this.muted !== false; m.preload = 'auto'; m.setAttribute('playsinline', ''); this.video = m; } else m.alt = '';
    m.src = p.clip?.url || p.image.url; this.media.append(m);
  }
  write(s, u, p) {
    const w = this.words, id = `${s.id}`;
    if (this.text !== id) {
      this.text = id; w.replaceChildren(); w.className = `fw ${s.id === 'intro' || s.id === 'how' ? s.id : 'news'}`;
      const add = (cls, t, words) => { if (!t) return; const n = el('p', cls); for (const x of words ? t.split(/\s+/) : [t]) { const b = el('span', '', x); n.append(b, ' '); } w.append(n); };
      if (s.id === 'intro') { add('mark', 'Light Lines', true); add('when', `${this.e.slot === 'am' ? 'Morning' : 'Evening'} · ${new Date(`${this.e.id.slice(0, 4)}-${this.e.id.slice(4, 6)}-${this.e.id.slice(6, 8)}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`); }
      else if (s.id === 'how') { if (!this.e.how?.html) add('ask', ''); }
      else { add('head', p.head, true); add('fact', p.fact); add('try', p.tryit); add('src', [p.source, p.date].filter(Boolean).join(', ')); add('sig', 'Light Lines'); }
    }
    const show = (q, at, gone, gap = .13) => { const n = w.querySelector(q); if (n) [...n.children].forEach((b, i) => { const a = seg(u, at + i * gap, at + i * gap + .55), z = 1 - seg(u, gone - .45, gone); b.style.opacity = Math.min(a, z); b.style.transform = `translateY(${(1 - a) * .5}em)`; }); };
    if (s.id === 'intro') { show('.mark', 1.5, 6, .3); show('.when', 2.5, 6); }
    else if (s.id === 'how') {
      if (this.e.how?.html) return; const b = this.e.how?.beats || [], i = Math.max(0, b.findLastIndex(x => u >= x.t)); if (!b[i]) return;
      if (w.dataset.i !== `${i}` || !w.firstChild) { w.dataset.i = i; w.replaceChildren(); const n = el('p', 'ask'); for (const x of b[i].show.split(' ')) n.append(el('span', '', x), ' '); w.append(n, el('p', 'say', b[i].say)); }
      const v = u - b[i].t, left = (b[i + 1]?.t ?? 99) - u, z = seg(left, 0, .35); [...w.firstChild.children].forEach((n, k) => { const a = seg(v, .1 + k * .1, .65 + k * .1); n.style.opacity = Math.min(a, z); n.style.transform = `translateY(${(1 - a) * .5}em)`; }); w.lastChild.style.opacity = Math.min(seg(v, .9, 1.6), z);
    } else { const end = s.id === 'n4' ? 7.3 : 6.3; show('.head', 1, end); show('.fact', 2.4, end); show('.try', 3.5, end); show('.src', 3.8, end); show('.sig', 1, end); }
  }
}
