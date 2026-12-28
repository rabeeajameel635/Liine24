// Dresses the existing clips page in the same hand as the front page. The page itself (lock, library, player) stays as it is.
//   node site/videos.mjs path/to/videos.html
import { readFile, writeFile } from 'node:fs/promises';
const NAV = `<nav class="dock" aria-label="الصفحات"><a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 3h3.6A2.2 2.2 0 0 1 11 5.2v3.6A2.2 2.2 0 0 1 8.800 11H5.200A2.2 2.2 0 0 1 3 8.800V5.200A2.2 2.2 0 0 1 5.200 3zM15.200 3h3.600A2.2 2.2 0 0 1 21 5.200v3.600A2.2 2.2 0 0 1 18.800 11h-3.600A2.2 2.2 0 0 1 13 8.800V5.200A2.2 2.2 0 0 1 15.200 3zM5.200 13h3.600A2.2 2.2 0 0 1 11 15.200v3.600A2.2 2.2 0 0 1 8.800 21H5.200A2.2 2.2 0 0 1 3 18.800v-3.600A2.2 2.2 0 0 1 5.200 13zM15.200 13h3.600a2.200 2.200 0 0 1 2.200 2.200v3.600a2.200 2.200 0 0 1-2.200 2.200h-3.600a2.200 2.200 0 0 1-2.200-2.200v-3.600a2.200 2.200 0 0 1 2.200-2.200z"/></svg><span>اللوحة</span></a><a href="/videos" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 4.500h13A3.500 3.500 0 0 1 22 8v8a3.500 3.500 0 0 1-3.500 3.500h-13A3.500 3.500 0 0 1 2 16V8a3.500 3.500 0 0 1 3.500-3.500zM10 8.700v6.600a.6.6 0 0 0 .92.500l5.100-3.300a.6.6 0 0 0 0-1L10.920 8.200A.6.6 0 0 0 10 8.700z"/></svg><span>كليب</span></a><a href="/higgs"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3.500c.9 5 2.500 6.600 7.500 7.500-5 .9-6.600 2.500-7.500 7.500-.9-5-2.500-6.600-7.500-7.500 5-.9 6.600-2.500 7.500-7.500zM18.500 14.500c.45 2.300 1.200 3.050 3.500 3.500-2.300.45-3.050 1.200-3.500 3.500-.45-2.300-1.200-3.050-3.500-3.500 2.300-.45 3.050-1.200 3.500-3.500zM18.500 2.500c.3 1.600.9 2.200 2.500 2.500-1.600.3-2.200.9-2.500 2.500-.3-1.600-.9-2.200-2.500-2.500 1.600-.3 2.200-.9 2.500-2.500z"/></svg><span>الاستوديو</span></a><a href="/lines"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM7 6.500v4.500h10V6.500zM7 13.500V15h10v-1.500zM7 16.700v1.500h6v-1.500z"/></svg><span dir="ltr">Light Lines</span></a></nav>`;
const STYLE = `<link rel="preload" href="/higgs/fonts/arabic-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/higgs/fonts/arabic-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/higgs/ios.css">
<style>
/* One hand with the front page and the rooms */
:root{--ink:#23272e;--mute:#5c636e}
body,.more{font-family:"LIINE Arabic",-apple-system,"SF Pro Text",Clear,"Segoe UI",Tahoma,sans-serif}
.top h1{font-size:34px;font-weight:700;letter-spacing:0}.sec h2,.mh{font-weight:700}.sec h2{font-size:27px}.mh{font-size:27px;margin:24px 22px 12px}.mh span{color:var(--mute);font-size:17px}
.sz,.pill{background:#f6f4ef;box-shadow:none;font-weight:600;font-size:16px;padding:9px 16px}.sortb{color:var(--ink);font-weight:600;font-size:16px}
.seg{background:#f6f4ef}.seg button{font-weight:600;font-size:16px}.seg button.on{background:#fff;color:var(--live);box-shadow:0 0 0 .5px rgba(20,25,35,.08),0 2px 8px rgba(14,24,40,.08)}
.fold{border:0;box-shadow:none;background:#f6f4ef;border-radius:22px;align-content:center;min-height:92px}.fold i{display:none}.fold b{font-weight:600;font-size:18px}.fold span{font-size:15px}.fold.add{font-size:16px;font-weight:600}
.card{border-radius:26px;box-shadow:none!important;border:0}.card:not(.sq){background:#f6f4ef!important}.card .t{font-weight:600}.card .k,.card .act,.card .go{font-weight:600}
.card.tall .txt,.card:not(.sq):not(.tall) .txt,.card .txt{margin:0!important;background:#f6f4ef!important;-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0}.card.sq .txt{background:var(--cb)!important}.card .act,.card .mini{background:#fff}.card .act.go{background:var(--ink)}.card.sq .act,.card.sq .mini{background:rgba(255,255,255,.18)}.card.sq .act.go{background:#fff}
.top:before{display:none}
.more{font-family:inherit;color:var(--mute);background:#f6f4ef;box-shadow:none}
/* The count stands beside the name of the page, and crimson marks only what is chosen */
.tt{display:flex;align-items:baseline;gap:10px;min-width:0}.top .n{font-size:17px;white-space:nowrap}.top .r{flex:none}.top h1{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.back,.pill.blue{color:var(--ink)}.pill.blue{background:var(--ink);color:#fff}.card.on{outline-color:var(--live)}.card.on .chk{background:var(--live);border-color:var(--live)}
/* While a picture is on its way, or if it never comes, a drawn sign stands in its place */
.card .pic:not(:has(.glyph,.ph)){background:#f6f4ef url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2080%2068'%20fill='none'%20stroke='%23a7a59f'%20stroke-width='3.5'%20stroke-linecap='round'%20stroke-linejoin='round'%3E%3Crect%20x='6'%20y='6'%20width='68'%20height='56'%20rx='13'/%3E%3Cpath%20d='M8%2051l18-17%2014%2013%2011-10%2021%2019'/%3E%3Ccircle%20cx='55'%20cy='24'%20r='5'/%3E%3C/svg%3E") center/80px no-repeat!important}
/* A card that is far from the screen costs nothing until it comes near */
.card{content-visibility:auto;contain-intrinsic-size:auto 520px}
</style>`;
// Hundreds of cards used to be drawn at once, four or five buttons on each. Now a handful is drawn, and the next one when the end of the list comes near.
const POUR = `const STEP=24;let Q=null,at=0,where=null,top0=0;
const end=new IntersectionObserver(l=>{if(l.some(e=>e.isIntersecting))show()},{root:$('sc'),rootMargin:'0px 0px 1200px'});
const show=(n=STEP)=>{const m=box.querySelector('.more');if(m){end.unobserve(m);m.remove()}
 for(const stop=Math.min(Q.items.length,at+n);at<stop;){const k=Q.key(Q.items[at]);let j=at;while(j<stop&&Q.key(Q.items[j])===k)j++;
  if(Q.now!==k){Q.now=k;box.insertAdjacentHTML('beforeend',Q.head(k)+'<div class="grid"></div>')}
  box.lastElementChild.insertAdjacentHTML('beforeend',Q.items.slice(at,j).map(Q.card).join(''));at=j}
 if(at<Q.items.length){box.insertAdjacentHTML('beforeend','<button class="more" type="button" data-t="more">شوف أقدم</button>');end.observe(box.lastElementChild)}};
// Drawing the same list again (after a copy, a new order or a cover) keeps as many cards and the same place on the page.
const pour=(items,card,key=()=>'',head=()=>'')=>{const m=new Map();for(const x of items){const k=key(x);m.has(k)?m.get(k).push(x):m.set(k,[x])}
 const same=where===location.hash,n=same?Math.max(STEP,at):STEP;where=location.hash;Q={items:[...m.values()].flat(),key,card,head:k=>head(k,m.get(k).length)};at=0;show(n);if(same)$('sc').scrollTop=top0};
const mkey=it=>{const d=new Date(it.t);return d.getFullYear()+'-'+d.getMonth()},mhead=(k,n)=>{const [y,m]=k.split('-');return \`<h3 class="mh">\${MONTHS[m]} \${y} <span>\${n}</span></h3>\`};
const months=(k,items)=>k==='image'&&items.length>40?[mkey,mhead]:[];
`;
const between = (page, from, to) => { const a = page.indexOf(from), b = page.indexOf(to, a); if (a < 0 || b < 0) throw new Error(`The clips page has changed near: ${from.slice(0, 50)}`); return page.slice(a, b); };
const FIX = page => [
  [/, maximum-scale=1, user-scalable=no/, ''],
  ['<h1 id="ttl">كليب</h1><span class="r"><span class="n" id="count"></span>', '<span class="tt"><h1 id="ttl">كليب</h1><span class="n" id="count"></span></span><span class="r">'],
  ["cnt.textContent=items.length+' '+KN[mk]", "cnt.textContent=items.length+' '+(mk==='image'?'صورة':'ملف صوت')"],
  // The hidden second copy of every picture goes
  [between(page, "const bg=lib!=='0'&&th?", '\n return `<div class="card ${wide'), "const bg='';"],
  // Every picture says what it is
  ['src="/t/${esc(g)}/${esc(th)}" alt="" onload="tint(this)"', 'src="/t/${esc(g)}/${esc(th)}" alt="كليب ${wide?\'عرضي\':\'عمودي\'}${d?\'، \'+d.d+\' \'+MONTHS[d.mo-1]+\' \'+hm(t):\'\'}" onload="tint(this)"'],
  ['src="/m/${esc(it.c)}" alt=""', 'src="/m/${esc(it.c)}" alt="غلاف ${esc(it.n)}"'],
  ['src="/m/${esc(it.th||it.p)}" alt=""', 'src="/m/${esc(it.th||it.p)}" alt="صورة: ${esc(it.n)}"'],
  ['<img class="big" src="/m/${esc(id)}" alt="">', '<img class="big" src="/m/${esc(id)}" alt="صورة: ${esc(c.dataset.n||\'\')}">'],
  [between(page, 'const show=()=>{const html=', 'const render=()=>'), POUR],
  ['const render=()=>{', "const render=()=>{top0=$('sc').scrollTop;"],
  ["const cards=r.k==='video'?items.map(g=>byG.get(g)).filter(Boolean).map(v=>vcard(v,true)):items.map(it=>(r.k==='audio'?acard:icard)(it,true));", "const cards=r.k==='video'?items.map(g=>byG.get(g)).filter(Boolean):items;"],
  ["${r.k==='image'&&items.length>40?monthGrid(items,icard,true):'<div class=\"grid\">'+cards.join('')+'</div>'}", ''],
  ["`;\n  selShow();return}\n $('ttl')", "`;\n  pour(cards,it=>(r.k==='video'?vcard:r.k==='audio'?acard:icard)(it,true),...months(r.k,items));selShow();return}\n $('ttl')"],
  ["(mk==='image'&&items.length>40?monthGrid(items,icard,false):`<div class=\"grid\">${items.map(it=>(mk==='audio'?acard:icard)(it,false)).join('')}</div>`)", "''"],
  ["وبعدين انقله بـ«نسخ» و«لصق».</p>`));selShow();return}", "وبعدين انقله بـ«نسخ» و«لصق».</p>`));pour(items,it=>(mk==='audio'?acard:icard)(it,false),...months(mk,items));selShow();return}"],
  [between(page, "const m=new Map();for(const v of rows){const w=when(v[1]);", '\nwindow.addEventListener(\'hashchange\''), "pour(rows,v=>vcard(v,false),v=>{const w=when(v[1]);return w?w.key:''},(k,n)=>`<div class=\"sec\"><h2>${k?MONTHS[+k.slice(4)-1]+' '+k.slice(0,4):'بدون تاريخ'} · ${n}</h2></div>`);selShow()};"],
];
const file = process.argv[2]; let page = await readFile(file, 'utf8'); const old = /<nav class="tabs".*?<\/nav>/;
if (!old.test(page) || !page.includes('</head>')) throw new Error('The clips page has changed: nothing was written');
for (const [from, to] of FIX(page)) { const n = page.split(from).length - 1; if (n !== 1) throw new Error(`The clips page has changed (${n}): ${String(from).slice(0, 60)}`); page = page.replace(from, () => to); }
await writeFile(file, page.replace(old, () => NAV).replace('</head>', () => `${STYLE}\n</head>`));
