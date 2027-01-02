// The clips, as squares: a clip, and inside it song 1, song 2. The clips and the songs are read from the site's own library,
// and the shots and the timeline of each song from the studio. The front page and the studio draw the same squares from here.
import { picture, small } from './picture.js';
const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
const get = async u => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
export const HUES = ['sky', 'violet', 'mint', 'gold', 'rose'];
export const count = (n, one, two, few, many, none = 'فاضي') => (n === 0 ? none : n === 1 ? one : n === 2 ? two : n < 11 ? `${n} ${few}` : `${n} ${many}`);
export const songsIn = n => count(n, 'أغنية وحدة', 'أغنيتين', 'أغاني', 'أغنية'), shotsIn = n => count(n, 'لقطة وحدة', 'لقطتين', 'لقطات', 'لقطة', 'بلا لقطات');
export const length = s => (s > 0 ? `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}` : '');
export const file = p => `/m/${p.split('/').map(encodeURIComponent).join('/')}`;
// Parts of one line, each kept in its own direction, so a number never leaves its word.
export const parts = (...l) => l.filter(Boolean).map(t => `\u2068${t}\u2069`).join('، ');
const clean = n => String(n || '').replace(/\.(mp3|wav|m4a|aac|flac|ogg)$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
// Inside its clip a song is called by what sets it apart: the clip's own name at its head, and the file's kind at its end, say nothing new.
const short = (n, clip) => { const c = clean(n).replace(/(\s+[-–])?\s+(full(\s+(wav|mp3|m4a))?|wav|mp3|m4a)$/i, ''), s = clip && c.toLowerCase().startsWith(clip.toLowerCase()) ? c.slice(clip.length).replace(/^[\s\-–—:،,.]+/, '') : c; return s || c; };
const face = i => (i.type === 'image' ? [small(i.thumb || i.url), i.thumb] : i.thumb ? [i.thumb] : null);

// Every clip with its songs, its covers and its films. A folder that holds pictures only is not a clip.
export async function library() {
  const [lib, own] = await Promise.all([get('/api/lib'), get('/higgs/api/songs').catch(() => null)]); if (!lib?.lib?.projects) throw new Error('library');
  const all = lib.lib.projects, films = all.some(p => p.video?.length) ? await get('/api/videos').then(d => new Map((d.v || []).map(v => [v[0], v])), () => new Map()) : new Map();
  return { songs: !!own, clips: all.filter(p => p.audio?.length || p.video?.length || !p.image?.length).map(p => {
    const songs = (p.audio || []).map((a, i) => { const mine = own?.list.find(x => x.p === a.p), items = mine?.items || []; return { p: a.p, n: i + 1, name: mine?.name || short(a.n, p.name) || `أغنية ${i + 1}`, dur: a.d || 0, type: a.ct || '', items, film: mine?.film, pics: [a.c && [file(a.c)], ...items.map(face)].filter(Boolean) }; });
    // Two files of one take are told apart by their kind.
    for (const s of songs) if (songs.some(x => x !== s && x.name === s.name)) s.kind = /wav/i.test(s.type) ? 'WAV' : 'MP3';
    const videos = (p.video || []).map(g => films.get(g)).filter(Boolean).map(v => ({ id: v[0], dur: v[2], pic: [`/t/${v[0]}/${v[6]}`] }));
    const pics = [...songs.map(s => s.pics[0]), ...videos.map(v => v.pic), ...(p.image || []).map(i => [file(i.th || i.p)])].filter(Boolean);
    return { id: p.id, name: p.name, at: p.at, songs, videos, pics };
  }) };
}
// The face of a square is made from what is inside it: four pictures or more stand together, fewer leave it to the first. With none it is a soft colour and its sign.
export function square(pics, mark, alt) {
  const s = el('span', 'pic'), four = pics.length > 3 ? pics.slice(0, 4) : pics.slice(0, 1); if (!four.length) { const b = el('i', 'mark'); b.append(mark); s.append(b); return s; }
  if (four.length === 4) s.classList.add('four'); s.append(...four.map((p, i) => picture(p, i ? 'من نفس المجموعة' : alt))); return s;
}
export function tile(tag, hue, pic, name, line) { const a = el(tag, `sq ${hue}`), b = el('b', '', name); if (tag === 'button') a.type = 'button'; b.dir = 'auto'; a.append(pic, b); if (line) a.append(el('small', '', line)); return a; }
