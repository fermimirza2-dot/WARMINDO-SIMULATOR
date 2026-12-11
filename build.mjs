// =====================================================================
// build.mjs — OPSIONAL. Sumber utama game ada di folder www/ (modul ES
// biasa, tanpa bundler) dan langsung dipakai Capacitor.
//
// Skrip ini hanya membuat SATU file HTML mandiri (dist/warmindo-single.html)
// berisi semua JS, CSS, dan font — praktis untuk dibagikan / diuji cepat.
//   npm run bundle
// =====================================================================
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const res = await build({
  entryPoints: ['www/js/main.js'],
  bundle: true, minify: true, format: 'iife', target: ['es2020', 'chrome89', 'safari15'],
  write: false, legalComments: 'none',
  alias: { three: './www/js/vendor/three.module.min.js' },
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// font di-inline sebagai data URI
let css = readFileSync('www/css/style.css', 'utf8').replace(/url\(\.\.\/fonts\/([^)]+)\)/g, (_, f) =>
  `url(data:font/woff2;base64,${readFileSync('www/fonts/' + f).toString('base64')})`);
let html = readFileSync('www/index.html', 'utf8')
  .replace(/<link rel="preload"[^>]*>\n?/, '')
  .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>${css}</style>`)
  .replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '')
  .replace('<script type="module" src="js/main.js"></script>', () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/warmindo-single.html', html);
console.log('dist/warmindo-single.html', (html.length / 1024).toFixed(0) + ' KB');
