import { fileURLToPath } from 'node:url';
// The part that reads songs is large, so the page fetches it only when a song is chosen.
export const songs = outfile => ({ entryPoints: [fileURLToPath(new URL('song.js', import.meta.url))], bundle: true, minify: true, format: 'esm', target: 'safari16', outfile, legalComments: 'inline' });
