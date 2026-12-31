// The latest work, whole. Every picture stands in its own shape, nothing is cut, and nothing is left empty beside it:
// a tall one fills the height, and on a phone two wide ones stand over each other in the place of one tall one.
import { call, measure, ratio, shape } from './names.js';
const wide = matchMedia('(min-width:800px)'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
export function wall(box, { make, face, when }) {
  const row = el('div', 'wallrow'), dots = el('div', 'dots'); dots.setAttribute('aria-hidden', 'true'); box.classList.add('wall'); box.replaceChildren(row, dots); row.append(el('div', 'work wait soon')); let list = [], turn = 0;
  const eye = new IntersectionObserver(l => { for (const e of l) { const n = e.target; for (const v of n.querySelectorAll('video')) if (e.isIntersecting && !calm) v.play().catch(() => {}); else v.pause(); if (e.isIntersecting) [...dots.children].forEach((d, i) => d.classList.toggle('on', i === n.at)); } }, { root: row, threshold: .6 });
  const work = (it, first) => { const a = make(it), p = el('span', 'face'), m = face(it, first), b = el('b'); a.classList.add('work'); p.append(m); shape(a, it, m); a.append(p, call(b, it), el('small', '', when(it, first))); return a; };
  function draw() {
    const out = []; let alone = null;
    for (const it of list) {
      if (wide.matches || ratio(it) < 1.15) { out.push([it]); continue; }
      if (alone) { alone.push(it); alone = null; } else out.push(alone = [it]);
    }
    const most = out.slice(0, wide.matches ? 8 : 6); eye.disconnect();
    row.replaceChildren(...most.map((g, i) => { const l = g.map((it, k) => work(it, !i && !k)), n = l.length > 1 ? el('div', 'duo') : l[0]; if (l.length > 1) n.append(...l); n.at = i; eye.observe(n); return n; })); row.scrollLeft = 0;
    dots.replaceChildren(...(most.length > 1 && !wide.matches ? most.map((_, i) => el('i', i ? '' : 'on')) : [])); return new Set(most.flat().map(i => i.id));
  }
  wide.addEventListener('change', () => list.length && draw());
  return async items => { const mine = ++turn, now = items.slice(0, 10); await Promise.all(now.map(measure)); if (mine !== turn) return null; list = now; return draw(); };
}
