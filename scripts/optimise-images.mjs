// Copies the product's posters and screenshots into public/img as WebP, at two widths.
// Usage: node scripts/optimise-images.mjs <screenshots folder>
// The folder is the app repository's docs/screenshots (posters at the top, per-panel
// images under wiki/). The outputs are committed; the sources are not.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
if (!src) { console.error('usage: node scripts/optimise-images.mjs <screenshots folder>'); process.exit(64); }
const out = path.resolve('public/img');
fs.mkdirSync(out, { recursive: true });
const manifest = {};

async function one(file, sub) {
  const input = path.join(src, sub, file);
  const name = path.basename(file, path.extname(file));
  const meta = await sharp(input).metadata();
  const big = Math.min(meta.width, sub ? 1600 : 2000);
  const small = Math.round(big / 2);
  for (const [w, suffix] of [[big, ''], [small, '-sm']]) {
    await sharp(input).resize({ width: w }).webp({ quality: 80, effort: 6 }).toFile(path.join(out, `${name}${suffix}.webp`));
  }
  manifest[name] = { width: big, height: Math.round(meta.height * big / meta.width), small };
}
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.jpg'))) await one(f, '');
for (const f of fs.readdirSync(path.join(src, 'wiki')).filter(f => f.endsWith('.jpg'))) await one(f, 'wiki');
fs.writeFileSync('src/data/images.json', JSON.stringify(manifest, null, 2) + '\n');
console.log(`${Object.keys(manifest).length} images written to public/img`);
