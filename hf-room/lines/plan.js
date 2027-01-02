// The shape of one edition. The page and the server both read it from here.
export const LENGTH = 66;
export const SLOTS = [['intro', 0, 6], ['n1', 6, 13.2], ['n2', 13.2, 20.4], ['n3', 20.4, 27.6], ['n4', 27.6, 36], ['how', 36, 66]].map(([id, from, to]) => ({ id, from, to }));
export const NEWS = ['n1', 'n2', 'n3', 'n4'];
export const seconds = id => ({ intro: 6, n4: 10 }[id] || 8); // what the video model is asked for; the cut is shorter
export const TEXT = { head: 60, fact: 40, tryit: 80, source: 60, link: 400, date: 40, say: 200, scene: 400, event: 500, sound: 200, camera: 300, imagePrompt: 3000, clipPrompt: 3800 };
// These reach the screen or the voice. Changing one after the approval asks for a new approval.
export const FACTS = ['head', 'fact', 'tryit', 'source', 'link', 'date', 'say'];

const ENTRY = {
  n1: 'the narrow gold light shoots in from the lower left and strikes the slab. Silver ripples jump outward on the wet floor.',
  n2: 'a black frame with one thin vertical gold line in the exact center, from top to bottom. The darkness parts at the line like a curtain and reveals the scene.',
  n3: 'brushed silver fills the whole frame, then glides away to the right and reveals the scene.',
  n4: 'soft warm gold fills the whole frame, then sinks back into one narrow light on the slab.',
}, EXIT = {
  n1: 'the gold light gathers into one thin vertical line in the exact center, from the top edge to the bottom edge, while everything else falls to black.',
  n2: 'a smooth sheet of brushed silver glides in from the left, close to the lens, and covers the whole frame.',
  n3: 'the gold light on the slab grows slowly until soft warm gold fills the whole frame.',
  n4: 'the camera moves in until the pure white porcelain fills the whole frame, clean and even, like a blank page.',
};
const PLACE = 'Deep navy night, light fog, fine rain. Silver appears only as polished metal edges and ripples. Gold appears only as light. White porcelain stays pure white. Realistic reflections and weight.';
const OUT = 'No text, letters, numbers, captions, logos, screens or watermarks anywhere. No people, no hands. No sun. No red. No glitter, no floating particles.';
export const ready = p => !!(p?.head && p.say && p.scene && p.event);
export function imagePrompt(p) {
  return p.imagePrompt || `Vertical 9:16, one still frame from a film.\nThe first image is the hero object: keep its exact shape, white gloss and silver edge. The second image gives the place, the fog, the silver and the gold light: take only the mood and materials from it.\nSCENE: ${p.scene}\nMOMENT: ${p.event}\nThe slab stands in the middle third. The top third and the bottom fifth stay dark, calm and empty. 35mm lens, shallow focus on the slab.\n${PLACE}\n${OUT}`;
}
export function clipPrompt(id, p) {
  if (p.clipPrompt) return p.clipPrompt;
  const [settle, leave, end] = id === 'n4' ? ['6.5 to 7.3s', '7.3 to 8.4s', '8.4s'] : ['5.5 to 6.3s', '6.3 to 7.2s', '7.2s'];
  return `Vertical 9:16, ${seconds(id)} seconds, one continuous shot, no cuts.

REFERENCES
The first image is the hero object: keep its exact shape, white gloss and silver edge.
The second image gives the place, the navy night, the fog, the silver and the gold light. Take only the mood and materials from it.${p.image ? '\nThe third image shows the scene at its key moment.' : ''}

SCENE
${p.scene}

FRAME
The slab stands in the middle third of the frame. The top third stays dark, calm and empty. The bottom fifth stays dark and empty. Nothing bright enters these two areas, except during the opening and the closing transition.

ACTION
0.0 to 1.0s: ${ENTRY[id]}
1.0 to ${settle.split(' ')[0]}s: ${p.event}
${settle}: the slab settles, a clean gold edge glowing around it.
${leave}: ${EXIT[id]} This is complete by ${end} and then holds still to the end.

CAMERA
${p.camera} One smooth move, always moving slowly, ending almost still. 35mm lens, shallow focus on the slab.

LIGHT AND MATERIAL
${PLACE}

AUDIO
0.0s: one short bright silver chime, then a deep soft pulse as the opening transition ends.
Then: ${p.sound}, quiet and clear. Soft rain far away.
No dialogue and no voice. No music.

KEEP OUT
${OUT}`;
}
// The short road: two prompts, fifteen seconds each, pasted into Google Flow. Written by hand when the edition has its own; otherwise built from its cards.
export function flowPrompts(e) {
  if (e.flow?.length === 2) return e.flow;
  if (!NEWS.every(n => e.parts[n].head && e.parts[n].say)) return null;
  const card = (n, k) => { const p = e.parts[n]; return `"0${k} ${p.head}". Beside the letters, one gold and silver 3D object shows the idea without words. The text rotates to ${p.fact ? `"${p.fact}"` : 'its second face'}${p.tryit ? ` and below it "${p.tryit}"` : ''}.`; }, say = n => e.parts[n].say;
  return [`15-second vertical 9:16 premium news opener. Huge real 3D gold letters with silver edges on a black mirror floor, warm light rays from above, floating gold dust, flowing gold light ribbons. Fast, elegant camera. Perfect spelling.

0-3s: gold ribbons race in and explode into the 3D title "LIGHT LINES". It spins once and locks with a flash.
3-9s: ribbons sweep it away into ${card('n1', 1)}
9-15s: a ring of gold sparks wipes to ${card('n2', 2)}

Female English voice, soft, elegant, warm, convincing, close to the listener: "This is Light Lines. ${say('n1')} ${say('n2')}"
Powerful original news sting, deep hit on every title, metallic whoosh on every turn. No other text, no subtitles, no logos.`,
  `15-second vertical 9:16, continuing the same premium news show: huge real 3D gold letters with silver edges, black mirror floor, warm light rays, gold dust, flowing gold ribbons, same voice and music. Perfect spelling.

0-6s: gold ribbons sweep in ${card('n3', 3)}
6-12s: a ring of gold sparks wipes to ${card('n4', 4)}
12-15s: all letters break into gold and silver ribbons and form one giant word "HOW?". The camera flies through the O into black.

Same female English voice: "${say('n3')} ${say('n4')} Now, let me show you how."
Deep hit on every title, metallic whoosh on every turn, rising hit into HOW, then silence. No other text, no subtitles, no logos.`];
}
// Five tracks, in the order editors keep them: picture, words, voice, effects, music. Times are seconds of the finished minute.
export function tracks(e, show) {
  const at = id => SLOTS.find(s => s.id === id), a = [], b = [], c = [], d = [];
  const put = (list, from, to, have, id) => list.push({ from, to, have: !!have, id });
  put(a, 0, 6, show?.intro?.clip, 'intro'); put(b, 1.5, 6, true); put(d, 0, 2.5, show?.intro?.clip);
  for (const n of NEWS) { const p = e.parts[n], s = at(n), out = n === 'n4' ? 7.3 : 6.3; put(a, s.from, s.to, p.clip, n); put(b, s.from + 1, s.from + out, p.head); put(c, s.from + 1, s.from + out - .3, p.voice); put(d, s.from, s.to, p.clip); }
  put(a, 36, 66, e.how?.html, 'how'); (e.how?.beats || []).forEach((x, i, l) => { const to = 36 + (l[i + 1]?.t ?? 30) - .3; put(b, 36 + x.t, to, true); put(c, 36 + x.t + .4, to, e.how.voice); });
  return [['pic', 'صورة', a], ['text', 'كتابة', b], ['voice', 'تعليق', c], ['fx', 'مؤثرات', d], ['music', 'موسيقى', [{ from: 0, to: LENGTH, have: !!e.music }]]];
}
// Where an edition stands, and the one thing that comes next.
export function stage(e) {
  if (e.job?.state === 'working') return 'working';
  if (!NEWS.every(n => e.parts[n].head && e.parts[n].say)) return 'news';
  if (!e.ok?.news) return e.checked && NEWS.every(n => ready(e.parts[n])) ? 'gate1' : 'check';
  if (!NEWS.every(n => e.parts[n].clip?.url)) return 'shots';
  if (!e.how?.html) return 'design';
  if (!e.ok?.final) return 'gate2';
  return 'publish';
}
// How many steps still stand between this edition and its last approval.
export const STEPS = ['news', 'check', 'gate1', 'shots', 'design', 'gate2'];
export const left = e => { const s = stage(e), i = STEPS.indexOf(s === 'working' ? e.job.what : s); return i < 0 ? 0 : STEPS.length - i; };
// The crew and what each one is for. A muted member gets no work until the owner turns it back on.
export const CREW = { claude: 'Claude', grok: 'Grok', gpt: 'ChatGPT', muse: 'Meta Muse', omni: 'Gemini Omni', suno: 'Suno' };
export const DOES = { news: 'grok', check: 'claude', design: 'gpt', image: 'muse', clip: 'omni', music: 'suno' };
// Reads the whole edition the way an editor would before it goes out. Each line: passed, broken, or worth a look.
export function inspect(e, show, lengths = {}) {
  const out = [], add = (state, text, go) => out.push({ state, text, go }), name = n => `خبر ${NEWS.indexOf(n) + 1}`, words = t => (t || '').trim().split(/\s+/).filter(Boolean).length;
  for (const n of NEWS) {
    const p = e.parts[n], v = p.check?.verdict, before = out.length;
    if (!p.head || !p.say) { add('bad', `${name(n)}: ناقصه عنوان أو جملة`, n); continue; }
    if (!p.link) add('bad', `${name(n)}: بلا مصدر`, n);
    if (v === 'weak') add('look', `${name(n)}: الدليل ناقص`, n); else if (v === 'edited') add('look', `${name(n)}: تعدّل بعد الفحص`, n); else if (!v) add('bad', `${name(n)}: مش مفحوص`, n);
    if (words(p.head) > 5) add('look', `${name(n)}: العنوان طويل على الشاشة`, n);
    if (words(p.say) > 16) add('bad', `${name(n)}: الجملة أطول من وقتها`, n);
    if (/[\u0600-\u06ff]/.test([p.head, p.fact, p.tryit, p.say, p.source, p.date].join(''))) add('bad', `${name(n)}: فيه عربي، والعرض كله إنجليزي`, n);
    const s = SLOTS.find(x => x.id === n), need = s.to - s.from;
    if (!p.clip) add('bad', `${name(n)}: بلا لقطة`, n); else if (lengths[p.clip.url] && lengths[p.clip.url] < need - .05) add('bad', `${name(n)}: اللقطة ${lengths[p.clip.url].toFixed(1)} ثانية، وبدها ${need.toFixed(1)}`, n);
    if (out.length === before) add('ok', `${name(n)}: مفحوص ولقطته كاملة`, n);
  }
  const heads = NEWS.map(n => (e.parts[n].head || '').toLowerCase()).filter(Boolean); if (new Set(heads).size < heads.length) add('bad', 'في خبر مكرر');
  if (show?.intro?.clip) add('ok', 'المقدمة جاهزة', 'intro'); else add('bad', 'المقدمة بلا لقطة', 'intro');
  if (e.how?.html) add('ok', 'الفكرة مصممة'); else add('bad', 'الفكرة لسه بلا تصميم');
  if (e.music) add('ok', 'الموسيقى مختارة'); else add('bad', 'بلا موسيقى');
  add('look', 'التعليق الصوتي لسه مش بالحلقة');
  return out;
}
export const MUSIC = 'Instrumental signature for a one-minute AI news film, exactly 66 seconds, 100 BPM. 0 to 6s: silence, then one bright silver chime and a deep soft pulse. 6 to 36s: elegant minimal electronic pulse, warm sub bass, light glass percussion, with a small clear accent every 7.2 seconds. 36 to 66s: the pulse opens into calm felt piano and warm strings, hopeful and clean, ending on one resolved note that could lead back to the first chime. Modern, quiet, expensive. Leaves the middle range free for a voice.';
export const caption = e => `${NEWS.map((n, i) => `${i + 1}. ${e.parts[n].head}\n${e.parts[n].tryit}`).join('\n\n')}\n\n${e.how?.title || ''}\n\nMade with AI. Directed by Claude.\n#AI #AInews #AItools #LightLines`;
export const blank = (id, n, slot) => ({ id, n, slot, made: Date.now(), parts: Object.fromEntries(NEWS.map(k => [k, {}])), how: null, ok: {}, log: [] });
