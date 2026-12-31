// Turns what the page sent into the exact Higgsfield request, or says what is wrong with it.
import { COPIES, MODELS, TOOLS, keptWords, lookWords } from '../public/catalog.js';
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export class Bad extends Error {}

export function toRequest(b) {
  const need = (ok, why) => { if (!ok) throw new Bad(why); };
  const tool = Object.hasOwn(TOOLS, b.tool) ? TOOLS[b.tool] : null; need(tool, 'tool');
  need(tool.models.includes(b.model), 'model'); const m = MODELS[b.model];
  const ids = v => { const a = Array.isArray(v) ? v : []; need(a.every(i => ID.test(i)), 'media'); return a; };
  const frames = ids(b.frames), refs = ids(b.refs), clip = ids(b.clip);
  need(frames.length <= (tool.frames || 0) && refs.length <= m.refs && !(frames.length && refs.length), 'media');
  need(tool.clip ? clip.length === 1 && !frames.length && !refs.length : !clip.length, 'clip');
  const text = typeof b.prompt === 'string' ? b.prompt.trim() : '', words = lookWords(b.look);
  need(text.length <= 4000, 'long'); need(text || (tool.clip && words.length), 'prompt');
  need(m.res.includes(b.res), 'res');

  const count = b.count ?? 1; need(Number.isInteger(count) && count >= 1 && count <= COPIES, 'count');

  const p = { model: b.model, resolution: b.res, use_unlim: false };
  const look = words.length ? `Camera and light: ${words.join(', ')}.` : '';
  const kept = keptWords(b.look);
  if (b.tool === 'camera') p.prompt = ['Reshoot this exact clip with a new camera. Keep the same people, faces, wardrobe, place, action and timing.', look, kept.length && `Keep the original ${kept.join(', ')}.`, text].filter(Boolean).join('\n');
  else p.prompt = [text || 'Continue the shot naturally.', look].filter(Boolean).join('\n');
  const as = (list, role) => list.map(value => ({ value, role }));
  p.medias = [...as(frames.slice(0, 1), 'start_image'), ...as(frames.slice(1), 'end_image'), ...as(refs, 'image_references'), ...as(clip, 'video_references')];
  if (!p.medias.length) delete p.medias;

  if (m.kind === 'video') {
    if (b.tool !== 'camera') { need(Number.isInteger(b.sec) && b.sec >= m.sec[0] && b.sec <= m.sec[1], 'sec'); p.duration = b.sec; }
    if (m.audio) p.generate_audio = b.audio === true;
    if (m.edits) p.mode = b.tool === 'camera' ? 'video_edit' : b.tool === 'extend' ? 'video_extension' : p.medias ? 'omni_reference' : 't2v';
    if (m.omni) { need(!(refs.length || frames.length > 1) || b.sec <= m.refSec, 'sec'); p.mode = refs.length ? 'reference-to-video' : frames.length ? 'image-to-video' : 'text-to-video'; }
    if (b.tool === 'extend') p.extension_mode = 'forward';
    // Kling wants every reference named inside the prompt.
    if (b.model === 'kling_4_5_preview' && refs.length && !/<<<image_\d+>>>/.test(p.prompt)) p.prompt += `\nReferences: ${refs.map((_, i) => `<<<image_${i + 1}>>>`).join(', ')}.`;
  } else p.use_case = 'film_story';
  if (!tool.clip) { need(m.ratios.includes(b.ratio), 'ratio'); p.aspect_ratio = b.ratio; }
  if (count > 1) p.count = count; // the price Higgsfield gives is for all of them together
  return { kind: m.kind, params: p };
}
