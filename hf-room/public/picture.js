// One way to draw a still picture everywhere: small enough for its place and described in words. The original file, which can weigh 20 MB, is never loaded by itself.
// The picture service knows two widths only, 640 and 1200. Any other width is refused.
const OWN = /^https:\/\/(d8j0ntlcm91z4|d2ol7oe51mr4n9)\.cloudfront\.net\//;
export const small = (url, w = 640) => (OWN.test(url) ? `https://liine24-hf-room.vercel.app/_vercel/image?url=${encodeURIComponent(url)}&w=${w > 640 ? 1200 : 640}&q=75` : url);
export const said = it => (it?.prompt || '').replace(/\s+/g, ' ').trim().slice(0, 140);
// Tries each address in turn. Until one arrives its place breathes softly; when none does, gone() decides what stands there.
export function picture(urls, alt, { lazy = true, gone = i => i.remove() } = {}) {
  const i = new Image(), left = [...new Set(urls.filter(Boolean))], next = () => { const u = left.shift(); if (u) i.src = u; else { i.classList.remove('soon'); gone(i); } };
  i.className = 'soon'; i.alt = alt || 'صورة'; i.decoding = 'async'; i.draggable = false; if (lazy) i.loading = 'lazy';
  i.addEventListener('load', () => i.classList.remove('soon')); i.onerror = next; next(); return i;
}
export const still = (it, alt, w = 640, more) => picture([small(it.thumb || it.url, w), it.thumb], said(it) || alt, more);
