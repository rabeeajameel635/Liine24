// One light for the whole house, and it means one thing: something is being made right now. The house colours, lit by the owner's own picture.
// The picture is only painted small and shown large, never read back, so it works with any file that can be seen.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, OWN = ['#efc67a', '#ee8ea2', '#c23a59', '#a6d5ec', '#f4e6cf'];
export function shine(node, from, halo = false) {
  let l = node.querySelector(':scope > .light'); if (!l) { l = document.createElement('i'); l.className = `light${halo ? ' halo' : ''}`; l.setAttribute('aria-hidden', 'true'); for (let n = 0; n < (halo ? 2 : 1); n++) { const s = document.createElement('i'), c = document.createElement('canvas'); c.width = c.height = 24; s.append(c); l.append(s); } node.prepend(l); requestAnimationFrame(() => requestAnimationFrame(() => l.classList.add('on'))); }
  for (const c of l.querySelectorAll('canvas')) paint(c, from); return l;
}
export function dim(node) { const l = node.querySelector(':scope > .light'); if (!l || l.going) return; l.going = true; l.classList.remove('on'); setTimeout(() => l.remove(), calm ? 0 : 700); }
function paint(c, from) {
  const g = c.getContext('2d'), own = g.createConicGradient(0, 12, 12); OWN.forEach((x, i) => own.addColorStop(i / OWN.length, x)); own.addColorStop(1, OWN[0]); g.globalAlpha = 1; g.fillStyle = own; g.fillRect(0, 0, 24, 24);
  if (from) try { g.globalCompositeOperation = 'soft-light'; g.drawImage(from, 0, 0, 24, 24); g.globalCompositeOperation = 'source-over'; } catch { g.globalCompositeOperation = 'source-over'; /* not decoded yet: the house colours stay */ }
}
// The picture lights the wall behind it, and the light follows the film with a little delay.
export function wall(canvas) {
  canvas.width = 20; canvas.height = 12; const g = canvas.getContext('2d'); let last = 0;
  return (video, now) => { const t = performance.now(); if (!now && t - last < 90) return; last = t; if (!video || video.readyState < 2) return; g.globalAlpha = now || calm ? 1 : .22; try { g.drawImage(video, 0, 0, 20, 12); canvas.classList.add('on'); } catch { /* the wall stays white */ } };
}
