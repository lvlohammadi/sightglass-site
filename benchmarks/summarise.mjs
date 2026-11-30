// Turns benchmarks/results/raw.txt (lines printed by measure-monitor.sh) into
// src/data/benchmarks.json for the Benchmarks page. Run: node benchmarks/summarise.mjs
import fs from 'node:fs';

// Keep personal paths out of the published raw files.
for (const f of ['benchmarks/results/raw.txt', 'benchmarks/results/run.log']) {
  const t = fs.readFileSync(f, 'utf8').replace(/\/Users\/[^/ ]+\/Applications\//g, '~/Applications/').replace(/to \/Users\/\S.*?\.plist/g, 'to a private backup file').replace(/\/private\/tmp\/\S*?\/(SightglassBench\.app)/g, 'a-temporary-folder/$1');
  fs.writeFileSync(f, t);
}

const unq = (v) => v.replace(/\\(.)/g, '$1').replace(/^'|'$/g, '');
const runs = fs.readFileSync('benchmarks/results/raw.txt', 'utf8').trim().split('\n').map((line) => {
  const o = {};
  for (const m of line.matchAll(/(\w+)=((?:\\.|[^\s\\])+)/g)) o[m[1]] = unq(m[2]);
  return { label: o.label, app: o.label.replace(/ run \d+$/, ''), start: o.start, seconds: +o.seconds, cpu: +o.cpu_pct_one_core, peakMB: +o.footprint_peak_mb, load1Start: +o.load1_start, load1End: +o.load1_end };
});
const meta = JSON.parse(fs.readFileSync('benchmarks/results/meta.json', 'utf8'));
const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const apps = [...new Set(runs.map((r) => r.app))].map((app) => {
  const rs = runs.filter((r) => r.app === app);
  return { app, ...(meta.apps[app] ?? {}), runs: rs, cpuMedian: median(rs.map((r) => r.cpu)), cpuMin: Math.min(...rs.map((r) => r.cpu)), cpuMax: Math.max(...rs.map((r) => r.cpu)), peakMB: Math.max(...rs.map((r) => r.peakMB)), loadMin: Math.min(...rs.map((r) => r.load1Start)), loadMax: Math.max(...rs.map((r) => Math.max(r.load1Start, r.load1End))) };
});
fs.writeFileSync('src/data/benchmarks.json', JSON.stringify({ ...meta.common, apps }, null, 2) + '\n');
console.log(apps.map((a) => `${a.app}: median ${a.cpuMedian}% (${a.cpuMin}–${a.cpuMax}), peak ${a.peakMB} MB, load ${a.loadMin}–${a.loadMax}`).join('\n'));
