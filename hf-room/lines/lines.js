import { CREW, DOES, FACTS, MUSIC, NEWS, SLOTS, caption, clipPrompt, flowPrompts, imagePrompt, inspect, left, LENGTH, ready, seconds, stage, STEPS, tracks } from './plan.js';
import { IDEAS } from './ideas.js';
import { Film, slotAt } from './stage.js';
import { calm, cover } from '/higgs/films.js';
import '/higgs/ios.js';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const btn = (text, fn, cls = 'btn') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = () => fn(b); return b; };
function toast(t) { const n = $('toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => n.classList.remove('on'), 3200); }
const small = (url, w) => `https://liine24-hf-room.vercel.app/_vercel/image?url=${encodeURIComponent(url)}&w=${w}&q=75`;
const LOOKS = {
  slab: { name: 'القطعة البيضا', line: 'بطلة كل لقطة', prompt: 'One object only, centered on a plain mid-gray background. A smooth upright rectangular slab with softly rounded corners, about as tall as twice its width, pure white glossy porcelain, thin brushed-silver edge. Clean studio light, one long soft reflection down its face. The face is completely blank. Vertical 9:16. No text, no letters, no logo, no other objects.' },
  look: { name: 'المكان', line: 'الليل والضو الذهبي', prompt: 'An empty night space, vertical 9:16. Deep navy blue air, low fog, very light rain, wet black floor with soft reflections. Fine brushed-silver ripples lie on the floor. One narrow beam of warm gold light crosses low in the frame, bright at its core and fading into the fog. Most of the frame is empty. High contrast, controlled highlights, realistic lens. No people, no sun, no moon, no red, no text, no letters, no logo.' },
  intro: { name: 'المقدمة', line: 'ست ثواني', prompt: 'Vertical 9:16, 6 seconds, one continuous shot, no cuts.\nThe first image is the hero object: keep its exact shape, white gloss and silver edge. The second image gives the place and the light.\n0.0 to 1.5s: total navy darkness and fine rain. One thin line of warm gold light draws itself across the frame from left to right.\n1.5 to 4.5s: the line sweeps slowly over wet black floor, silver ripples run ahead of it, and it finds the white slab standing far away in the fog, small in a large empty space.\n4.5 to 6.0s: the gold runs once around the edge of the slab and rests.\nCamera: one slow glide forward, low over the water. The upper half stays dark and empty for a title.\nAUDIO: one silver chime, a deep soft pulse, light rain. No voice. No music.\nNo text, letters, numbers, logos or people. No red. No glitter.' },
};
const NAMES = { intro: 'المقدمة', n1: 'خبر 1', n2: 'خبر 2', n3: 'خبر 3', n4: 'خبر 4', how: 'الفكرة' };
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const dayName = e => `${e.slot === 'am' ? 'الصبح' : 'المسا'}، ${new Date(`${e.id.slice(0, 4)}-${e.id.slice(4, 6)}-${e.id.slice(6, 8)}T12:00`).toLocaleDateString('ar-u-nu-latn', { day: 'numeric', month: 'long' })}`;

const D = { list: [], show: null, door: null, hf: null, cur: null };
let timer = 0, sheet = null;
async function call(url, body) {
  const go = () => fetch(url, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const r = await (url.startsWith('/higgs/') && navigator.locks ? navigator.locks.request('hf-feed', go) : go()); // one tab at a time renews the sign-in
  const d = await r.json().catch(() => ({})); d.status = r.status; d.good = r.ok; return d;
}
const swap = e => { const i = D.list.findIndex(x => x.id === e.id); if (i < 0) D.list.unshift(e); else D.list[i] = e; };
async function save(body) {
  const d = await call('/lines/api/lines', { id: D.cur, ...body }).catch(() => ({}));
  if (!d.good) { toast(d.why === 'link' ? 'الرابط لازم يبدأ بـ https' : 'ما انحفظ. جرّب كمان مرة.'); return false; }
  if (d.edition) swap(d.edition); if (d.show) D.show = d.show; render(); return d;
}
const cur = () => D.list.find(e => e.id === D.cur);

/* Higgsfield: pictures from Meta, shots from Google, both made in the owner's own account */
const made = new Map(); let feedAt = 0;
const waiting = () => [...D.list.flatMap(e => NEWS.filter(n => e.parts[n].ask).map(n => ({ e, part: n, ask: e.parts[n].ask }))), ...(D.show ? [['slab', D.show.refs.slab], ['look', D.show.refs.look], ['intro', D.show.intro]].filter(([, p]) => p.ask).map(([part, p]) => ({ part, ask: p.ask })) : [])];
async function feed(kind, cursor) {
  const d = await call(`/higgs/api/feed?type=${kind}${cursor ? `&cursor=${cursor}` : ''}`).catch(() => ({}));
  D.hf = d.status === 401 ? false : d.good ? true : D.hf;
  for (const i of d.items || []) made.set(i.id, i); return d;
}
async function collect() {
  const w = waiting(); if (!w.length || Date.now() - feedAt < 7000) return; feedAt = Date.now();
  await Promise.all([...new Set(w.map(x => (x.ask.kind === 'clip' ? 'video' : 'image')))].map(k => feed(k)));
  for (const { e, part, ask } of w) {
    const it = ask.id ? made.get(ask.id) : [...made.values()].find(i => i.prompt === ask.prompt && i.at > ask.at - 6e4);
    if (!it || it.state === 'working') continue;
    const to = e ? { op: 'part', id: e.id, part } : { op: 'show', part };
    if (it.state === 'done' && it.url) { if (await save({ ...to, set: { [ask.kind]: { id: it.id, url: it.url }, ask: null } })) toast(`${NAMES[part] || LOOKS[part].name}: ${ask.kind === 'clip' ? 'اللقطة وصلت' : 'الصورة وصلت'}`); }
    else if (await save({ ...to, set: { ask: null } })) toast('هيغسفيلد ما قدر يعملها. جرّب وصف أبسط.');
  }
}
const request = (kind, part, prompt, image) => {
  const refs = part === 'slab' || part === 'look' ? [] : [D.show.refs.slab.image?.id, D.show.refs.look.image?.id, kind === 'clip' && image?.id].filter(Boolean);
  return { tool: kind === 'clip' ? 'video' : 'image', model: kind === 'clip' ? 'gemini_omni_flash_1_2' : 'muse_image_2_0', prompt, look: {}, frames: [], refs, clip: [], ratio: '9:16', res: kind === 'clip' ? '720p' : '2k', sec: part === 'intro' ? 6 : seconds(part), audio: false };
};
// First press asks the price. Only the second press, with the price written on it, makes anything.
function maker(kind, part, promptOf, target, locked) {
  const box = el('div'), first = kind === 'clip' ? 'اطلبها من Gemini' : 'اطلبها من Meta'; let price = null, asked = '';
  const b = btn(first, async () => {
    if (muted(DOES[kind])) return toast(muted(DOES[kind]));
    if (locked()) return toast(locked());
    const prompt = promptOf(), body = request(kind, part, prompt, target().image); b.disabled = true;
    if (price !== null && asked !== JSON.stringify(body)) price = null;
    const go = price !== null; b.textContent = go ? 'ببعتها…' : 'بشوف السعر…';
    const d = await call('/higgs/api/make', { ...body, ...(go && { go: true, price }) }).catch(() => ({})); b.disabled = false; price = null; b.textContent = first;
    if (d.status === 401) { D.hf = false; toast('اوصل هيغسفيلد أول من غرفة هيقس.'); return render(); }
    if (!go && d.good || d.status === 409) { price = d.price; asked = JSON.stringify(body); b.replaceChildren('دوس ', el('small', '', `${price} كريدت`)); return; }
    if (!d.good) return toast(d.said ? `هيغسفيلد رفض: ${d.said}` : go ? 'ما وصل رد. شوف غرفة هيقس قبل ما تعيد.' : 'السعر ما وصل. جرّب كمان مرة.');
    feedAt = 0; const set = { ask: { kind, prompt: prompt.trim(), id: d.ids?.[0] || null } };
    await save(LOOKS[part] ? { op: 'show', part, set } : { op: 'part', part, set }); redraw(); plan(2500);
  });
  box.append(b, btn('اختار من شغلك', () => choose(kind, part), 'btn soft')); return box;
}
let pickFor = null;
async function choose(kind, part, cursor) {
  if (!cursor) { pickFor = [kind, part]; $('pickname').textContent = kind === 'clip' ? 'اختار لقطة' : 'اختار صورة'; $('picks').replaceChildren(el('p', 'quiet', 'بفتح شغلك…')); $('pmore').hidden = true; if (!$('pick').open) $('pick').showModal(); }
  const d = await feed(kind === 'clip' ? 'video' : 'image', cursor); if (pickFor?.[0] !== kind || pickFor[1] !== part) return;
  if (!cursor) $('picks').replaceChildren(); if (!d.good) { $('picks').replaceChildren(el('p', 'quiet', d.status === 401 ? 'اوصل هيغسفيلد أول من غرفة هيقس، وارجع هون.' : 'هيغسفيلد ما ردّ. جرّب كمان شوي.')); return; }
  for (const it of d.items.filter(i => i.state === 'done' && i.url)) { const c = el('button', 'card'), p = el('span', 'pic'); c.type = 'button'; c.setAttribute('aria-label', it.model); p.append(visual({ [kind]: it }, 640)); c.append(p); c.onclick = async () => { c.disabled = true; const set = { [kind]: { id: it.id, url: it.url }, ask: null }; if (await save(LOOKS[part] ? { op: 'show', part, set } : { op: 'part', part, set })) { $('pick').close(); redraw(); } c.disabled = false; }; $('picks').append(c); }
  $('pmore').hidden = !d.next; $('pmore').onclick = () => choose(kind, part, d.next);
}
function visual(p, w = 640) {
  if (p?.clip?.url) { const v = el('video'); v.muted = v.playsInline = true; v.preload = 'metadata'; v.tabIndex = -1; v.src = `${p.clip.url}#t=2.5`; return v; }
  if (p?.image?.url) { const i = new Image(); i.alt = ''; i.loading = 'lazy'; i.src = small(p.image.url, w); i.onerror = () => { i.onerror = null; i.src = p.image.url; }; return i; }
  return '';
}
const still = (e, at) => { const f = el('span', 'film'), m = new Film(f); m.set({ ...e, parts: Object.fromEntries(NEWS.map(n => [n, { ...e.parts[n], clip: null, image: null }])), how: { ...e.how, html: null } }, { intro: {} }); m.seek(at); return m.cv; };
// Where nothing is made yet, the place stays quiet and says so.
const stand = busy => [busy ? el('span', '', 'عم تنعمل…') : el('span', 'plus', '+')];
// An episode wears its own shot. Before it has one, it borrows a demo film.
const WEAR = ['tea', 'castle', 'blue', 'self', 'arch'], real = e => [D.show.intro, ...NEWS.map(n => e.parts[n])].some(p => p?.clip || p?.image), face = e => NEWS.map(n => visual(e.parts[n])).find(Boolean) || cover(WEAR[e.n % WEAR.length]);
const COUNT = ['الحلقة معتمدة', 'باقي خطوة وحدة', 'باقي خطوتين'];
function steps(e, box = el('div', 'steps')) { const n = left(e), i = el('i'); i.setAttribute('aria-hidden', 'true'); i.append(...STEPS.map((_, k) => el('u', k < STEPS.length - n ? 'on' : ''))); box.replaceChildren(i, el('span', '', COUNT[n] || `باقي ${n} خطوات`)); return box; }

const muted = who => (D.show?.off?.[who] ? `${CREW[who]} مكتوم. شغّله من «الفريق».` : '');

/* the desk */
const NEXT = { working: 'عم يشتغلوا عليها', news: 'ناقصها الأخبار', check: 'ناقصها فحص Claude', gate1: 'الأخبار بتستنى «اعتمد»', shots: 'ناقصها اللقطات', design: 'ناقصها تصميم الفكرة', gate2: 'الحلقة بتستنى «اعتمد»', publish: 'جاهزة للنشر' };
const GO = { working: 'شوف وين وصلوا', news: 'اطلب الأخبار', check: 'افحص الأخبار', gate1: 'اقرا الأخبار واعتمد', shots: 'كمّل اللقطات', design: 'صمّم الفكرة', gate2: 'شوفها واعتمد', publish: 'خد نص النشر' };
const door = who => (!D.door ? ['بفحص…', 0] : D.door.door !== 'open' ? ['الباب مسكّر', 0] : !(D.door.balance > 0) ? ['بده رصيد Vercel', 0] : D.door.can?.[who] === 'ineligible' ? ['بده رصيد Vercel', 0] : ['جاهز', 1]);
let leadMark = '', film = null;
function desk() {
  const e = D.list[0]; $('lead').hidden = !e; $('oldbox').hidden = D.list.length < 2;
  if (e) { $('lead').href = `#${e.id}`; $('leadwhen').textContent = dayName(e); $('leadname').textContent = `Episode ${e.n}`; $('leadnext').textContent = flowPrompts(e) ? 'خد البرومبت' : GO[stage(e)]; const m = JSON.stringify([e.id, NEWS.map(n => [e.parts[n].clip, e.parts[n].image])]); if (m !== leadMark) { leadMark = m; $('leadfilm').replaceChildren(face(e)); } }
  const om = JSON.stringify(D.list.slice(1).map(x => [x.id, x.rev, x.job?.state])); if (om !== $('old').dataset.m) { $('old').dataset.m = om; $('old').replaceChildren(...D.list.slice(1).map(x => { const a = el('a', 'tool'), c = el('span', 'cover'), b = el('b', '', `Episode ${x.n}`); b.dir = 'ltr'; a.href = `#${x.id}`; c.append(face(x)); a.append(c, b, el('small', '', dayName(x)), el('small', '', flowPrompts(x) ? 'البرومبت جاهز' : NEXT[stage(x)])); return a; })); }
  $('once').replaceChildren(...Object.entries(LOOKS).map(([k, l]) => { const p = k === 'intro' ? D.show.intro : D.show.refs[k], b = el('button'), s = el('span', 'shot'), v = visual(p); b.type = 'button'; s.append(...(v ? [v] : stand(p.ask))); b.append(s, el('b', '', l.name), el('small', '', l.line)); b.onclick = () => openSheet(k); return b; }));
  const hf = D.hf === false ? ['اوصل هيغسفيلد', 0] : D.hf ? ['جاهز', 1] : ['بفحص…', 0];
  $('crew').replaceChildren(...[['claude', 'مدير التحرير: بيفحص كل رقم وبيكتب الإخراج', door('claude')], ['grok', 'بيجيب الأخبار', door('grok')], ['gpt', 'بيصمّم حركة الفكرة بالكود', door('gpt')], ['muse', 'الصور، من حسابك بهيغسفيلد', hf], ['omni', 'الفيديو، من حسابك بهيغسفيلد', hf], ['suno', 'الموسيقى، من حسابك بسونو', D.suno == null ? ['بفحص…', 0] : D.suno ? ['جاهز', 1] : ['اوصله من الحلقة', 0]]].map(([n, w, [s, ok]]) => { const li = el('li'), off = D.show.off?.[n], st = el('span', ok && !off ? 'yes' : ''), b = el('b', '', CREW[n] || n); b.style.direction = 'ltr'; b.style.textAlign = 'right'; st.append(el('i'), off ? 'مكتوم' : s); li.append(b, el('small', '', w), st); if (CREW[n]) { const t = el('input'); t.type = 'checkbox'; t.setAttribute('role', 'switch'); t.checked = !off; t.setAttribute('aria-label', `${CREW[n]} شغّال`); t.onchange = async () => { t.disabled = true; if (await save({ op: 'mute', who: n, off: !t.checked })) toast(t.checked ? `${CREW[n]} رجع يشتغل` : `${CREW[n]} مكتوم`); else render(); }; li.append(t); } return li; }));
  $('bank').replaceChildren(...IDEAS.map(i => { const li = el('li', '', i.title), u = D.list.find(x => x.how?.idea === i.id); if (u) li.append(el('small', '', `Episode ${u.n}`)); return li; }));
}

/* the short road: copy, paste into Flow */
const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { toast('ما قدرت أنسخ. افتح النص وانسخه بإيدك.'); return false; } };
let flowMark = '';
function flow(e) {
  const two = flowPrompts(e), mark = JSON.stringify([e.id, two, NEWS.map(n => [e.parts[n].clip?.id, e.parts[n].image?.id])]); if (mark === flowMark) return; const other = !flowMark.startsWith(`["${e.id}"`); flowMark = mark;
  $('bandfilm').replaceChildren(face(e)); $('bandname').textContent = two ? 'برومبت فلو' : dayName(e); $('bandline').textContent = two ? 'فيديوهين، كل واحد 15 ثانية. انسخ والصق.' : 'أربع أخبار وفكرة. كمّلها خطوة خطوة.';
  $('flow').hidden = !two; if (other) $('full').open = !two; if (!two) return;
  const TOLD = [['Light Lines', 'n1', 'n2'], ['n3', 'n4', 'How?']];
  $('takes').replaceChildren(...two.map((t, i) => { const b = el('div', 'take'), name = `انسخ الفيديو ${i + 1}`, d = el('details'), pre = el('pre', '', t), told = el('ol'); pre.dir = told.dir = 'ltr'; d.append(el('summary', '', 'شوف النص'), pre);
    told.append(...TOLD[i].map(x => el('li', e.parts[x] ? '' : 'word', e.parts[x]?.head || x)));
    b.append(el('h3', '', `الفيديو ${i + 1}`), told, btn(name, async x => { if (!await copy(t)) return; x.textContent = 'انسخ ✓ الصقه بفلو'; x.classList.add('did'); setTimeout(() => { x.textContent = name; }, 4000); }, 'btn'), d); return b; }));
  const weak = NEWS.filter(n => !['ok', 'fixed'].includes(e.parts[n].check?.verdict)); $('flowhint').textContent = `بفلو: مقاس 9:16، طول 15 ثانية. وابدأ الثاني بآخر صورة من الأول.${weak.length ? ` انتبه: ${weak.map(n => NAMES[n]).join(' و')} دليله ناقص.` : ''}`;
}
$('full').ontoggle = () => { const e = cur(); if (e && film && !$('watch').hidden && $('full').open) film.set(e, D.show); else film?.pause(); }; // a hidden film has no width to fit

/* one edition */
const lockShots = () => (!cur()?.ok?.news ? 'اعتمد الأخبار أول.' : !D.show.refs.slab.image || !D.show.refs.look.image ? 'اعمل القطعة البيضا والمكان أول.' : '');
const WHY = { credit: 'باب Vercel بده رصيد قبل ما يرد. ما انخصم إشي.', door: 'باب Vercel ما فتح للغرفة. ما انخصم إشي.', busy: 'الموديل مشغول. جرّب بعد دقيقة.', slow: 'طوّل وما خلص. جرّب كمان مرة.', answer: 'رجع جواب ناقص، فما كتبته على البطاقة. جرّب كمان مرة.' };
async function crew(job, b, note) { if (muted(DOES[job])) return toast(muted(DOES[job])); b.disabled = true; const d = await call('/lines/api/crew', { id: D.cur, job, note }).catch(() => ({})); if (!d.good && d.status !== 409) { b.disabled = false; return toast('ما انبعت الطلب. جرّب كمان مرة.'); } await load(); }
function nextStep(e) {
  const s = stage(e), say = (b, p, ...x) => [el('b', '', b), p && el('p', '', p), ...x].filter(Boolean), short = n => e.parts[n].head || NAMES[n];
  const failed = e.job?.state === 'failed' ? [el('p', 'bad', `${e.job.who}: ${WHY[e.job.why] || WHY.answer}`)] : [];
  if (s === 'working') return say(`${e.job.who} ${{ news: 'عم بيدوّر على الأخبار', check: 'عم بيفحص كل خبر', design: 'عم بيصمّم الفكرة' }[e.job.what]}…`, 'بتقدر تسكّر الصفحة. الشغل بينزل على البطاقة لحاله.');
  if (s === 'news') return say('الأخبار الأربعة', 'Grok بيدوّر، وبعدها Claude بيفحص.', ...failed, btn('اطلب الأخبار من Grok', b => crew('news', b)));
  if (s === 'check') return say('الأخبار وصلت. لسه مش مفحوصة.', 'Claude بيفتح كل مصدر، وبيكتب المشهد والحركة.', ...failed, btn('خلّي Claude يفحص', b => crew('check', b)));
  if (s === 'gate1') { const weak = NEWS.filter(n => e.parts[n].check?.verdict !== 'ok' && e.parts[n].check?.verdict !== 'fixed'); return say('الأخبار بتستناك', weak.length ? `انتبه لـ ${weak.map(n => NAMES[n]).join(' و')}: دليله مش كامل. افتحه قبل ما تعتمد.` : 'كلها مفحوصة. اقراها واعتمد.', ...failed, btn('اعتمد الأخبار', async b => { b.disabled = true; if (await save({ op: 'ok', gate: 'news' })) toast('معتمد. هلقيت الصور واللقطات.'); }), btn('خلّي Claude يفحص من جديد', b => crew('check', b))); }
  if (s === 'shots') { const l = ['slab', 'look'].find(k => !D.show.refs[k].image); if (l) return say(`الجاي: ${LOOKS[l].name}`, 'صورة وحدة بتثبّت الشكل بكل الحلقات.', btn('افتحها', () => openSheet(l))); const n = NEWS.find(x => !e.parts[x].clip); return say(`الجاي: لقطة ${NAMES[n]}`, short(n), btn('افتح البطاقة', () => openSheet(n))); }
  if (s === 'design') return say('الجاي: تصميم الفكرة', 'GPT بيرسمها بالكود، ثلاثين ثانية.', ...failed, btn('خلّي GPT يصمّم', b => crew('design', b)));
  if (s === 'gate2') return say('الحلقة بتستناك', 'شغّلها من أولها لآخرها، وبعدها اعتمد.', ...failed, btn('اعتمد الحلقة', async b => { b.disabled = true; if (await save({ op: 'ok', gate: 'final' })) { toast('الحلقة معتمدة.'); const w = document.querySelector('.watch'); w.classList.add('won'); setTimeout(() => w.classList.remove('won'), 2700); film.seek(0); film.play(); $('film').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); } }));
  return say('الحلقة معتمدة', 'ناقصها الصوت والموسيقى والتركيب بملف واحد. هدول لسه بينعملوا برّا الغرفة.');
}
function partRow(e, n) {
  const p = e.parts[n], v0 = visual(p), b = el('button', `item ${v0 ? '' : 'bare'}`), s = el('span', 'shot'), t = el('span'), h = el('b', '', p.head || NAMES[n]); b.type = 'button'; if (p.head) h.dir = 'ltr';
  s.append(v0 || el('span', '', n.slice(1))); const w = el('span', 'what', p.say || 'Grok بيجيبه'); if (p.say) w.dir = 'ltr'; t.append(h, w);
  const v = p.check?.verdict, m = p.ask ? ['عم تنعمل', 'on'] : p.clip ? ['لقطة جاهزة', 'done'] : p.image ? ['صورة جاهزة', ''] : v === 'ok' || v === 'fixed' ? ['مفحوص', 'yes'] : v ? ['دليل ناقص', ''] : p.head ? ['مش مفحوص', ''] : ['فاضي', ''];
  t.className = 'txt'; t.append(el('span', `mark2 ${m[1]}`, m[0])); b.append(s, t); b.onclick = () => openSheet(n); return b;
}
// The picture track shows the film itself: one frame for each part, one for each beat of the idea.
const strip = (e, id) => (id === 'how' ? e.how.beats.map(b => still(e, 37.8 + b.t)) : [visual(id === 'intro' ? D.show.intro : e.parts[id], 640)].filter(Boolean));
let drawn = '';
function edition(e) {
  const mark = JSON.stringify([e, D.show, D.door]); film ||= (() => { const f = new Film($('film'), tickUi); $('film').onclick = () => (f.playing ? f.pause() : f.play()); return f; })();
  flow(e); music(e); if (mark === drawn) return; const same = drawn && film.e?.id === e.id; drawn = mark;
  $('watch').hidden = !real(e) && !e.how.html;
  film.set(e, D.show); if (!same) { film.pause(); const n = NEWS.find(k => e.parts[k].clip || e.parts[k].image); film.seek(n ? SLOTS.find(x => x.id === n).from + 2.5 : 3.6); } // open on a real shot when there is one
  $('lanes').replaceChildren(...tracks(e, D.show).map(([k, name, blocks]) => { const r = el('div', `track t-${k}`), l = el('div', 'lane'); l.append(...blocks.map(x => { const i = el('i', x.have ? 'have' : ''); if (k === 'pic') i.append(...strip(e, x.id)); i.style.left = `${x.from / LENGTH * 100}%`; i.style.width = `calc(${(x.to - x.from) / LENGTH * 100}% - 2px)`; return i; })); r.append(el('b', '', name), l); return r; }));
  $('line').replaceChildren(...SLOTS.map(s => { const b = el('button'); b.type = 'button'; b.style.flex = `${s.to - s.from} 1 0`; b.dataset.id = s.id; b.setAttribute('aria-label', `${NAMES[s.id]}، من ${clock(s.from)}`); b.onclick = x => { if (!x.detail) { x.stopPropagation(); film.seek(s.from); } }; return b; })); tickUi(film);
  $('next').replaceChildren(steps(e), ...nextStep(e)); $('next').querySelector('.btn')?.classList.add('glow'); $('parts').replaceChildren(...NEWS.map(n => partRow(e, n)));
  const box = el('div', 'box'), big = el('b', 'big', e.how.title), ol = el('ol'); big.dir = ol.dir = 'ltr'; ol.append(...e.how.beats.slice(1, -1).map(b => el('li', '', b.show))); box.append(big, ol);
  const acts = el('div', 'acts'); if (!$('watch').hidden) acts.append(btn('شوفها', () => { film.seek(36); film.play(); $('film').scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 'btn soft')); acts.append(btn('بدّل الفكرة', ideas, 'btn soft')); if (e.how.html && e.job?.state !== 'working') acts.append(btn('عدّل التصميم', again, 'btn soft')); box.append(acts); $('how').replaceChildren(box);
  if (e.ok.final) { const o = el('div', 'box'), pre = el('pre', '', caption(e)); pre.dir = 'ltr'; const a = el('div', 'acts'); a.append(btn('انسخ النص', async () => { try { await navigator.clipboard.writeText(caption(e)); toast('انسخ'); } catch { toast('ما قدرت أنسخ.'); } }, 'btn')); o.append(pre, a, el('p', 'quiet', 'وقت النشر شغّل علامة AI على إنستغرام وتيك توك ويوتيوب.')); $('out').replaceChildren(o); }
  else $('out').replaceChildren(el('p', 'quiet', 'النص بيجهز لحاله بعد «اعتمد الحلقة». النشر المباشر لسه مش موصول.'));
  $('log').replaceChildren(...(e.log || []).slice().reverse().slice(0, 8).map(l => { const li = el('li'); li.append(el('span', '', `${l.who}: ${l.what}`), el('time', '', new Date(l.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))); return li; }));
}
function tickUi(f) { $('film').classList.toggle('playing', f.playing); $('film').setAttribute('aria-label', f.playing ? 'وقّف' : 'شغّل الحلقة'); $('now').textContent = clock(f.t); $('needle').style.left = `${f.t / LENGTH * 100}%`; $('which').textContent = NAMES[slotAt(f.t).id]; }
// The needle follows the finger across all five tracks.
const scrub = x => { const r = $('line').getBoundingClientRect(); film.seek((x.clientX - r.left) / r.width * LENGTH); };
$('tracks').onpointerdown = x => { if (x.pointerType === 'mouse' && x.button) return; $('tracks').setPointerCapture(x.pointerId); scrub(x); $('tracks').onpointermove = scrub; };
for (const n of ['pointerup', 'pointercancel']) $('tracks').addEventListener(n, () => { $('tracks').onpointermove = null; });

/* music, from the owner's own Suno */
async function sound(body) { const d = await call('/lines/api/sound', body && { id: D.cur, ...body }).catch(() => ({})); if (d.status === 401) D.suno = false; else if (d.good) D.suno = true; const e = cur(); if (d.songs && e) { e.songs = d.songs; if (d.music) e.music = d.music; } return d; }
let musicMark = '';
function music(e) {
  const mark = JSON.stringify([e.id, e.songs, e.music, D.suno, D.show.off?.suno]); if (mark === musicMark) return; musicMark = mark; const box = el('div', 'box');
  if (D.suno === false) { const a = el('a', 'btn', 'اوصل سونو'); a.href = '/lines/api/sunoin'; a.style.width = '100%'; box.append(el('p', 'quiet', 'سجّل دخول مرة وحدة. الأغاني بتنعمل بحسابك وبتضل بمكتبتك.'), a); box.style.display = 'grid'; box.style.gap = '14px'; return $('music').replaceChildren(box); }
  const l = el('label', 'fieldrow'), t = el('textarea'); t.value = e.musicPrompt || MUSIC; t.maxLength = 3000; t.rows = 5; l.append(el('span', '', 'وصف الموسيقى'), t);
  const b = btn('اطلبها من Suno', async () => { if (muted('suno')) return toast(muted('suno')); if (!b.dataset.sure) { b.dataset.sure = crypto.randomUUID(); b.replaceChildren('دوس ', el('small', '', 'أغنيتين من رصيد سونو')); return; } b.disabled = true; const d = await sound({ op: 'make', prompt: t.value, press: b.dataset.sure }); b.disabled = false; if (d.good) { toast('سونو بلّش. دقيقة أو ثنتين.'); render(); plan(8000); } else if (d.status === 401) render(); else toast(d.said ? `سونو رفض: ${d.said}` : 'ما وصل رد. اكبس كمان مرة، ما بتنحسب مرتين.'); }); b.style.width = '100%';
  box.append(l, b);
  for (const s of e.songs || []) { const r = el('div', 'song'), h = el('b', '', s.title); h.dir = 'ltr'; r.append(h); if (s.state === 'working') r.append(el('span', 'mark2 on', 'عم تنعمل')); else if (s.state === 'failed') r.append(el('span', 'mark2', 'ما زبطت')); else { const a = el('a', 'btn soft', 'اسمعها'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; r.append(a, e.music?.id === s.id ? el('span', 'mark2 done', 'المختارة') : btn('اختارها', async x => { x.disabled = true; if ((await sound({ op: 'choose', song: s.id })).good) await load(); else x.disabled = false; }, 'btn soft')); } box.append(r); }
  $('music').replaceChildren(box);
}

/* sheets */
function openSheet(k) { sheet = k; redraw(); if (!$('sheet').open) { film?.pause(); $('sheet').showModal(); } $('sheet').scrollTop = 0; }
function redraw() {
  if (!sheet) return; const body = $('sheetbody'), keep = $('sheet').scrollTop;
  if (['ideas', 'again', 'inspect'].includes(sheet)) return;
  const look = LOOKS[sheet], e = cur(), p = look ? (sheet === 'intro' ? D.show.intro : D.show.refs[sheet]) : e?.parts[sheet]; if (!p) return $('sheet').close();
  $('sheetname').textContent = look ? look.name : NAMES[sheet]; const out = [], inputs = {};
  const field = (key, name, val, big) => { const l = el('label', 'fieldrow'), i = el(big ? 'textarea' : 'input'); l.append(el('span', '', name), i); i.value = val || ''; inputs[key] = i; return l; };
  const tile = (kind, name, prompt, lock) => { const m = el('div', 'make'), s = el('span', 'shot'), pic = visual({ [kind]: p[kind] }); s.append(...(pic ? [pic] : stand(p.ask?.kind === kind))); if (p[kind] && kind === 'clip') { const v = s.querySelector('video'); v.controls = true; } m.append(el('h3', '', name)); if (pic || p.ask?.kind === kind) m.append(s); if (p.ask?.kind === kind) { if (Date.now() - p.ask.at > 9e5) m.append(btn('شيل الانتظار', async () => { await save({ ...(look ? { op: 'show' } : { op: 'part' }), part: sheet, set: { ask: null } }); redraw(); }, 'btn soft')); } else m.append(maker(kind, sheet, prompt, () => p, lock)); return m; };
  if (look) {
    const kind = sheet === 'intro' ? 'clip' : 'image', mk = el('div', 'makes');
    mk.append(tile(kind, sheet === 'intro' ? 'اللقطة' : 'الصورة', () => inputs.prompt.value.trim(), () => (!inputs.prompt.value.trim() ? 'الوصف فاضي.' : sheet === 'intro' && (!D.show.refs.slab.image || !D.show.refs.look.image) ? 'اعمل القطعة البيضا والمكان أول.' : ''))); out.push(mk, field('prompt', 'الوصف', p[`${kind}Prompt`] || look.prompt, true)); inputs.prompt.rows = 12;
    out.push(stick(async () => save({ op: 'show', part: sheet, set: { [`${kind}Prompt`]: inputs.prompt.value } }), 'احفظ الوصف'));
  } else {
    if (p.check || p.link) { const pr = el('div', 'proof'), v = p.check?.verdict; pr.append(el('b', '', v === 'ok' ? 'مؤكد' : v === 'fixed' ? 'مؤكد بعد تصليح' : v === 'weak' ? 'دليل ناقص' : 'لسه مش مفحوص'), p.check?.why || ''); if (p.link) { const a = el('a', '', 'افتح المصدر'); a.href = p.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.display = 'block'; pr.append(a); } out.push(pr); }
    const w = el('div', 'makes'); w.append(tile('image', 'الصورة', () => imagePrompt(e.parts[sheet]), lockShots), tile('clip', 'اللقطة', () => clipPrompt(sheet, e.parts[sheet]), lockShots)); if (ready(p)) out.push(w);
    out.push(field('head', 'العنوان على الشاشة', p.head), field('fact', 'المعلومة الذهبية', p.fact), field('tryit', 'وين يجرّبها', p.tryit), field('say', 'جملة الصوت', p.say, true));
    const more = (name, ...f) => { const d = el('details'); d.append(el('summary', '', name), ...f); return d; };
    out.push(more('المصدر والتاريخ', field('source', 'المصدر', p.source), field('date', 'التاريخ', p.date), field('link', 'الرابط', p.link)), more('الإخراج', field('scene', 'المشهد', p.scene, true), field('event', 'الحدث', p.event, true), field('camera', 'الكاميرا', p.camera, true), field('sound', 'الصوت', p.sound)));
    out.push(stick(async () => { const set = Object.fromEntries(Object.entries(inputs).filter(([k, i]) => i.value.trim() !== (p[k] || '')).map(([k, i]) => [k, i.value])); if (!Object.keys(set).length) return true; const was = e.ok.news; const r = await save({ op: 'part', part: sheet, set }); if (r && was && Object.keys(set).some(k => FACTS.includes(k))) toast('انحفظ. الأخبار بدها «اعتمد» من جديد.'); return r; }, 'احفظ'));
  }
  body.replaceChildren(...out); $('sheet').scrollTop = keep;
}
const stick = (fn, name) => { const s = el('div', 'stick'); s.append(btn(name, async b => { b.disabled = true; const r = await fn(); b.disabled = false; if (r) { if (!$('toast').classList.contains('on')) toast('انحفظ'); redraw(); } })); return s; };
function ideas() { sheet = 'ideas'; $('sheetname').textContent = 'اختار فكرة'; $('sheetbody').replaceChildren(...IDEAS.map(i => { const b = el('button', 'item'), t = el('span'), h = el('b', '', i.title), w = el('span', 'what', i.beats[0].say); b.type = 'button'; b.style.gridTemplateColumns = '1fr'; h.dir = w.dir = 'ltr'; t.append(h, w); b.append(t); b.onclick = async () => { if (cur().how.html && !confirm('تبديل الفكرة بيشيل التصميم الحالي. أكمّل؟')) return; if (await save({ op: 'idea', idea: i.id })) $('sheet').close(); }; return b; })); $('sheet').showModal(); }
function again() { sheet = 'again'; $('sheetname').textContent = 'عدّل التصميم'; const l = el('label', 'fieldrow'), i = el('textarea'); i.dir = 'auto'; i.maxLength = 600; l.append(el('span', '', 'شو بدك يتغيّر؟'), i); $('sheetbody').replaceChildren(l, btn('ابعتها لـ GPT', async b => { if (!i.value.trim()) return toast('اكتب شو بدك يتغيّر.'); await crew('design', b, i.value); $('sheet').close(); })); $('sheet').showModal(); }

// Measures every clip for real, then lists what passed and what did not.
const lengthOf = url => new Promise(r => { const v = el('video'), t = setTimeout(() => r(0), 9000), end = x => { clearTimeout(t); r(x); }; v.preload = 'metadata'; v.onloadedmetadata = () => end(v.duration); v.onerror = () => end(0); v.src = url; });
async function test() {
  const e = cur(), urls = NEWS.map(n => e.parts[n].clip?.url).filter(Boolean); sheet = 'inspect'; $('sheetname').textContent = 'فحص الحلقة'; $('sheetbody').replaceChildren(el('p', 'quiet', 'بفتح كل لقطة وبقيسها…')); film?.pause(); $('sheet').showModal();
  const lengths = Object.fromEntries(await Promise.all(urls.map(async u => [u, await lengthOf(u)]))); if (sheet !== 'inspect') return;
  const list = inspect(e, D.show, lengths); for (const u of urls) if (!lengths[u]) list.unshift({ state: 'bad', text: `${NAMES[NEWS.find(n => e.parts[n].clip?.url === u)]}: ملف اللقطة ما فتح`, go: NEWS.find(n => e.parts[n].clip?.url === u) });
  const bad = list.filter(x => x.state === 'bad').length, look = list.filter(x => x.state === 'look').length, head = el('p', 'sum', bad ? `ناقصها ${bad}. وفي ${look} بدها عينك.` : `ولا نقص. في ${look} بدها عينك.`), ul = el('ul', 'inspect');
  for (const st of ['bad', 'look', 'ok']) for (const x of list.filter(i => i.state === st)) { const li = el('li', st), t = el('span', '', x.text); li.append(el('b', '', { bad: 'ناقص', look: 'شوفها', ok: 'تمام' }[st]), t); if (x.go && st !== 'ok') li.append(btn('افتح', () => openSheet(x.go), 'btn soft')); ul.append(li); }
  $('sheetbody').replaceChildren(head, ul, el('p', 'quiet', 'هاد بيفحص الأرقام والنواقص. جمال اللقطة وغلط الأيدي أو الحروف بدهم عينك إنت.'));
}

/* loading */
function render() {
  if (!D.show) return; $('wait').hidden = true; const e = cur(); $('desk').hidden = !!e; $('edition').hidden = !e; $('menu').hidden = !e;
  $('title').textContent = e ? `Episode ${e.n}` : 'Light Lines'; $('back').href = e ? '#' : '/'; if (e) edition(e); else { film?.pause(); desk(); }
}
async function load() {
  try { const d = await call('/lines/api/lines'); if (!d.good) throw 0; D.list = d.editions; D.show = d.show; render(); await collect(); const e = cur(); if (e?.songs?.some(x => x.state === 'working') && D.suno !== false) { await sound({ op: 'check' }); render(); } } catch { if (!D.show) { $('wait').textContent = 'الغرفة ما فتحت. حدّث الصفحة.'; } }
  plan();
}
function plan(ms) { clearTimeout(timer); if (document.hidden) return; if (ms || waiting().length || cur()?.songs?.some(x => x.state === 'working') || D.list.some(e => e.job?.state === 'working')) timer = setTimeout(load, ms || 6000); }
const route = () => { const id = location.hash.slice(1); D.cur = D.list.some(e => e.id === id) ? id : null; render(); scrollTo(0, 0); };
addEventListener('hashchange', route); document.addEventListener('visibilitychange', () => { if (document.hidden) { film?.pause(); } else { load(); if (D.hf === false) feed('image').then(render); if (D.suno === false) sound().then(render); } plan(); });
for (const d of document.querySelectorAll('dialog')) { d.addEventListener('close', () => { if (d.id === 'sheet') { sheet = null; $('sheetbody').replaceChildren(); } else { pickFor = null; $('picks').replaceChildren(); } document.body.style.overflow = document.querySelector('dialog[open]') ? 'hidden' : ''; }); d.querySelector('[data-close]').onclick = () => d.close(); }
for (const b of document.querySelectorAll('[data-new]')) b.onclick = async () => { b.disabled = true; const n = new Date(), day = `${n.getFullYear()}${String(n.getMonth() + 1).padStart(2, '0')}${String(n.getDate()).padStart(2, '0')}`, d = await save({ op: 'new', slot: b.dataset.new, day }); b.disabled = false; if (d) location.hash = d.edition.id; };
$('check').onclick = () => test();
$('menu').onclick = async () => { const e = cur(); if (!e || !confirm(`بتحذف Episode ${e.n}؟ الصور واللقطات بتضل بهيغسفيلد.`)) return; const d = await call('/lines/api/lines', { op: 'delete', id: e.id }).catch(() => ({})); if (!d.good) return toast('ما انحذفت.'); D.list = D.list.filter(x => x !== e); location.hash = ''; };
await load(); route();
call('/lines/api/crew').then(d => { D.door = d.good ? d : { door: 'shut' }; render(); }).catch(() => {}); feed('image').then(render); sound().then(render);
const came = new URLSearchParams(location.search).get('suno'); if (came) { history.replaceState(null, '', '/lines' + location.hash); toast(came === 'yes' ? 'سونو موصول.' : 'سونو ما وصل. جرّب كمان مرة.'); }
