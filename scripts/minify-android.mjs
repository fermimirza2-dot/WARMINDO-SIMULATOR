// v0.17.1: minify JS hasil `cap sync` (aset di dalam APK/AAB). Sumber di www/ tetap utuh & terbaca.
import { minify } from 'terser';
import fs from 'node:fs';
import path from 'node:path';
const root = 'android/app/src/main/assets/public/js';
let before = 0, after = 0;
for (const f of fs.readdirSync(root)) {
  if (!f.endsWith('.js')) continue;
  const p = path.join(root, f), src = fs.readFileSync(p, 'utf8');
  const out = await minify(src, { module: true, compress: { passes: 2, drop_debugger: true }, mangle: true, format: { comments: false } });
  fs.writeFileSync(p, out.code); before += src.length; after += out.code.length;
}
console.log(`minify js: ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`);
