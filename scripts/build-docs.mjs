// Generates the site's documentation and changelog from their single sources of truth:
//   - the Sightglass wiki (github.com/lvlohammadi/sightglass.wiki), every page, into
//     src/content/docs/docs/ with the wiki's own sidebar as src/data/docs-sidebar.json;
//   - the app repository's CHANGELOG.md, into src/content/docs/changelog.md.
// Nothing here is edited by hand: change the wiki or the CHANGELOG, then run `npm run docs`.
//
// Sources and pinned commits live in sources.json. By default the script clones the wiki
// at the pinned commit into .cache/ and fetches the CHANGELOG at the pinned app commit.
// For local work, WIKI_DIR=<path to a wiki checkout> and APP_DIR=<path to an app checkout>
// read those folders instead (whatever is checked out there).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const latestTag = JSON.parse(fs.readFileSync(path.join(root, 'src/data/releases.json'), 'utf8')).releases[0].tag.replace(/^v/, '');
const sources = JSON.parse(fs.readFileSync(path.join(root, 'sources.json'), 'utf8'));
const outDir = path.join(root, 'src/content/docs/docs');
const dataDir = path.join(root, 'src/data');

function wikiFolder() {
  if (process.env.WIKI_DIR) return { dir: path.resolve(process.env.WIKI_DIR), commit: git(['rev-parse', '--short', 'HEAD'], process.env.WIKI_DIR) + ' (local)' };
  const dir = path.join(root, '.cache/wiki');
  if (!fs.existsSync(path.join(dir, '.git'))) {
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    execFileSync('git', ['clone', '--quiet', sources.wiki.repository, dir], { stdio: 'inherit' });
  }
  try { git(['cat-file', '-e', sources.wiki.commit], dir); } catch { git(['fetch', '--quiet', 'origin'], dir); }
  git(['checkout', '--quiet', '--detach', sources.wiki.commit], dir);
  return { dir, commit: sources.wiki.commit.slice(0, 7) };
}
function git(args, cwd) { return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim(); }

const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const titleToFile = (title) => title.trim().replace(/ /g, '-');

const { dir: wikiDir, commit: wikiCommit } = wikiFolder();
const pages = fs.readdirSync(wikiDir).filter((f) => f.endsWith('.md') && !f.startsWith('_'));
const known = new Map(pages.map((f) => [f.slice(0, -3).toLowerCase(), f.slice(0, -3)]));

function linkTo(target, fromIndex) {
  const [page, anchor] = target.split('#');
  const key = titleToFile(page).toLowerCase();
  if (!known.has(key)) return null;
  const slug = key === 'home' ? '' : slugOf(known.get(key)) + '/';
  const prefix = fromIndex ? './' : '../';
  return (prefix + slug || './') + (anchor ? '#' + anchor : '');
}

function convert(md, fromIndex) {
  // Leave fenced code untouched.
  return md.split(/(```[\s\S]*?```)/g).map((part, i) => {
    if (i % 2) return part;
    return part
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, (m, t, text) => { const l = linkTo(t, fromIndex); return l ? `[${text}](${l})` : text; })
      .replace(/\[\[([^\]]+)\]\]/g, (m, t) => { const l = linkTo(t, fromIndex); return l ? `[${t}](${l})` : t; })
      .replace(/\]\(([A-Za-z][A-Za-z0-9-]*(?:#[^)\s]*)?)\)/g, (m, t) => { const l = linkTo(t, fromIndex); return l ? `](${l})` : m; });
  }).join('');
}

// Wiki images point at the app repository; the site serves its own optimised copies
// (scripts/sync-images.sh), in the dark or light rendering that matches the reader's setting.
const images = JSON.parse(fs.readFileSync(path.join(root, 'src/data/images.json'), 'utf8'));
function localImages(md, fromIndex) {
  const up = fromIndex ? '../' : '../../';
  md = md.replace(/<picture>\s*(?:<source[^>]*>\s*)*(<img[^>]*>)\s*<\/picture>/g, '$1');
  return md.replace(/<img\s+src="https:\/\/raw\.githubusercontent\.com\/lvlohammadi\/sightglass\/[^"]*\/docs\/screenshots\/(?:wiki\/)?([\w-]+)\.jpg"([^>]*)>/g, (m, file, rest) => {
    const alt = (rest.match(/alt="([^"]*)"/) || [, ''])[1];
    const width = (rest.match(/width="(\d+)"/) || [, ''])[1];
    const stem = file.replace(/-(dark|light)$/, '');
    const light = images[`${stem}-light`] ? `${stem}-light` : images[file] ? file : null;
    const dark = images[`${stem}-dark`] ? `${stem}-dark` : null;
    if (!light) return alt;
    const im = images[light];
    const style = width ? ` style="max-width:${width}px"` : '';
    const src = dark ? `<source media="(prefers-color-scheme: dark)" srcset="${up}img/${dark}.webp">` : '';
    return `<picture class="sg-wiki-img">${src}<img src="${up}img/${light}.webp" width="${im.width}" height="${im.height}" alt="${alt}" loading="lazy" decoding="async"${style}></picture>`;
  });
}

function plain(text) {
  return text.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim();
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const titles = {};
for (const file of pages) {
  const name = file.slice(0, -3);
  const isIndex = name === 'Home';
  let md = fs.readFileSync(path.join(wikiDir, file), 'utf8');
  const h1 = md.match(/^# (.+)$/m);
  const title = h1 ? h1[1].trim() : name.replace(/-/g, ' ');
  if (h1) md = md.replace(h1[0] + '\n', '');
  const firstPara = md.trim().split(/\n\s*\n/)[0] || '';
  let description = plain(firstPara);
  if (description.length > 200) description = description.slice(0, 197).replace(/\s+\S*$/, '') + '…';
  titles[name] = title;
  const body = localImages(convert(md.trim(), isIndex), isIndex);
  const source = `https://github.com/lvlohammadi/sightglass/wiki/${isIndex ? '' : name}`;
  const front = [
    '---',
    `title: ${JSON.stringify(isIndex ? 'Documentation' : title)}`,
    `description: ${JSON.stringify(description)}`,
    'editUrl: false',
    '---',
    '',
    '<!-- Generated by scripts/build-docs.mjs from the Sightglass wiki. Do not edit. -->',
    '',
  ].join('\n');
  const foot = `\n\n---\n\n<p class="sg-source">From the <a href="${source}">Sightglass wiki</a> at commit <code>${wikiCommit}</code>. Pages describe ${latestTag} and <code>main</code> after it; where a page and the app disagree, the code is the reference.</p>\n`;
  fs.writeFileSync(path.join(outDir, isIndex ? 'index.md' : slugOf(name) + '.md'), front + body + foot);
}

// The wiki's sidebar becomes the docs sidebar: bold lines are group labels.
const sidebarMd = fs.readFileSync(path.join(wikiDir, '_Sidebar.md'), 'utf8');
const groups = [];
for (const line of sidebarMd.split('\n')) {
  const label = line.match(/^\*\*([^*\[]+)\*\*\s*$/);
  if (label) { groups.push({ label: label[1].trim(), items: [] }); continue; }
  const item = line.match(/^- (?:\[\[([^\]]+)\]\]|\[([^\]]+)\]\(([^)]+)\))/);
  if (item && groups.length) {
    const target = item[1] || item[3];
    const key = titleToFile(target).toLowerCase();
    if (!known.has(key)) continue;
    const name = known.get(key);
    groups[groups.length - 1].items.push({ label: item[2] || item[1], link: `/docs/${slugOf(name)}/` });
  }
}
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(path.join(dataDir, 'docs-sidebar.json'), JSON.stringify(groups, null, 2) + '\n');

// Changelog from the app repository.
let changelog;
if (process.env.APP_DIR) changelog = fs.readFileSync(path.join(process.env.APP_DIR, 'CHANGELOG.md'), 'utf8');
else {
  const url = `https://raw.githubusercontent.com/lvlohammadi/sightglass/${sources.app.commit}/CHANGELOG.md`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`could not fetch ${url}: ${res.status}`);
  changelog = await res.text();
}
changelog = changelog.replace(/^# Changelog\s*\n/, '')
  .replace(/^## \[([^\]]+)\](?: - (\S+))?/gm, (m, v, d) => `## ${v}${d ? ` · ${d}` : ''}`)
  .replace(/`(docs\/[\w./-]+\.md)`/g, '[`$1`](https://github.com/lvlohammadi/sightglass/blob/main/$1)');
fs.writeFileSync(path.join(root, 'src/content/docs/changelog.md'), [
  '---', 'title: Changelog', 'description: "Every change a user would notice, by version, from the repository\'s CHANGELOG.md."', 'editUrl: false', '---', '',
  '<!-- Generated by scripts/build-docs.mjs from CHANGELOG.md in the app repository. Do not edit. -->', '',
  `<p class="sg-lede">Generated from <a href="https://github.com/lvlohammadi/sightglass/blob/main/CHANGELOG.md">CHANGELOG.md</a> at commit <code>${process.env.APP_DIR ? 'local checkout' : sources.app.commit.slice(0, 7)}</code>. Changes under <strong>Unreleased</strong> are on <code>main</code> but not in a published release yet. Downloads and checksums are on the <a href="../download/">download page</a>.</p>`, '',
  changelog.trim(), ''].join('\n'));

console.log(`docs: ${pages.length} wiki pages at ${wikiCommit}, ${groups.length} sidebar groups; changelog written`);
