// Copies a picture or its words, so they can be pasted straight into another app.
// The phone allows a copy only inside the press itself: the unfinished picture is handed over at once, and it arrives when it is ready.
const MOST = 4096 * 4096; let turn = 0;
export const canPicture = () => window.isSecureContext && !!navigator.clipboard?.write && 'ClipboardItem' in window && (typeof ClipboardItem.supports !== 'function' || ClipboardItem.supports('image/png'));
// A phone takes a copied picture as PNG only. A PNG goes as it is, at its full size; anything else is turned into one.
export async function png(file) {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer()); if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return file.type === 'image/png' ? file : new Blob([file], { type: 'image/png' });
  const url = URL.createObjectURL(file), i = new Image(), c = document.createElement('canvas');
  try {
    i.src = url; await i.decode(); const k = Math.min(1, Math.sqrt(MOST / (i.naturalWidth * i.naturalHeight))); c.width = Math.floor(i.naturalWidth * k); c.height = Math.floor(i.naturalHeight * k);
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('png'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); c.width = c.height = 0; }
}
// `file` is a promise of the picture's own file. Answers 'done', 'late' (a newer copy took its place), 'lost' (the picture did not arrive) or 'refused'.
export async function copyPicture(file) {
  const mine = ++turn; let lost = false; const ready = file.then(png).then(b => { if (mine !== turn) throw new Error('late'); return b; }).catch(e => { lost = true; throw e; }); ready.catch(() => {});
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': ready })]); return mine === turn ? 'done' : 'late'; } catch { return mine !== turn ? 'late' : lost ? 'lost' : 'refused'; }
}
export async function copyText(text) {
  turn++; try { await navigator.clipboard.writeText(text); return true; } catch { /* the older way, inside the same press */ }
  const t = document.createElement('textarea'), at = document.querySelector('dialog[open]') || document.body; t.value = text; t.readOnly = true; t.style.position = 'fixed'; t.style.opacity = '0'; at.append(t); t.focus({ preventScroll: true }); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* not here */ } t.remove(); return ok;
}
