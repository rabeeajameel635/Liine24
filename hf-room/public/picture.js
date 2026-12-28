// One way to draw a still picture everywhere: small enough for its place and described in words. The original file, which can weigh 24 MB, is never loaded by itself.
// The picture service knows two widths only, 640 and 1200. Any other width is refused.
const OWN = /^https:\/\/(d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net\//;
export const small = (url, w = 640) => (OWN.test(url) ? `https://liine24-hf-room.vercel.app/_vercel/image?url=${encodeURIComponent(url)}&w=${w > 640 ? 1200 : 640}&q=75` : url);
export const said = it => (it?.prompt || '').replace(/\s+/g, ' ').trim().slice(0, 140);
const svg = s => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">${s}</svg>`)}`;
const sign = (d, words = '') => svg(`<rect width="400" height="400" fill="#f6f4ef"/><g fill="none" stroke="#a7a59f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><rect x="166" y="172" width="68" height="56" rx="13"/>${d}</g>${words && `<text x="200" y="262" text-anchor="middle" direction="rtl" font-family="-apple-system,'SF Arabic',system-ui,sans-serif" font-size="17" fill="#6d6b66">${words}</text>`}`);
const HILLS = '<path d="M168 217l18-17 14 13 11-10 21 19"/><circle cx="215" cy="190" r="5"/>', BLANK = svg(''), NONE = sign(HILLS), TOLD = sign(HILLS, 'الصورة ما وصلت، بجرّب كمان'), REEL = sign('<path d="M193 189v22l18-11z"/>');
// A picture starts to load when its place comes near.
const near = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { near.unobserve(e.target); e.target.go(); } }, { rootMargin: '600px' });
// Each address is tried out of sight, and only one that has fully arrived is shown, so the browser's broken-picture mark can never appear.
// `quick`, the ready copy of a few KB, stands there first and the sharp one takes its place. When nothing arrives a drawn sign stands there, and it is tried again by itself.
export function picture(urls, alt, { lazy = true, quick, big } = {}) {
  const i = new Image(), name = alt || 'صورة', all = [...new Set(urls.filter(Boolean))]; let shown = false, tries = 0, wait;
  const show = u => { shown = true; i.src = u; i.alt = name; i.classList.remove('soon', 'none'); };
  const load = u => new Promise((ok, no) => { const p = new Image(); p.decoding = 'async'; p.onload = () => ok(u); p.onerror = no; p.src = u; });
  const none = () => { if (shown) return; i.src = big ? TOLD : NONE; i.alt = `${name} (ما وصلت الصورة)`; i.classList.remove('soon'); i.classList.add('none'); };
  const again = () => { clearTimeout(wait); removeEventListener('online', again); if (i.isConnected) i.go(); };
  i.go = async () => {
    if (quick && !shown) load(quick).then(u => shown || show(u), () => {});
    for (const u of all) if (await load(u).then(show, () => false) !== false) return;
    none(); if (++tries < 4) { wait = setTimeout(again, 5e3 * 3 ** (tries - 1)); addEventListener('online', again); }
  };
  i.onerror = () => { if (i.src !== NONE && i.src !== TOLD) { shown = false; none(); } };
  i.className = 'soon'; i.alt = name; i.decoding = 'async'; i.draggable = false; i.src = BLANK; if (lazy) near.observe(i); else i.go(); return i;
}
// The big places take the sharp copy, made from the original. The small ones take the ready copy.
export const still = (it, alt, w = 640, more) => picture(w > 640 ? [small(it.url, w), it.thumb] : [small(it.thumb || it.url, w), it.thumb, small(it.url, w)], said(it) || alt, { ...more, big: w > 640, quick: w > 640 && it.thumb });
// A film's place holds its ready copy, or a drawn sign, until its first frame has arrived. If the film cannot be reached they stay.
export function filmed(v, poster, alt) {
  v.poster = poster || REEL; if (!poster) v.addEventListener('loadeddata', () => v.removeAttribute('poster'), { once: true });
  v.addEventListener('error', () => v.replaceWith(picture([poster || REEL], alt, { lazy: false }))); return v;
}
