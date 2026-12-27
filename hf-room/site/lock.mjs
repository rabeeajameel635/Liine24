// Gives the lock page, and the other plain pages of the site, the same Arabic letters, and lets the phone enlarge them.
// Nothing may be fetched from behind the lock, so the letters travel inside the page: 16 KB, only the ones these pages use.
//   node site/lock.mjs site.js [more files…]
import { readFile, writeFile } from 'node:fs/promises';
const b64 = async w => (await readFile(new URL(`lock-${w}.woff2`, import.meta.url))).toString('base64');
const face = (range, data) => `@font-face{font-family:LIINE Arabic;font-weight:${range};src:url(data:font/woff2;base64,${data})}`;
const FACES = face('400 500', await b64(400)) + face('600 900', await b64(600));
// Written without quotes, because these pages live inside strings.
for (const file of process.argv.slice(2)) {
  let s = await readFile(file, 'utf8'); const n = s.split('<style>').length - 1; if (!n) throw new Error(`No page in ${file}`);
  s = s.replaceAll('<style>', () => `<style>${FACES}`).replaceAll(/(font(?:-family)?:[^;}"']*?)-apple-system,/g, '$1LIINE Arabic,-apple-system,')
    .replaceAll(/,\s*maximum-scale=1/g, '').replaceAll(/,\s*user-scalable=no/g, '').replaceAll('<img src="/apple-touch-icon.png" alt="">', '<img src="/apple-touch-icon.png" alt="شعار LIINE24">');
  await writeFile(file, s); console.log(file, n, 'pages');
}
