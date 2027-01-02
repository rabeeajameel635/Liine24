// Lays pictures like bricks: every one keeps its own shape, all in one row stand at one height, and every row is full.
//   --max on the grid is the height a row may not pass, and a picture wider than --alone takes a row to itself.
//   A wide one that would squeeze the tall one before it goes first, and the tall one waits for its pair. Without this file the same grid still stands, only looser.
const GAP = 8;
function lay(grid) {
  const all = [...grid.children].filter(c => c.classList.contains('card')), css = getComputedStyle(grid), W = grid.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
  if (W < 50 || !all.length || all[0].classList.contains('sq')) return; const max = parseFloat(css.getPropertyValue('--max')) || 190, alone = parseFloat(css.getPropertyValue('--alone')) || 2.1, ns = all.map(c => parseFloat(c.style.getPropertyValue('--n')) || .8), key = `${W}|${max}|${alone}|${ns}`;
  if (grid.key === key) return; grid.key = key; const rows = []; let row = [];
  const high = r => (W - GAP * (r.length - 1)) / r.reduce((s, i) => s + ns[i], 0);
  ns.forEach((n, i) => { if (row.length && n > alone) return void rows.push([i]); row.push(i); if (high(row) <= max && (row.length > 1 || n > alone)) { rows.push(row); row = []; } });
  const last = row.length ? row : null; if (last) rows.push(last); let at = 0;
  rows.forEach((r, k) => { let h = high(r); if (r === last) h = Math.min(h, k ? Math.min(max, high(rows[k - 1]) * 1.2) : max); for (const i of r) { all[i].style.order = at++; all[i].style.flex = `0 0 ${Math.floor(h * ns[i] * 20) / 20}px`; } });
}
export function bricks(...roots) {
  let soon = 0; const wake = () => { soon ||= requestAnimationFrame(() => { soon = 0; for (const r of roots) for (const g of r.matches('.grid') ? [r] : r.querySelectorAll('.grid')) lay(g); }); };
  for (const r of roots) new MutationObserver(wake).observe(r, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] });
  addEventListener('resize', wake); addEventListener('click', () => setTimeout(wake)); wake();
}
