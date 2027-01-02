// Higgsfield's own demo films, used as covers where the owner has no picture of their own yet.
const CDN = 'https://cdn.higgsfield.ai/';
const SET = {
  frozen: ['viral_hub/59c46689-f756-4843-b298-f34b9761187e', 'viral_hub/4bd4d456-d335-42da-b6ca-d0d8b8dffcea'],
  blue: ['viral_hub_preset/429f29f6-8cfb-4a2d-8fde-3f3db4c8c658', 'viral_hub_preset/218629b5-2e80-491d-9728-26f002cde57d'],
  tea: ['marketing-studio-motion-preview/68a696dc-2c2e-43b1-b285-511c8783db1f', 'marketing-studio-motion-preview/eb685bb2-9aa9-42e1-bd9f-3296a5b7eae9'],
  castle: ['viral_hub/1afef4f9-70ec-44ab-b8b3-8ba5c2c286fa', 'viral_hub_preset/edf4cda5-ea89-43c0-a376-53f97d0905b8'],
  self: ['viral_hub/6ef62a07-2609-4693-8225-e6263b76afab', 'viral_hub/495d9e85-0417-47d9-9e0a-722ace805852'],
  slide: ['viral_hub/c129fb83-2014-4a37-a3f8-6c7dfeab0254', 'viral_hub/05201733-c72f-43ed-8393-8b8cea28b8ce'],
  cutout: ['viral_hub/a64711ac-93b8-46ee-a9ce-37ee5c18e148', 'viral_hub/b5c90864-c3c5-4b14-87a0-3739250fd00b'],
  arch: ['viral_hub/0cc7ac70-a981-406b-aac6-1d9fcc06e218', 'viral_hub/13b4a006-8897-46d0-a00a-bcf3a4851c0d'],
};
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function film(name) {
  const [v, p] = SET[name], f = document.createElement('video');
  f.muted = f.loop = f.playsInline = true; f.setAttribute('muted', ''); f.preload = 'none'; f.tabIndex = -1; f.disableRemotePlayback = true;
  f.poster = `${CDN}${p}.webp`; f.dataset.src = `${CDN}${v}.mp4`; return f;
}
export const roll = f => { if (calm) return; if (!f.src) f.src = f.dataset.src; f.play().catch(() => {}); };
// A cover moves only while it is on the screen.
const watch = new IntersectionObserver(l => { for (const { target: f, isIntersecting: on } of l) on ? roll(f) : f.pause(); }, { threshold: .4 });
export const cover = name => { const f = film(name); watch.observe(f); return f; };
