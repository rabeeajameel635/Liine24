// The latest work, one at a time and as large as the screen lets it be.
import { call, measure, shape } from './names.js';
const wide = matchMedia('(min-width:800px)'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
export function wall(box, { make, face, when }) {
  const row = el('div', 'wallrow'), dots = el('div', 'dots'); dots.setAttribute('aria-hidden', 'true'); box.classList.add('wall'); box.replaceChildren(row, dots); row.append(el('div', 'work wait soon')); let list = [], turn = 0;
  const eye = new IntersectionObserver(l => { for (const e of l) { const n = e.target; for (const v of n.querySelectorAll('video')) if (e.isIntersecting && !calm) v.play().catch(() => {}); else v.pause(); if (e.isIntersecting) [...dots.children].forEach((d, i) => d.classList.toggle('on', i === n.at)); } }, { root: row, threshold: .6 });
  const work = (it, first) => { const a = make(it), p = el('span', 'face'), m = face(it, first), b = el('b'); a.classList.add('work'); p.append(m); shape(a, it, m); a.append(p, call(b, it), el('small', '', when(it, first))); return a; };
  function draw() {
    const most = list.slice(0, wide.matches ? 8 : 6); eye.disconnect();
    row.replaceChildren(...most.map((it, i) => { const n = work(it, !i); n.at = i; eye.observe(n); return n; })); row.scrollLeft = 0;
    dots.replaceChildren(...(most.length > 1 && !wide.matches ? most.map((_, i) => el('i', i ? '' : 'on')) : [])); return new Set(most.map(i => i.id));
  }
  wide.addEventListener('change', () => list.length && draw());
  return async items => { const mine = ++turn, now = items.slice(0, 10); await Promise.all(now.map(measure)); if (mine !== turn) return null; list = now; return draw(); };
}
