// Dresses the existing clips page in the same hand as the front page. The page itself (lock, library, player) stays as it is.
//   node site/videos.mjs path/to/videos.html
import { readFile, writeFile } from 'node:fs/promises';
const NAV = `<nav class="dock" aria-label="الصفحات"><a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 3h3.6A2.2 2.2 0 0 1 11 5.2v3.6A2.2 2.2 0 0 1 8.800 11H5.200A2.2 2.2 0 0 1 3 8.800V5.200A2.2 2.2 0 0 1 5.200 3zM15.200 3h3.600A2.2 2.2 0 0 1 21 5.200v3.600A2.2 2.2 0 0 1 18.800 11h-3.600A2.2 2.2 0 0 1 13 8.800V5.200A2.2 2.2 0 0 1 15.200 3zM5.200 13h3.600A2.2 2.2 0 0 1 11 15.200v3.600A2.2 2.2 0 0 1 8.800 21H5.200A2.2 2.2 0 0 1 3 18.800v-3.600A2.2 2.2 0 0 1 5.200 13zM15.200 13h3.600a2.200 2.200 0 0 1 2.200 2.200v3.600a2.200 2.200 0 0 1-2.200 2.200h-3.600a2.200 2.200 0 0 1-2.200-2.200v-3.600a2.200 2.200 0 0 1 2.200-2.200z"/></svg><span>اللوحة</span></a><a href="/videos" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 4.500h13A3.500 3.500 0 0 1 22 8v8a3.500 3.500 0 0 1-3.500 3.500h-13A3.500 3.500 0 0 1 2 16V8a3.500 3.500 0 0 1 3.500-3.500zM10 8.700v6.600a.6.6 0 0 0 .92.500l5.100-3.300a.6.6 0 0 0 0-1L10.920 8.200A.6.6 0 0 0 10 8.700z"/></svg><span>كليب</span></a><a href="/higgs"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3.500c.9 5 2.500 6.600 7.500 7.500-5 .9-6.600 2.500-7.500 7.500-.9-5-2.500-6.600-7.500-7.500 5-.9 6.600-2.500 7.500-7.500zM18.500 14.500c.45 2.300 1.200 3.050 3.500 3.500-2.300.45-3.050 1.200-3.500 3.500-.45-2.300-1.200-3.050-3.500-3.500 2.300-.45 3.050-1.200 3.500-3.500zM18.500 2.500c.3 1.600.9 2.200 2.500 2.500-1.600.3-2.200.9-2.500 2.500-.3-1.600-.9-2.200-2.500-2.500 1.600-.3 2.200-.9 2.500-2.500z"/></svg><span>الاستوديو</span></a><a href="/lines"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM7 6.500v4.500h10V6.500zM7 13.500V15h10v-1.500zM7 16.700v1.500h6v-1.500z"/></svg><span dir="ltr">Light Lines</span></a></nav>`;
const STYLE = `<link rel="preload" href="/higgs/fonts/arabic-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/higgs/fonts/arabic-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/higgs/ios.css">
<style>
/* One hand with the front page and the rooms: white, ink on the main press and on what is chosen, and colour left to the work */
:root{--ink:#23272e;--mute:#5c636e;--sky:#eef1f4}
body,.more{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","LIINE Arabic",Clear,"Segoe UI",Tahoma,sans-serif}
.dock a{color:#5c636e}.dock [aria-current]{color:var(--live)}
.scroll{padding-top:calc(env(safe-area-inset-top) + 10px)}
/* The head is two low lines, so the first clips are on the screen when the page opens */
.top{padding-bottom:4px;max-width:1240px;margin-inline:auto}.top:before{display:none}.top h1{font-size:28px;font-weight:700;letter-spacing:0;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tt{display:flex;align-items:baseline;gap:10px;min-width:0}.top .n{font-size:16px;white-space:nowrap}.top .r{flex:none;gap:6px}
.r a.pill{color:var(--ink);text-decoration:none}.sz,.pill{background:#f4f4f3;box-shadow:none;font-weight:600;font-size:15px;padding:7px 14px;line-height:1.6}.sortb{color:var(--mute);font-weight:600;font-size:15px}
.sec{margin-top:6px}.sec h2,.mh{font-size:21px;font-weight:700;margin:14px 22px 10px}.mh span{color:var(--mute);font-size:16px}
.sec:has(.folders){margin-top:4px!important}.sec:has(.folders) h2{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.folders{gap:8px;padding-block:4px;scroll-padding-inline:22px}.fold{border:0;box-shadow:none;background:#f4f4f3;border-radius:99px;min-width:0;max-width:230px;padding:9px 16px;display:flex;align-items:baseline;gap:8px;min-height:0}.fold i{display:none}.fold b{font-weight:600;font-size:16px;line-height:1.6}.fold span{font-size:14px;white-space:nowrap}.fold.add{min-width:0;font-size:16px;line-height:1.6;color:var(--ink);background:none;box-shadow:inset 0 0 0 1px #dfe1e4;padding:9px 16px}
.seg{background:#f4f4f3;margin:6px 22px 8px}.seg button{font-weight:600;font-size:16px;padding:8px 0}.seg button.on{background:#fff;color:var(--live);box-shadow:0 0 0 .5px rgba(20,25,35,.08),0 2px 8px rgba(14,24,40,.08)}
.tools{gap:8px 14px;padding-bottom:6px;align-items:center}.tools:has(>.sortb:only-child){float:left;margin:0!important;padding:16px max(22px,50vw - 598px) 0}.bar{padding-bottom:2px}
.back{color:var(--ink)}.pill.blue{background:var(--live);color:#fff}.btn{background:var(--live)}
/* The clips, laid like bricks: every one whole in its own shape, small, with one round button that opens all its presses */
.grid{--H:120px;--max:190px;display:flex!important;flex-wrap:wrap;gap:12px 8px;zoom:1!important}.grid:after{content:"";flex:.6 1 0;order:9999}body.compact .grid{--H:80px;--max:118px}
.grid .card{--n:.75;position:relative;flex:var(--n) 1 calc(var(--n)*var(--H));width:auto;min-width:0;max-width:100%;border:0;border-radius:0;overflow:visible;box-shadow:none!important;background:none!important}
.card .pic,.card.wide .pic{aspect-ratio:var(--n)!important;max-height:none;border-radius:16px;background:var(--sky)!important}
.card .txt,.card.tall .txt,.card:not(.sq):not(.tall) .txt{margin:0!important;padding:6px 2px 0;background:none!important;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none;border-radius:0;gap:0;color:var(--ink)!important}
.card .k,.card .foot,.card .row2{display:none!important}.card .t{font-size:15px!important;font-weight:600;line-height:1.45;letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.card .m{font-size:14px;line-height:1.45;color:var(--mute);opacity:1;margin:0;display:flex;flex-wrap:wrap;column-gap:5px;height:1.45em;overflow:hidden;white-space:nowrap}.card .m i{font-style:normal}
body.compact .card .txt{display:none}
.card .dot{all:unset;position:absolute;z-index:2;top:6px;left:6px;width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,.86);color:var(--ink);display:grid;place-items:center;cursor:pointer;transition:scale .5s var(--snappy)}.card .dot:active{scale:.9}.card .dot:before{content:"";position:absolute;inset:-7px}.card .dot svg{width:18px;height:18px;fill:currentColor}
.card .len{position:absolute;z-index:1;bottom:6px;right:6px;background:rgba(255,255,255,.86);color:var(--ink);border-radius:99px;padding:0 9px;font-size:13px;font-weight:600;line-height:22px;font-variant-numeric:tabular-nums}
body.compact .card .dot{width:26px;height:26px;top:4px;left:4px}body.compact .card .len{display:none}
body.ord .card .txt{display:flex}body.ord .card .row2.ordb{display:flex!important;gap:4px;margin-top:4px}body.ord .card .mini{background:#f4f4f3;font-size:13px;color:var(--ink)}body.ord .dot,body.sel .dot{display:none}
.card .chk{top:6px;right:6px;border-color:#fff;background:rgba(20,25,35,.18)}.card.on{outline:0}.card.on .pic{box-shadow:0 0 0 3px #fff,0 0 0 6px var(--live)}.card.on .chk{background:var(--live);border-color:var(--live)}
/* A song is a line, not a card: its cover, its name, its length */
.grid .card.sq{flex:1 1 320px;max-width:none;display:grid;grid-template-columns:60px minmax(0,1fr) 40px;align-items:center;gap:12px;background:#f4f4f3!important;border-radius:20px;padding:8px}
.card.sq .pic{width:60px;aspect-ratio:1!important;border-radius:14px;background:var(--ca)!important}.card.sq .pic .glyph{font-size:26px;text-shadow:none}.card.sq .pic .fmt{display:none}.grid:has(>.sq):after{display:none}
.card.sq .txt{background:none!important;color:var(--ink)!important;padding:0}.card.sq .t{font-size:17px!important}.card.sq .m{opacity:1}.card.sq .dot{position:relative;top:auto;left:auto;background:none}body.compact .card.sq .txt{display:flex}
/* Every press of one clip, on a sheet of its own */
.acts-sheet{position:fixed;inset:0;z-index:18;display:none;align-items:flex-end;justify-content:center;background:rgba(20,24,32,.28)}.acts-sheet.on{display:flex}
.acts-sheet>div{width:100%;max-width:560px;background:#fff;border-radius:32px 32px 0 0;padding:20px 18px calc(env(safe-area-inset-bottom) + 20px);display:grid;gap:14px;animation:rise .5s var(--smooth)}
.acts-sheet h2{margin:0;font-size:21px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right}.acts-sheet h2 small{display:block;font-size:15px;font-weight:400;color:var(--mute)}
.acts-sheet .set{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.acts-sheet .set button,.acts-sheet .bye{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;min-height:54px;line-height:54px;border-radius:99px;background:#f4f4f3;font-size:17px;font-weight:600}.acts-sheet .set button:first-child{background:var(--live);color:#fff}.acts-sheet .set .red{color:var(--live)}.acts-sheet .set button:first-child:nth-last-child(even)~button:last-child{grid-column:auto}.acts-sheet .bye{color:var(--mute);background:none;min-height:44px;line-height:44px}
@keyframes rise{from{translate:0 100%}}
@media(min-width:800px){.grid{--H:210px;--max:250px;row-gap:16px}body.compact .grid{--H:120px;--max:150px}.sec,.folders,.seg,.tools,.grid,.mh,.bar{max-width:1240px;margin-inline:auto}.sec h2,.mh{padding-inline:22px;margin-inline:auto;max-width:1240px}.seg{max-width:560px;margin-inline:max(22px,50vw - 598px)}.acts-sheet{align-items:center}.acts-sheet>div{border-radius:32px}}
@media(prefers-reduced-motion:reduce){.acts-sheet>div{animation:none}}
/* White where black used to be: the player, the choosing bar and the small notices */
.sheet{background:rgba(255,255,255,.97)}.sheet .x{background:#f4f4f3;color:var(--ink)}.sheet .fr{border-radius:22px;overflow:hidden;background:var(--sky)}.sheet .fr:has(.big){background:none}
.selbar,.toast{background:rgba(255,255,255,.95);color:var(--ink);box-shadow:var(--rim)}.selbar button{color:var(--ink)}.selbar button.red{color:var(--live)}.selbar .n{color:var(--mute)}
.more{font-family:inherit;color:var(--mute);background:#f4f4f3;box-shadow:none}
/* While a picture is on its way, or if it never comes, a drawn sign stands in its place */
.card .pic:not(:has(.glyph,.ph)){background:var(--sky) url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2080%2068'%20fill='none'%20stroke='%23a7a59f'%20stroke-width='3.5'%20stroke-linecap='round'%20stroke-linejoin='round'%3E%3Crect%20x='6'%20y='6'%20width='68'%20height='56'%20rx='13'/%3E%3Cpath%20d='M8%2051l18-17%2014%2013%2011-10%2021%2019'/%3E%3Ccircle%20cx='55'%20cy='24'%20r='5'/%3E%3C/svg%3E") center/52px no-repeat!important}
</style>`;
// Hundreds of cards used to be drawn at once, four or five buttons on each. Now a handful is drawn, and the next one when the end of the list comes near.
const POUR = `const STEP=36;let Q=null,at=0,where=null,top0=0;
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
// The round button, and the sheet it opens. The sheet holds no press of its own: it shows the card's own presses and what they answer.
const DOT = '<button class="dot" type="button" data-a="menu" aria-label="كل الخيارات"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.100"/><circle cx="12" cy="12" r="2.100"/><circle cx="19" cy="12" r="2.100"/></svg></button>';
const MENU = `const acts=document.createElement('div');acts.className='acts-sheet';acts.innerHTML='<div role="dialog" aria-modal="true" aria-label="كل الخيارات"><h2></h2><div class="set"></div><button class="bye" type="button">إلغاء</button></div>';document.body.append(acts);let from=null;
const shut=()=>{acts.classList.remove('on');from?.focus?.({preventScroll:true});from=null};acts.onclick=e=>{if(e.target===acts||e.target.closest('.bye'))shut()};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&acts.classList.contains('on'))shut()});
const menu=c=>{const [h,set]=[acts.querySelector('h2'),acts.querySelector('.set')];from=c.querySelector('.dot');h.textContent=c.querySelector('.t').textContent;const m=document.createElement('small');m.textContent=c.querySelector('.m').textContent;h.append(m);
 set.replaceChildren(...[...c.querySelectorAll('.txt [data-a]')].filter(b=>!b.closest('.ordb')).map(b=>{const x=document.createElement('button');x.type='button';x.textContent=b.textContent;x.className=b.classList.contains('red')?'red':'';
  x.onclick=()=>{const slow=b.dataset.a==='save'||b.dataset.a==='send';if(!slow){shut();b.click();return}
   const was=b.textContent,eye=new MutationObserver(()=>{x.textContent=b.textContent;if(b.textContent!=='لحظة…'&&!b.classList.contains('busy')){eye.disconnect();if(b.textContent===was)setTimeout(shut,250)}});eye.observe(b,{childList:true,characterData:true,subtree:true});b.click()};return x}));
 acts.classList.add('on');set.firstChild?.focus({preventScroll:true})};
// Upload audio or images from the phone straight into the private store.`;
const between = (page, from, to) => { const a = page.indexOf(from), b = page.indexOf(to, a); if (a < 0 || b < 0) throw new Error(`The clips page has changed near: ${from.slice(0, 50)}`); return page.slice(a, b); };
const FIX = page => [
  [/, maximum-scale=1, user-scalable=no/, ''],
  ['<h1 id="ttl">كليب</h1><span class="r"><span class="n" id="count"></span>', '<span class="tt"><h1 id="ttl">كليب</h1><span class="n" id="count"></span></span><span class="r"><a class="pill" href="/higgs#clips">الأغاني</a>'],
  ["cnt.textContent=items.length+' '+KN[mk]", "cnt.textContent=items.length+' '+(mk==='image'?'صورة':'ملف صوت')"],
  // The hidden second copy of every picture goes
  [between(page, "const bg=lib!=='0'&&th?", '\n return `<div class="card ${wide'), "const bg='';"],
  // Each clip keeps its shape, shows its length on the picture, and carries one round button. The presses stay in the card, out of sight, and the sheet presses them.
  ['data-w="${wide?1:0}" data-n="${esc(t)}">${bg}<div class="pic" style="${ar}background:${a}">${img}<span class="chk">✓</span></div>', 'data-w="${wide?1:0}" data-n="${esc(t)}" style="--n:${w>0&&h>0?Math.max(.5,Math.min(2.4,w/h)).toFixed(3):.5625}">${bg}<div class="pic" style="background:${a}">${img}<span class="chk">✓</span>${len?`<span class="len">${Math.floor(len/60)}:${String(Math.round(len%60)).padStart(2,\'0\')}</span>`:\'\'}</div>'+DOT],
  ["${d?d.d+' '+MONTHS[d.mo-1]:'كليب'}</span>\n <span class=\"m\">${[d?d.d+' '+MONTHS[d.mo-1]+' '+d.y+(hm(t)?' · '+hm(t):''):'',secs(len),mb(sz)].filter(Boolean).join(' · ')}</span>", "${d?d.d+' '+MONTHS[d.mo-1]:esc(t||'كليب')}</span>\n <span class=\"m\">${[hm(t),mb(sz)].filter(Boolean).join(' · ')}</span>"],
  ['<span class="glyph">♪</span><span class="fmt">${esc(fmt(it))}</span><span class="chk">✓</span></div>', '<span class="glyph">♪</span><span class="fmt">${esc(fmt(it))}</span><span class="chk">✓</span></div>'],
  ['onload="tint(this)" onerror="this.remove()"><span class="chk">✓</span></div>\n <div class="txt" style="background:${b}"><span class="k">صورة', 'onload="tint(this)" onerror="this.remove()"><span class="chk">✓</span></div>'+DOT+'\n <div class="txt" style="background:${b}"><span class="k">صورة'],
  ["${mini(inF)}</div></div>`};\nconst monthGrid", "${mini(inF)}</div>"+DOT+"</div>`};\nconst monthGrid"],
  ["window.tint=im=>{im.classList.add('on');", "window.tint=im=>{im.classList.add('on');{const c=im.closest('.card');if(c&&c.dataset.k!=='audio'&&im.naturalWidth)c.style.setProperty('--n',Math.max(.5,Math.min(2.4,im.naturalWidth/im.naturalHeight)).toFixed(3))}"],
  ["const ab=e.target.closest('[data-a]');const a=ab?ab.dataset.a:'play';", "const ab=e.target.closest('[data-a]');const a=ab?ab.dataset.a:'play';if(a==='menu')return menu(c);"],
  ["// Upload audio or images from the phone straight into the private store.", MENU],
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
// A line under a picture is never cut in the middle: what does not fit steps out of sight whole. The year shows only when it is not this one.
let lines = 0; page = page.replace(/(<span class="m">\$\{\[[^`]*?\]\.filter\(Boolean\))\.join\(' · '\)\}/g, (_, a) => { lines++; return `${a}.map((x,i)=>'<i>'+(i?'· ':'')+x+'</i>').join(' ')}`; });
if (lines !== 3) throw new Error(`The clips page has changed: ${lines} lines`);
await writeFile(file, page.replace("+' '+d.getFullYear()+' · '", () => "+(d.getFullYear()===new Date().getFullYear()?'':' '+d.getFullYear())+' · '").replace(old, () => NAV).replace('</body>', () => `<script type="module">import('/higgs/bricks.js').then(m => m.bricks(document.getElementById('list')), () => {})</script>\n</body>`).replace('</head>', () => `${STYLE}\n</head>`));
