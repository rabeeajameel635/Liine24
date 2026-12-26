// Dresses the existing clips page in the same hand as the front page. The page itself (lock, library, player) stays as it is.
//   node site/videos.mjs path/to/videos.html
import { readFile, writeFile } from 'node:fs/promises';
const NAV = `<nav class="tabs" aria-label="الصفحات"><a href="/">اللوحة</a><a class="on" href="/videos" aria-current="page">كليب</a><a href="/higgs">هيقس</a><a href="/lines" dir="ltr">Light Lines</a></nav>`;
const STYLE = `<style>
@font-face{font-family:Plex;font-weight:400;font-display:swap;src:url(/higgs/fonts/plex-arabic-400.woff2) format("woff2");unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:Plex;font-weight:400;font-display:swap;src:url(/higgs/fonts/plex-latin-400.woff2) format("woff2");unicode-range:U+0000-00FF,U+2000-200B,U+2010-206F}
@font-face{font-family:Plex;font-weight:500;font-display:swap;src:url(/higgs/fonts/plex-arabic-500.woff2) format("woff2");unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:Plex;font-weight:500;font-display:swap;src:url(/higgs/fonts/plex-latin-500.woff2) format("woff2");unicode-range:U+0000-00FF,U+2000-200B,U+2010-206F}
/* One hand with the front page and the rooms */
:root{--ink:#23272e;--mute:#5c636e}
body,.more{font-family:Plex,-apple-system,"SF Arabic","Segoe UI",Tahoma,sans-serif}
.top h1{font-size:34px;font-weight:500;letter-spacing:0}.sec h2,.mh{font-weight:500}.sec h2{font-size:27px}
.sz,.pill{background:#f4f4f3;box-shadow:none;font-weight:500;font-size:16px;padding:9px 16px}.sortb{color:var(--ink);font-weight:500;font-size:16px}
.seg{background:#f4f4f3}.seg button{font-weight:500;font-size:16px}.seg button.on{background:var(--ink);color:#fff;box-shadow:none}
.fold{border:0;box-shadow:none;background:#f4f4f3;border-radius:22px;align-content:center;min-height:92px}.fold i{display:none}.fold b{font-weight:500;font-size:18px}.fold span{font-size:15px}.fold.add{font-size:16px;font-weight:500}
.card{border-radius:26px;box-shadow:none!important;border:0}.card:not(.sq){background:#f4f4f3!important}.card .t{font-weight:500}.card .k,.card .act,.card .go{font-weight:500}
.card.tall .txt,.card .txt{margin:0!important;background:#f4f4f3!important;-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0}.card.sq .txt{background:var(--cb)!important}.card .act,.card .mini{background:#fff}.card .act.go{background:var(--ink)}.card.sq .act,.card.sq .mini{background:rgba(255,255,255,.18)}.card.sq .act.go{background:#fff}
.tabs{gap:2px;padding:5px;background:rgba(255,255,255,.94);box-shadow:0 0 0 1px rgba(20,25,35,.06),0 14px 34px -10px rgba(14,24,40,.32)}
.tabs a{min-width:0;height:50px;padding:0 16px;font-size:17px;font-weight:400;white-space:nowrap;color:var(--mute)}.tabs a.on{background:#efefee;color:var(--ink);font-weight:500;box-shadow:none}
@media(max-width:359px){.tabs a{padding:0 11px;font-size:16px}}
</style>`;
const file = process.argv[2], page = await readFile(file, 'utf8'), old = /<nav class="tabs".*?<\/nav>/;
if (!old.test(page) || !page.includes('</head>')) throw new Error('The clips page has changed: nothing was written');
await writeFile(file, page.replace(old, () => NAV).replace('</head>', () => `${STYLE}\n</head>`));
