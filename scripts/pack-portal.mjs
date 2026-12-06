#!/usr/bin/env node
/** Build a relative-base offline ZIP for PLiCy or itch.
 *  Usage: node scripts/pack-portal.mjs [plicy|itch]
 *  Output: release/showa-crossroads-<target>-YYYYMMDD.zip (index.html at zip root).
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, existsSync, statSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = (process.argv[2] || 'plicy').toLowerCase();
if (target !== 'plicy' && target !== 'itch') {
  console.error('usage: node scripts/pack-portal.mjs [plicy|itch]');
  process.exit(1);
}

const ymd = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' }).slice(0, 10).replace(/-/g, '');
const outDir = join(root, 'release');
mkdirSync(outDir, { recursive: true });
const zipName = `showa-crossroads-${target}-${ymd}.zip`;
const zipPath = join(outDir, zipName);

for (const name of ['official-qr.png', 'guide-qr.png']) {
  const qr = join(root, 'scripts', name);
  if (!existsSync(qr)) {
    const r = spawnSync('python3', [join(root, 'scripts/make-official-qr.py')], { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) process.exit(r.status ?? 1);
    break;
  }
}

const work = mkdtempSync(join(tmpdir(), `showa-${target}-`));
const dist = join(work, 'dist');
const env = {
  ...process.env,
  BASE_PATH: './',
  PORTAL_BUILD: '1',
  PORTAL_LINK: '1',
};
if (target === 'plicy') env.PORTAL_TARGET = 'plicy';

function run(cmd, args, extra = {}) {
  const r = spawnSync(cmd, args, { cwd: root, env, stdio: 'inherit', ...extra });
  if (r.status !== 0) {
    rmSync(work, { recursive: true, force: true });
    process.exit(r.status ?? 1);
  }
}

// content.json is already in the tree; pack only vite-builds so we don't dirty the generated data file
run('npx', ['tsc', '--noEmit']);
run('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir']);

const index = readFileSync(join(dist, 'index.html'), 'utf8');
if (/src="\/(?!\/)/.test(index) || /href="\/(?!\/)/.test(index)) {
  console.error('absolute paths found in index.html:\n', index);
  rmSync(work, { recursive: true, force: true });
  process.exit(1);
}
if (!index.includes('./assets/index.js') || !index.includes('./assets/index.css')) {
  console.error('expected stable relative asset names in index.html:\n', index);
  rmSync(work, { recursive: true, force: true });
  process.exit(1);
}
if (index.includes('goatcounter') || index.includes('gc.zgo.at') || index.includes('a8.net') || index.includes('adsbygoogle')) {
  console.error('portal zip must not include analytics, ads, or A8:\n', index);
  rmSync(work, { recursive: true, force: true });
  process.exit(1);
}
for (const name of ['img/official-qr.png', 'img/guide-qr.png']) {
  if (!existsSync(join(dist, name))) {
    console.error('missing', name, 'in portal build');
    rmSync(work, { recursive: true, force: true });
    process.exit(1);
  }
}

if (existsSync(zipPath)) rmSync(zipPath);
const zippy = spawnSync('python3', ['-c', `
import zipfile, os, sys
root, dest = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dest, 'w', compression=zipfile.ZIP_DEFLATED) as z:
    for dirpath, _, files in os.walk(root):
        for name in files:
            full = os.path.join(dirpath, name)
            rel = os.path.relpath(full, root)
            z.write(full, rel.replace(os.sep, '/'))
            print(rel.replace(os.sep, '/'))
`, dist, zipPath], { encoding: 'utf8' });
if (zippy.status !== 0) {
  console.error(zippy.stderr || zippy.stdout);
  rmSync(work, { recursive: true, force: true });
  process.exit(zippy.status ?? 1);
}
const names = (zippy.stdout || '').trim().split('\n').filter(Boolean);
if (!names.includes('index.html')) {
  console.error('index.html is not at zip root', names.slice(0, 20));
  rmSync(work, { recursive: true, force: true });
  process.exit(1);
}
const st = statSync(zipPath);

rmSync(work, { recursive: true, force: true });
console.log(JSON.stringify({
  target,
  zip: zipPath,
  bytes: st.size,
  files: names.length,
  date: ymd,
}, null, 2));
