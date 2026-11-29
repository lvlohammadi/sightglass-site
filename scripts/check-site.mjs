// Checks the built site in dist/:
//   1. every internal link and resource resolves to a built file, and every #anchor exists;
//   2. no page loads anything from another host (scripts, styles, images, fonts, frames,
//      media, preloads, CSS url()): only <a href> may point elsewhere;
//   3. with --external, every external link answers (HEAD, then GET) with a status below 400.
//   4. every <img> has an alt attribute, and every page has one <h1> and a lang attribute.
// Usage: npm run build && npm run check [-- --external]
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const base = (process.env.SITE_BASE ?? '/sightglass-site/').replace(/\/?$/, '/');
const external = process.argv.includes('--external');
if (!fs.existsSync(dist)) { console.error('dist/ not found: run npm run build first'); process.exit(1); }

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(dist);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const ids = new Map();
const problems = [];
const externalLinks = new Map();

const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  const set = new Set();
  for (const m of html.matchAll(/\s(?:id|name)\s*=\s*"([^"]+)"/g)) set.add(decode(m[1]));
  ids.set(f, set);
}

function resolveInternal(fromFile, url) {
  const [p, hash] = url.split('#');
  let target;
  if (p === '') target = fromFile;
  else {
    const pageUrl = '/' + path.relative(dist, fromFile).replace(/index\.html$/, '').replace(/\\/g, '/');
    const abs = new URL(p, 'http://x' + base + pageUrl.replace(/^\//, '')).pathname;
    if (!abs.startsWith(base)) return { error: `outside the base ${base}: ${url}` };
    let rel = decodeURIComponent(abs.slice(base.length));
    let candidate = path.join(dist, rel);
    if (rel === '' || rel.endsWith('/')) candidate = path.join(candidate, 'index.html');
    else if (!fs.existsSync(candidate) && fs.existsSync(candidate + '.html')) candidate += '.html';
    else if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) candidate = path.join(candidate, 'index.html');
    if (!fs.existsSync(candidate)) return { error: `missing: ${url}` };
    target = candidate;
  }
  if (hash && target.endsWith('.html') && !(ids.get(target) ?? new Set()).has(decodeURIComponent(hash))) return { error: `missing anchor: ${url}` };
  return {};
}

for (const f of htmlFiles) {
  const html = fs.readFileSync(f, 'utf8');
  const page = '/' + path.relative(dist, f);
  if (!/<html[^>]*\slang=/.test(html)) problems.push(`${page}: no lang attribute`);
  const h1s = (html.match(/<h1[\s>]/g) || []).length;
  if (h1s !== 1 && !page.endsWith('404.html')) problems.push(`${page}: ${h1s} h1 elements`);
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) if (attr(m[0], 'alt') === null && !/\salt(\s|>|\/)/i.test(m[0])) problems.push(`${page}: img without alt: ${m[0].slice(0, 80)}`);

  for (const m of html.matchAll(/<(a|link|script|img|source|iframe|video|audio|embed|object|use)\b[^>]*>/gi)) {
    const tag = m[0], name = m[1].toLowerCase();
    const urls = [];
    for (const a of ['href', 'src', 'data', 'poster', 'xlink:href']) { const v = attr(tag, a); if (v) urls.push(v); }
    const srcset = attr(tag, 'srcset'); if (srcset) for (const part of srcset.split(',')) urls.push(part.trim().split(/\s+/)[0]);
    for (let u of urls) {
      u = decode(u);
      if (/^(mailto:|tel:|data:|javascript:)/i.test(u)) continue;
      if (/^(https?:)?\/\//i.test(u)) {
        if (name === 'a') { if (!externalLinks.has(u)) externalLinks.set(u, page); }
        else if (name === 'link' && /rel="?(canonical|sitemap|alternate)/i.test(tag)) continue;
        else problems.push(`${page}: loads from another host: <${name}> ${u}`);
        continue;
      }
      const r = resolveInternal(f, u);
      if (r.error) problems.push(`${page}: ${r.error}`);
    }
  }
  for (const m of html.matchAll(/url\((['"]?)(https?:)?\/\/[^)]+\)/gi)) problems.push(`${page}: CSS url() from another host: ${m[0]}`);
}
for (const f of files.filter((f) => f.endsWith('.css') || f.endsWith('.js'))) {
  const text = fs.readFileSync(f, 'utf8');
  for (const m of text.matchAll(/url\((['"]?)(https?:)?\/\/[^)'"]+/gi)) problems.push(`${path.relative(dist, f)}: url() from another host: ${m[0]}`);
  for (const m of text.matchAll(/@import\s+(url\()?['"]?https?:\/\//gi)) problems.push(`${path.relative(dist, f)}: @import from another host`);
}

console.log(`Checked ${htmlFiles.length} pages; ${externalLinks.size} distinct external links.`);
if (external) {
  let n = 0;
  for (const [u, page] of externalLinks) {
    let status;
    for (const method of ['HEAD', 'GET']) {
      try {
        const res = await fetch(u, { method, redirect: 'follow', headers: { 'User-Agent': 'sightglass-site link check' }, signal: AbortSignal.timeout(20000) });
        status = res.status;
        if (status < 400) break;
      } catch (e) { status = e.name; }
    }
    n++;
    if (!(typeof status === 'number' && status < 400)) problems.push(`${page}: external link ${u} answered ${status}`);
  }
  console.log(`External links checked: ${n}.`);
}
if (problems.length) { console.error(problems.join('\n')); console.error(`\n${problems.length} problem(s).`); process.exit(1); }
console.log('No problems found.');
