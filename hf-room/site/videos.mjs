// Dresses the existing clips page in the same hand as the front page. The page itself (lock, library, player) stays as it is.
//   node site/videos.mjs path/to/videos.html
import { readFile, writeFile } from 'node:fs/promises';
const NAV = `<nav class="dock" aria-label="الصفحات"><a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 3h3.6A2.2 2.2 0 0 1 11 5.2v3.6A2.2 2.2 0 0 1 8.800 11H5.200A2.2 2.2 0 0 1 3 8.800V5.200A2.2 2.2 0 0 1 5.200 3zM15.200 3h3.600A2.2 2.2 0 0 1 21 5.200v3.600A2.2 2.2 0 0 1 18.800 11h-3.600A2.2 2.2 0 0 1 13 8.800V5.200A2.2 2.2 0 0 1 15.200 3zM5.200 13h3.600A2.2 2.2 0 0 1 11 15.200v3.600A2.2 2.2 0 0 1 8.800 21H5.200A2.2 2.2 0 0 1 3 18.800v-3.600A2.2 2.2 0 0 1 5.200 13zM15.200 13h3.600a2.200 2.200 0 0 1 2.200 2.200v3.600a2.200 2.200 0 0 1-2.200 2.200h-3.600a2.200 2.200 0 0 1-2.200-2.200v-3.600a2.200 2.200 0 0 1 2.200-2.200z"/></svg><span>اللوحة</span></a><a href="/videos" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 4.500h13A3.500 3.500 0 0 1 22 8v8a3.500 3.500 0 0 1-3.500 3.500h-13A3.500 3.500 0 0 1 2 16V8a3.500 3.500 0 0 1 3.500-3.500zM10 8.700v6.600a.6.6 0 0 0 .92.500l5.100-3.300a.6.6 0 0 0 0-1L10.920 8.200A.6.6 0 0 0 10 8.700z"/></svg><span>كليب</span></a><a href="/higgs"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3.500c.9 5 2.500 6.600 7.500 7.500-5 .9-6.600 2.500-7.500 7.500-.9-5-2.500-6.600-7.500-7.500 5-.9 6.600-2.500 7.500-7.500zM18.500 14.500c.45 2.300 1.200 3.050 3.500 3.500-2.300.45-3.050 1.200-3.500 3.500-.45-2.300-1.200-3.050-3.500-3.500 2.300-.45 3.050-1.200 3.500-3.500zM18.500 2.500c.3 1.600.9 2.200 2.500 2.500-1.600.3-2.200.9-2.500 2.500-.3-1.600-.9-2.200-2.500-2.500 1.600-.3 2.200-.9 2.500-2.500z"/></svg><span>الاستوديو</span></a><a href="/lines"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM7 6.500v4.500h10V6.500zM7 13.500V15h10v-1.500zM7 16.700v1.500h6v-1.500z"/></svg><span dir="ltr">Light Lines</span></a></nav>`;
const STYLE = `<link rel="stylesheet" href="/higgs/ios.css">
<style>
/* An iPhone uses its own typeface, San Francisco. These two stand in for it everywhere else. */
@font-face{font-family:Clear;font-weight:100 900;font-display:swap;src:url(/higgs/fonts/vazirmatn-arabic.woff2) format("woff2");unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:Clear;font-weight:100 900;font-display:swap;src:url(/higgs/fonts/inter-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-200B,U+2010-206F,U+20AC,U+2122,U+2190-2193}
/* One hand with the front page and the rooms */
:root{--ink:#23272e;--mute:#5c636e}
body,.more{font-family:-apple-system,"SF Pro Text",Clear,"Segoe UI",Tahoma,sans-serif}
.top h1{font-size:34px;font-weight:700;letter-spacing:0}.sec h2,.mh{font-weight:700}.sec h2{font-size:27px}
.sz,.pill{background:#f4f4f3;box-shadow:none;font-weight:600;font-size:16px;padding:9px 16px}.sortb{color:var(--ink);font-weight:600;font-size:16px}
.seg{background:#f4f4f3}.seg button{font-weight:600;font-size:16px}.seg button.on{background:var(--ink);color:#fff;box-shadow:none}
.fold{border:0;box-shadow:none;background:#f4f4f3;border-radius:22px;align-content:center;min-height:92px}.fold i{display:none}.fold b{font-weight:600;font-size:18px}.fold span{font-size:15px}.fold.add{font-size:16px;font-weight:600}
.card{border-radius:26px;box-shadow:none!important;border:0}.card:not(.sq){background:#f4f4f3!important}.card .t{font-weight:600}.card .k,.card .act,.card .go{font-weight:600}
.card.tall .txt,.card .txt{margin:0!important;background:#f4f4f3!important;-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0}.card.sq .txt{background:var(--cb)!important}.card .act,.card .mini{background:#fff}.card .act.go{background:var(--ink)}.card.sq .act,.card.sq .mini{background:rgba(255,255,255,.18)}.card.sq .act.go{background:#fff}
.top:before{display:none}
</style>`;
const file = process.argv[2], page = await readFile(file, 'utf8'), old = /<nav class="tabs".*?<\/nav>/;
if (!old.test(page) || !page.includes('</head>')) throw new Error('The clips page has changed: nothing was written');
await writeFile(file, page.replace(old, () => NAV).replace('</head>', () => `${STYLE}\n</head>`));
