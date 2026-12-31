// Lays small pictures like bricks: every one keeps its own shape, all in one row stand at one height, and every row is full.
// Two wide ones share a row, three tall ones share a row, and a wide one goes beside a tall one.
//   --max on the grid is the height a row may not pass. Without this file the same grid still stands, only looser.
const GAP = 8;
function lay(grid) {
  const all = [...grid.children].filter(c => c.classList.contains('card')), W = grid.clientWidth - parseFloat(getComputedStyle(grid).paddingLeft) - parseFloat(getComputedStyle(grid).paddingRight);
  if (W < 50 || !all.length || all[0].classList.contains('sq')) return; const max = parseFloat(getComputedStyle(grid).getPropertyValue('--max')) || 190, ns = all.map(c => parseFloat(c.style.getPropertyValue('--n')) || .8), key = `${W}|${max}|${ns}`;
  if (grid.key === key) return; grid.key = key; const rows = []; let row = [];
  const high = r => (W - GAP * (r.length - 1)) / r.reduce((s, i) => s + ns[i], 0);
  ns.forEach((_, i) => { row.push(i); if (high(row) <= max && (row.length > 1 || ns[i] > 2.1)) { rows.push(row); row = []; } });
  if (row.length) rows.push(row);
  rows.forEach((r, k) => { let h = high(r); if (k === rows.length - 1 && row.length) h = Math.min(h, k ? high(rows[k - 1]) * 1.2 : max); for (const i of r) all[i].style.flex = `0 0 ${Math.floor(h * ns[i] * 20) / 20}px`; });
}
export function bricks(...roots) {
  let soon = 0; const wake = () => { soon ||= requestAnimationFrame(() => { soon = 0; for (const r of roots) for (const g of r.matches('.grid') ? [r] : r.querySelectorAll('.grid')) lay(g); }); };
  for (const r of roots) new MutationObserver(wake).observe(r, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] });
  addEventListener('resize', wake); addEventListener('click', () => setTimeout(wake)); wake();
}
