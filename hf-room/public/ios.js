// How the floating layer behaves: sheets leave on a spring and can be pulled down, pictures grow out of the place they were touched.
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement, SMOOTH = getComputedStyle(root).getPropertyValue('--smooth').trim() || 'ease-out';
const canZoom = !calm && !!document.startViewTransition;

// The frame a picture opens into. It carries a copy of what was already on the screen, so nothing blinks while the real file loads.
export function frame(from, media, ratio) {
  const src = from?.querySelector('img,video,canvas'), w = src?.naturalWidth || src?.videoWidth || src?.width || 0, h = src?.naturalHeight || src?.videoHeight || src?.height || 0;
  const box = document.createElement('div'), n = ratio || (w && h ? w / h : 0); box.className = 'frame'; if (n) box.style.setProperty('--n', n);
  if (w && h) { const c = document.createElement('canvas'), k = Math.min(1, 900 / w); c.width = w * k; c.height = h * k; try { c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); box.append(c); } catch { /* not decoded yet */ } }
  if (media) { box.append(media); const fit = () => { const a = media.naturalWidth || media.videoWidth, b = media.naturalHeight || media.videoHeight; if (a && b) box.style.setProperty('--n', a / b); }; media.addEventListener('load', fit); media.addEventListener('loadedmetadata', fit); }
  return box;
}
const place = from => { const m = from?.querySelector('img,video,canvas'); return m ? m.closest('.pic,.cover,.slide,.shot') || m.parentElement : null; };
const seen = n => { if (!n?.isConnected) return false; const r = n.getBoundingClientRect(); return r.width > 0 && r.bottom > 40 && r.top < innerHeight - 40 && r.right > 0 && r.left < innerWidth; };
function morph(a, change) {
  root.classList.add('zooming'); if (a) a.style.viewTransitionName = 'zoom'; let b;
  const t = document.startViewTransition(() => { if (a) a.style.viewTransitionName = ''; b = change(); if (b) b.style.viewTransitionName = 'zoom'; });
  t.finished.catch(() => {}).finally(() => { if (b) b.style.viewTransitionName = ''; root.classList.remove('zooming'); });
}
// show() fills the dialog and opens it, then hands back the frame the picture lands in.
export function zoom(from, dialog, show) {
  const at = place(from); dialog.from = at; if (!canZoom || !seen(at)) { dialog.shown = show(); return; }
  morph(at, () => (dialog.shown = show()));
}

// Two fingers on an open picture: it grows between them, follows them, and springs back to its place when they let go.
let pinch = null; const between = t => ({ d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
addEventListener('touchstart', e => {
  const box = e.touches.length === 2 && !pinch && e.target.closest?.('.frame'); if (!box) return;
  const at = between(e.touches), r = box.getBoundingClientRect(); box.getAnimations().forEach(a => a.cancel()); pinch = { box, ...at }; box.style.transformOrigin = `${at.x - r.left}px ${at.y - r.top}px`; box.classList.add('held');
}, { passive: true });
addEventListener('touchmove', e => {
  if (!pinch || e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); const at = between(e.touches);
  pinch.box.style.scale = Math.max(1, Math.min(5, at.d / pinch.d)); pinch.box.style.translate = `${at.x - pinch.x}px ${at.y - pinch.y}px`;
}, { passive: false });
const letGo = e => {
  if (!pinch || e.touches.length > 1) return; const { box } = pinch, was = { scale: box.style.scale || 1, translate: box.style.translate || '0 0' }; pinch = null; box.style.scale = box.style.translate = '';
  const rest = () => { if (pinch?.box !== box) box.classList.remove('held'); }; if (calm) rest(); else box.animate([was, { scale: 1, translate: '0 0' }], { duration: 520, easing: SMOOTH }).finished.then(rest, rest);
};
addEventListener('touchend', letGo); addEventListener('touchcancel', letGo);

for (const d of document.querySelectorAll('dialog')) {
  const shut = d.close.bind(d), open = d.showModal.bind(d), sheet = d.classList.contains('sheet'); let going = null, y = 0;
  const reset = () => { going = null; y = 0; d.style.translate = d.style.scale = ''; d.style.removeProperty('--dim'); d.classList.remove('leaving'); };
  d.showModal = () => { if (going) { going.cancel(); shut(); } reset(); open(); };
  d.close = () => {
    if (!d.open || going) return;
    if (!sheet && canZoom) { const to = seen(d.from) ? d.from : null; return morph(to && d.shown, () => { shut(); reset(); return to; }); }
    if (!sheet || calm) { shut(); return reset(); }
    d.classList.add('leaving'); const wide = innerWidth >= 800;
    going = d.animate(wide ? { opacity: 0, scale: .97 } : { translate: `0 ${d.offsetHeight + 20}px` }, { duration: wide ? 180 : 340, easing: wide ? 'ease-out' : 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' });
    const mine = going; mine.onfinish = () => { shut(); mine.cancel(); reset(); };
  };
  d.addEventListener('cancel', e => { e.preventDefault(); d.close(); });
  d.addEventListener('click', e => { if (e.target !== d || !sheet) return; const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) d.close(); });

  // The finger holds the sheet: it follows down, resists up, and lets go by speed or distance.
  let s = null;
  d.addEventListener('touchstart', e => {
    if (e.touches.length > 1 && s?.on) end(); if (e.touches.length > 1 || going || d.hasAttribute('data-still') || e.target.closest('input[type=range],select')) { s = null; return; }
    let n = e.target, held = false; for (; n && n !== d; n = n.parentElement) if (n.scrollTop > 0 || n.classList.contains('reelrow')) held = true;
    const t = e.touches[0]; s = held || d.scrollTop > 0 ? null : { x: t.clientX, y: t.clientY, on: false, last: t.clientY, at: e.timeStamp, v: 0 };
  }, { passive: true });
  d.addEventListener('touchmove', e => {
    if (!s) return; const t = e.touches[0], dy = t.clientY - s.y, dx = t.clientX - s.x;
    if (!s.on) { if (Math.abs(dx) > Math.abs(dy) || dy < 0) { s = null; return; } if (dy < 4) return void (e.cancelable && e.preventDefault()); s.on = true; s.y = t.clientY; }
    if (e.cancelable) e.preventDefault(); const dt = e.timeStamp - s.at; if (dt > 0) s.v = .6 * s.v + .4 * (t.clientY - s.last) / dt; s.last = t.clientY; s.at = e.timeStamp;
    y = Math.max(0, t.clientY - s.y); d.style.translate = `0 ${y}px`; if (sheet) d.style.setProperty('--dim', String(1 - .7 * y / d.offsetHeight)); else d.style.scale = String(1 - .12 * Math.min(1, y / innerHeight));
  }, { passive: false });
  const end = () => {
    if (!s?.on) { s = null; return; } const v = s.v; s = null;
    if (v > .5 || y > d.offsetHeight * (sheet ? .3 : .18)) return d.close();
    const was = y; y = 0; d.style.translate = d.style.scale = ''; d.style.removeProperty('--dim'); if (!calm) d.animate([{ translate: `0 ${was}px` }, { translate: '0 0' }], { duration: 600, easing: SMOOTH });
  };
  d.addEventListener('touchend', end); d.addEventListener('touchcancel', end);
}
