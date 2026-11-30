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
// The hero poster carries its own wordmark at the bottom; the landing page sets the words in
// type, so it uses the part above it (menu bar and panels) as its own image.
for (const theme of ['dark', 'light']) {
  const input = path.join(src, `hero-${theme}.jpg`);
  const name = `hero-panel-${theme}`;
  const crop = { left: 0, top: 0, width: 2400, height: 1280 };
  await sharp(input).extract(crop).resize({ width: 2000 }).webp({ quality: 82, effort: 6 }).toFile(path.join(out, `${name}.webp`));
  await sharp(input).extract(crop).resize({ width: 1000 }).webp({ quality: 80, effort: 6 }).toFile(path.join(out, `${name}-sm.webp`));
  manifest[name] = { width: 2000, height: 1067, small: 1000 };
}
// The This Mac panel cut out of its render (rounded mask, transparent outside), for the
// landing page's hero, where it sits on the page's own light. Bounds measured on the
// 984 x 1407 render: the panel's outer edge and its corner radius.
for (const theme of ['dark', 'light']) {
  const input = path.join(src, 'wiki', `panel-overview-${theme}.jpg`);
  const box = { left: 73, top: 73, width: 839, height: 1261 }, r = 46;
  const mask = Buffer.from(`<svg width="${box.width}" height="${box.height}"><rect width="${box.width}" height="${box.height}" rx="${r}" ry="${r}" fill="#fff"/></svg>`);
  const cut = await sharp(input).extract(box).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  const name = `panel-overview-cut-${theme}`;
  await sharp(cut).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(path.join(out, `${name}.webp`));
  await sharp(cut).resize({ width: 420 }).webp({ quality: 85, alphaQuality: 100, effort: 6 }).toFile(path.join(out, `${name}-sm.webp`));
  manifest[name] = { width: box.width, height: box.height, small: 420 };
}
fs.writeFileSync('src/data/images.json', JSON.stringify(manifest, null, 2) + '\n');
console.log(`${Object.keys(manifest).length} images written to public/img`);
