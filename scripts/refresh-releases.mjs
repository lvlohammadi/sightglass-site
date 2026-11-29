// Snapshots the app's GitHub releases (names, dates, assets, SHA-256 digests) into
// src/data/releases.json, which the landing, install and download pages read.
// Run it after a release: `npm run releases`. The build itself makes no network request
// for this, so the site builds offline and every figure on it is reviewable in git.
import fs from 'node:fs';

const res = await fetch('https://api.github.com/repos/lvlohammadi/sightglass/releases?per_page=30', {
  headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'sightglass-site' },
});
if (!res.ok) throw new Error(`GitHub API: ${res.status}`);
const releases = (await res.json()).filter((r) => !r.draft).map((r) => ({
  tag: r.tag_name,
  name: r.name,
  prerelease: r.prerelease,
  published: r.published_at,
  url: r.html_url,
  assets: r.assets.map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url, sha256: (a.digest || '').replace(/^sha256:/, '') || null })),
}));
const sums = {};
for (const r of releases) {
  const s = r.assets.find((a) => a.name === 'SHA256SUMS.txt');
  if (s) sums[r.tag] = (await (await fetch(s.url, { headers: { 'User-Agent': 'sightglass-site' } })).text()).trim();
}
for (const r of releases) r.sha256sums = sums[r.tag] ?? null;
fs.writeFileSync('src/data/releases.json', JSON.stringify({ fetched: new Date().toISOString(), releases }, null, 2) + '\n');
console.log(releases.map((r) => `${r.tag}: ${r.assets.map((a) => a.name).join(', ')}`).join('\n'));
