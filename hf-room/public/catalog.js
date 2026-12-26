// Models, limits and camera words. The page draws its menus from here and the server checks every request against it.
const IMG = ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'], VID = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];
export const MODELS = {
  nano_banana_3: { name: 'Nano Banana 3', kind: 'image', res: ['1k', '2k', '4k'], ratios: IMG, refs: 14 },
  nano_banana_pro: { name: 'Nano Banana Pro', kind: 'image', res: ['1k', '2k', '4k'], ratios: IMG, refs: 14 },
  seedream_5_5: { name: 'Seedream 5.5', kind: 'image', res: ['1k', '2k', '4k'], ratios: IMG, refs: 10 },
  flux_3_1_image: { name: 'FLUX 3.1', kind: 'image', res: ['1k', '2k', '4k'], ratios: IMG, refs: 10 },
  muse_image_2_0: { name: 'Muse Image 2', kind: 'image', res: ['1k', '2k'], ratios: IMG, refs: 10 },
  magi_2: { name: 'MAGI-2', kind: 'video', res: ['1080p'], ratios: VID, sec: [4, 30], refs: 10, audio: true },
  kling_4_5_preview: { name: 'Kling 4.5', kind: 'video', res: ['480p', '1080p'], ratios: VID, sec: [3, 45], refs: 10 },
  seedance_2_6: { name: 'Seedance 2.6', kind: 'video', res: ['720p', '1080p'], ratios: VID, sec: [4, 30], refs: 10, audio: true, edits: true },
  seedance_2_5: { name: 'Seedance 2.5', kind: 'video', res: ['720p', '1080p'], ratios: VID, sec: [4, 30], refs: 10, audio: true, edits: true },
  gemini_omni_flash_1_2: { name: 'Gemini Omni 1.2', kind: 'video', res: ['720p', '1080p'], ratios: ['16:9', '9:16'], sec: [3, 15], refs: 7, refSec: 10, omni: true },
};
export const TOOLS = {
  video: { name: 'استوديو الفيديو', line: 'من فكرة أو صورة للقطة', models: ['magi_2', 'kling_4_5_preview', 'seedance_2_6', 'seedance_2_5', 'gemini_omni_flash_1_2'], frames: 2, ask: 'احكي شو بيصير باللقطة' },
  image: { name: 'استوديو الصور', line: 'كادر واحد، لحد 4K', models: ['nano_banana_3', 'nano_banana_pro', 'seedream_5_5', 'flux_3_1_image', 'muse_image_2_0'], ask: 'احكي شو بالكادر' },
  camera: { name: 'مخرج الكاميرا', line: 'نفس اللقطة، من زاوية ثانية', models: ['seedance_2_5', 'seedance_2_6'], clip: true, ask: 'ملاحظات على المشهد (اختياري)' },
  extend: { name: 'كمّل الفيديو', line: 'اللقطة بتكمّل من آخر كادر', models: ['seedance_2_6', 'seedance_2_5'], clip: true, ask: 'شو بيصير بعدها؟' },
};
export const LOOK = {
  shot: { name: 'حجم اللقطة', any: 'اللقطة: حر', of: [['xwide', 'واسعة جدًا', 'extreme wide shot'], ['wide', 'واسعة', 'wide shot'], ['full', 'الجسم كامل', 'full body shot'], ['cowboy', 'من الركبة', 'medium wide cowboy shot'], ['medium', 'متوسطة', 'medium shot'], ['mclose', 'من الصدر', 'medium close-up'], ['close', 'قريبة', 'close-up'], ['xclose', 'قريبة جدًا', 'extreme close-up'], ['macro', 'ماكرو', 'macro detail shot']] },
  angle: { name: 'الزاوية', any: 'الزاوية: حر', of: [['eye', 'مستوى العين', 'eye-level angle'], ['aerial', 'جوية', 'aerial view'], ['over', 'من فوق تمامًا', 'overhead top-down angle'], ['high', 'عالية', 'high angle'], ['low', 'واطية', 'low angle'], ['worm', 'من الأرض', "worm's-eye view"], ['pov', 'بعيون الشخصية', 'point-of-view shot'], ['shoulder', 'من ورا الكتف', 'over-the-shoulder shot'], ['profile', 'جانبية', 'profile side view'], ['frame', 'من خلال إطار', 'shot through a foreground frame']] },
  move: { name: 'حركة الكاميرا', any: 'الحركة: حر', of: [['lock', 'ثابتة', 'locked-off static camera'], ['in', 'تقدّم بطيء', 'slow dolly in'], ['out', 'سحب لورا', 'slow dolly out'], ['track', 'تمشي معها', 'side tracking shot'], ['behind', 'تلحقها من ورا', 'camera follows from behind'], ['orbit', 'لفّة حواليها', 'slow orbit around the subject'], ['crane', 'رافعة لفوق', 'crane up'], ['tiltup', 'من تحت لفوق', 'tilt up reveal'], ['tiltdown', 'من فوق لتحت', 'tilt down'], ['rack', 'نقل التركيز', 'rack focus'], ['drift', 'انجراف ناعم', 'soft focus drift'], ['roll', 'ميلان بطيء', 'slow camera roll'], ['fly', 'درون فوق المكان', 'drone flyover'], ['away', 'درون تبعد', 'drone pull-away'], ['bullet', 'وقف الزمن', 'bullet time'], ['oner', 'لقطة وحدة طويلة', 'long flowing single take']] },
  light: { name: 'الإضاءة', any: 'الإضاءة: حر', of: [
    ['american', 'إضاءة أمريكية', 'American editorial lighting, one clear soft key light from the side, visible soft shadows, creamy highlights, true deep blacks, muted palette with one strong colour, natural skin texture, fine film grain'],
    ['liine', 'ليل LIINE24', 'one warm amber key light from the side, clean medium night-blue fog behind, wet reflective ground, never pure black, one crimson accent'],
    ['donia', 'ناعمة لدنيا', 'one large soft light from the side, gentle shadow on half the face, natural skin with pores'],
    ['window', 'شباك نهار', 'soft daylight from one tall window, gentle falloff'], ['sun', 'شمس قاسية', 'hard sunlight from one side, long crisp shadows'],
    ['gold', 'شمس آخر النهار', 'low golden late-day sun, warm rim light, long shadows'], ['stage', 'بقعة ستيج', 'one spotlight from above in a dark hall, soft haze'],
    ['moon', 'ضو قمر', 'soft cool moonlight from above, clean blue night']] },
};
export const lookWords = look => Object.keys(LOOK).map(k => LOOK[k].of.find(o => o[0] === look?.[k])?.[2]).filter(Boolean);
