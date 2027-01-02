// Builds the whole site as still files with stand-in data, so its look and weight can be judged on a phone before anything goes live.
// Nothing in it can reach the owner's library, his sign-ins or his credits. Real picture addresses never live in this public repository:
//   node hf-room/test/preview.mjs <out> <samples.json> <videos.html> <site.js>
import { access, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { IDEAS } from '../lines/ideas.js';
const [out, samples, videos, site] = process.argv.slice(2), root = new URL('..', import.meta.url).pathname;
const { pictures, films, items: own } = JSON.parse(await readFile(samples)), at = Date.now(), H = 36e5, uid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const there = async l => (await Promise.all(l.map(f => access(`${out}/${f}`).then(() => f, () => null)))).filter(Boolean);
const put = (name, x) => writeFile(`${out}/mock/${name}.json`, JSON.stringify(x));
await mkdir(`${out}/mock`, { recursive: true });
await cp(`${root}/public`, `${out}/higgs`, { recursive: true }); await cp(`${root}/lines`, `${out}/lines`, { recursive: true });
await cp(`${root}/site/index.html`, `${out}/index.html`); await cp(`${root}/site/light`, `${out}/light`, { recursive: true }); await cp(videos, `${out}/videos.html`);
execFileSync('node', [`${root}/site/videos.mjs`, `${out}/videos.html`], { stdio: 'inherit' }); await cp(`${out}/videos.html`, `${out}/badclips.html`);
// Its own picture service answers, so every byte can be counted. /gate is the studio before the sign-in.
for (const f of await there(['index.html', 'videos.html', 'higgs/room.js', 'higgs/picture.js', 'higgs/index.html', 'lines/lines.js'])) await writeFile(`${out}/${f}`, (await readFile(`${out}/${f}`, 'utf8')).replaceAll('https://liine24-hf-room.vercel.app/_vercel', '/_vercel'));
await cp(`${out}/higgs/index.html`, `${out}/gate.html`);
// /bad and /slow are the front page when no picture arrives, and when the line is slow. /badroom and /slowroom are the studio, /badclips the clips.
for (const k of ['bad', 'slow']) { await cp(`${out}/index.html`, `${out}/${k}.html`); await cp(`${out}/higgs/index.html`, `${out}/${k}room.html`); }
// /phone?p=/videos shows a page at a phone's real width and, ten seconds later, says what it weighed.
await writeFile(`${out}/phone.html`, `<!doctype html><meta charset="utf-8"><title>phone</title><style>body{margin:0;background:#ddd;display:flex;gap:16px;font:14px/1.5 monospace}iframe{border:0;background:#fff;flex:none}</style><iframe></iframe><pre></pre><script>
const q = new URLSearchParams(location.search), f = document.querySelector('iframe'), kind = n => /\\.(png|webp|jpe?g)|_vercel.image/.test(n) ? 'pictures' : /\\.mp4/.test(n) ? 'video' : /woff2/.test(n) ? 'fonts' : 'page';
f.width = q.get('w') || 390; f.height = q.get('h') || 844; f.src = q.get('p') || '/';
if (q.get('y')) f.onload = () => setTimeout(() => (f.contentWindow.document.getElementById('sc') || f.contentWindow).scrollTo(0, Number(q.get('y'))), 2500);
setTimeout(async () => { const w = f.contentWindow, d = w.document, sum = {}, big = []; for (const e of [...w.performance.getEntriesByType('navigation'), ...w.performance.getEntriesByType('resource')]) { let n = e.encodedBodySize; if (!n && !/mp4/.test(e.name)) n = Number((await fetch(e.name, { method: 'HEAD' }).catch(() => null))?.headers.get('content-length')) || 0; const k = kind(e.name), s = sum[k] ??= { files: 0, kb: 0 }; s.files++; s.kb += n / 1024; if (n > 3e5) big.push(Math.round(n / 1024) + ' KB ' + e.name.slice(-46)); }
for (const s of Object.values(sum)) s.kb = Math.round(s.kb); const c = s => d.querySelectorAll(s).length;
document.querySelector('pre').textContent = JSON.stringify({ sum, buttons: c('button'), nodes: c('*'), images: c('img'), noalt: c('img[alt=""],img:not([alt])'), wide: d.documentElement.scrollWidth - w.innerWidth, big: big.slice(0, 12) }, null, 1); }, 1e4);
</script>`);
await Promise.all(pictures.map(async (u, i) => writeFile(`${out}/mock/s${i}.webp`, Buffer.from(await (await fetch(u.replace(/\.png$/, '_min.webp'))).arrayBuffer()))));

// The studio's answers
const TEXT = ['بنت ماشية بممر غامق وراها خط قرمزي على الأرض', 'لقطة واسعة لمكان فاضي وضو دافي من جنب', 'وجه قريب، ضو ناعم، ونظرة هادية'];
const items = own ? own.map((x, i) => ({ id: uid(i), state: 'done', ...x })) : [...pictures.map((u, i) => ({ id: uid(i), type: 'image', url: u, at: at - i * 5 * H, thumb: u.replace(/\.png$/, '_min.webp'), state: 'done', model: ['nano_banana_3', 'muse_image_2_0', 'seedream_5_5'][i % 3], prompt: TEXT[i % 3] })), ...films.map((u, i) => ({ id: uid(90 + i), type: 'video', url: u, at: at - (7 + i * 20) * H, thumb: null, state: 'done', model: 'kling_4_5', prompt: TEXT[1] }))];
await put('feed', { items, next: null, credits: 2748 });
await put('bad', { items: items.map((x, i) => ({ ...x, url: `https://d8j0ntlcm91z4.cloudfront.net/gone-${i}.png`, thumb: `/mock/gone-${i}.webp` })), next: null, credits: 2748 });
await put('slow', { items: items.map((x, i) => ({ ...x, type: 'image', url: `/api/slow?s=20&n=${i % pictures.length}`, thumb: `/api/slow?s=6&n=${i % pictures.length}` })), next: null, credits: 2748 });
const clip = (u, i) => ({ k: `c${i}aaa`, id: uid(90 + i), src: 'job', url: u, dur: 10000, in: 0, out: 5000, n: i + 1, model: 'kling_4_5' });
await put('job', { id: uid(0), prompt: 'وجه قريب، ضو ناعم، ونظرة هادية' }); await put('write', { why: 'door' });
await put('films', { list: [{ id: 'f1', name: 'فيلم تجربة', at, rev: 1, ratio: '16:9', clips: films.map(clip), song: null, out: [] }] });
await put('folders', { list: [{ id: 'a1', name: 'لقطات تجربة', items: items.slice(0, 4) }] }); await put('shows', { items: [], next: null, total: 0 });
const pic = i => ({ id: uid(i), url: pictures[i % pictures.length], at }), HEAD = ['Sample headline, one line long', 'A second sample headline here', 'Third sample, a little longer than the rest', 'Fourth sample headline'];
const episode = (n, slot, day, shot) => ({ id: `${day}-${slot}-t00${n}`, n, slot, made: at, parts: Object.fromEntries(['n1', 'n2', 'n3', 'n4'].map((k, i) => [k, { head: HEAD[i], say: 'Sample line for the voice.', scene: 'x', event: 'x', check: { verdict: 'ok', why: '' }, ...(shot && i < 2 && { image: pic(n + i) }) }])), how: { idea: IDEAS[n].id, title: IDEAS[n].title, beats: IDEAS[n].beats }, ok: {}, log: [] });
await put('lines', { editions: [episode(3, 'pm', '20261227', true), episode(2, 'am', '20261227', true), episode(1, 'pm', '20261226', false)], show: { refs: { slab: {}, look: {} }, intro: {} } });
await put('crew', { door: 'open', balance: 0 }); await put('sound', { songs: [] });

// The clips page: as many clips and pictures as the real one holds
const two = n => String(n).padStart(2, '0'), stamp = i => { const d = new Date(at - i * 9.1 * H); return `hf_${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}_${two(d.getUTCHours())}${two(d.getUTCMinutes())}00`; };
await put('videos', { ok: true, lib: '1', v: Array.from({ length: 379 }, (_, i) => [uid(1000 + i), stamp(i), 8 + i % 9, i % 3 ? 1080 : 1920, i % 3 ? 1920 : 1080, 4, `s${i % pictures.length}.webp`, 9e6 + i * 1e4]) });
const image = Array.from({ length: 1729 }, (_, i) => ({ p: `bunny/image/hf-${uid(3000 + i)}.png`, th: `bunny/thumb/s${i % pictures.length}-${i}.webp`, n: `صورة تجربة ${i + 1}`, t: at - i * 2 * H, s: 18e6, ct: 'image/png' })), audio = Array.from({ length: 6 }, (_, i) => ({ p: `bunny/audio/a${i}.mp3`, n: `أغنية تجربة ${i + 1}`, t: at - i * 30 * H, s: 7e6, ct: 'audio/mpeg', d: 210 + i }));
await put('lib', { ok: true, lib: { projects: [{ id: 'aaaaaaaaaaaa', name: 'عام', audio, image, video: [] }, { id: 'bbbbbbbbbbbb', name: 'مجلد تجربة', audio: audio.slice(0, 2), image: image.slice(0, 60), video: [uid(1000), uid(1001), uid(1002)] }] } });

// The lock, drawn by its own code. Here any number opens, and what is pressed is sent nowhere.
if (site) {
  await writeFile(`${out}/../site-tmp.js`, await readFile(site)); if (await access(`${root}/site/lock.mjs`).then(() => true, () => false)) execFileSync('node', [`${root}/site/lock.mjs`, `${out}/../site-tmp.js`], { stdio: 'inherit' });
  const code = (await readFile(`${out}/../site-tmp.js`, 'utf8')).replace(/import\{next as (\w+)\}from"@vercel\/functions";import\{get as (\w+),put as (\w+),head as (\w+),del as (\w+)\}from"@vercel\/blob";/, (_, n, g, p, h, d) => `const ${n}=()=>null,${g}=async()=>({statusCode:200,stream:new Response('{"v":1,"salt":"00","iter":1,"hash":"x"}').body}),${p}=async()=>{},${h}=${p},${d}=${p};`);
  await writeFile(`${out}/../lock-tmp.mjs`, code); const r = await (await import(pathToFileURL(`${out}/../lock-tmp.mjs`).href)).default(new Request('https://preview.invalid/')), html = await r.text();
  if (r.status !== 401 || !html.includes('id="pad"')) throw new Error('The lock did not draw');
  await writeFile(`${out}/lock.html`, html.replace("document.getElementById('pin').value=first||v;document.getElementById('pin2').value=v;setTimeout(()=>document.getElementById('f').submit(),120)", "setTimeout(()=>{location.href='/'},120)"));
}
