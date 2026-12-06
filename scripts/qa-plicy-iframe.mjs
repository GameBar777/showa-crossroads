#!/usr/bin/env node
/** Load a PLiCy-style ZIP (or built dir) from a local static server, inside an
 *  iframe sandbox without allow-popups. Assert: title button opens the official
 *  panel on pointerup, copy works, QR renders, window.open is blocked.
 *  Then inject a finished-game save, open the ending, and assert the
 *  how-to-play guide button uses the same panel on pointerup. */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdtempSync, rmSync, statSync, writeFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2];
const zipDefault = join(root, 'release', `showa-crossroads-plicy-${new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' }).slice(0, 10).replace(/-/g, '')}.zip`);
const src = arg ? resolve(arg) : zipDefault;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
};

const work = mkdtempSync(join(tmpdir(), 'showa-qa-'));
let gameDir = src;
if (src.endsWith('.zip')) {
  if (!existsSync(src)) {
    console.error('zip not found:', src);
    process.exit(1);
  }
  const r = spawnSync('unzip', ['-q', src, '-d', work], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
  gameDir = existsSync(join(work, 'index.html')) ? work : work;
} else if (!existsSync(join(src, 'index.html'))) {
  console.error('index.html not found in', src);
  process.exit(1);
}

const shell = `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"><title>PLiCy sandbox shell</title>
<style>html,body{margin:0;height:100%;background:#111}#windowCanvas{position:fixed;inset:0;z-index:5}iframe{position:fixed;inset:0;width:100%;height:100%;border:0;z-index:1}</style>
</head>
<body>
<div id="windowCanvas"></div>
<iframe id="game" src="/game/index.html" sandbox="allow-scripts allow-same-origin"></iframe>
<script>
  // Mimic PLiCy: #windowCanvas swallows the first pointerdown (and the click that would follow).
  const canvas = document.getElementById('windowCanvas');
  let swallowed = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (swallowed) return;
    swallowed = true;
    e.preventDefault();
    e.stopPropagation();
    // After eating the first down, subsequent moves/up still hit the canvas unless we hide it.
    // PLiCy leaves the game to see pointerup; drop the overlay after the first down.
    canvas.style.pointerEvents = 'none';
  }, true);
</script>
</body>
</html>`;
writeFileSync(join(work, 'shell.html'), shell);

function serve(rootDir, prefix) {
  return (req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let rel = url;
    if (prefix && rel.startsWith(prefix)) rel = rel.slice(prefix.length) || '/';
    let file = join(rootDir, rel.replace(/^\//, ''));
    if (rel.endsWith('/')) file = join(file, 'index.html');
    if (!existsSync(file) || statSync(file).isDirectory()) {
      res.statusCode = 404; res.end('not found ' + url); return;
    }
    const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
    res.setHeader('Content-Type', type);
    createReadStream(file).pipe(res);
  };
}

const server = createServer((req, res) => {
  const url = req.url || '/';
  if (url === '/' || url.startsWith('/shell')) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(shell);
    return;
  }
  if (url.startsWith('/game/')) {
    return serve(gameDir, '/game')(req, res);
  }
  res.statusCode = 404; res.end('not found');
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;
const failed = [];
const errors = [];

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  locale: 'ja-JP',
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
page.on('console', m => {
  if (m.type() !== 'error') return;
  const text = m.text();
  // Expected: sandbox without allow-popups blocks window.open
  if (text.includes('allow-popups') && text.includes('sandboxed')) return;
  errors.push('CONSOLE ' + text);
});
page.on('requestfailed', r => failed.push(r.url() + ' ' + (r.failure()?.errorText || '')));

await page.goto(base + '/shell.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
const frame = page.frameLocator('#game');
await frame.locator('#t-official').waitFor({ timeout: 30000 });
const title = await frame.locator('h1').innerText();
if (!title.includes('岐路の十年')) throw new Error('unexpected title: ' + title);

// pointerup only — no click — must open the panel (PLiCy swallows the first pointerdown / click)
const opened = await frame.locator('#t-official').evaluate((el) => {
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
  return !!document.getElementById('official-panel');
});
if (!opened) throw new Error('panel did not open on pointerup');

const panel = frame.locator('#official-panel');
await panel.waitFor({ state: 'visible' });
const urlText = await frame.locator('#opanel-url').innerText();
if (urlText !== 'https://gamebar777.github.io/showa-crossroads/') {
  throw new Error('unexpected official url: ' + urlText);
}

const qr = frame.locator('.opanel-qr');
await qr.waitFor({ state: 'visible' });
const qrOk = await qr.evaluate(async (img) => {
  if (!img.complete) {
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('qr error')); });
  }
  return img.naturalWidth > 0 && img.naturalHeight > 0 && getComputedStyle(img).display !== 'none';
});
if (!qrOk) throw new Error('QR did not render');

// The shell's #windowCanvas is still on top (we opened via dispatched pointerup, so it never hid itself).
// Disable it so later clicks reach the iframe, same as after PLiCy eats the first pointerdown.
await page.locator('#windowCanvas').evaluate(el => { el.style.pointerEvents = 'none'; });

// panel arms pointer events after 400ms
await page.waitForTimeout(500);

await frame.locator('#opanel-copy').click();
await frame.locator('#opanel-msg').filter({ hasText: /コピーしました|長押し/ }).waitFor({ timeout: 4000 });
const msg = await frame.locator('#opanel-msg').innerText();
if (!msg.includes('コピーしました') && !msg.includes('長押し')) {
  throw new Error('unexpected copy feedback: ' + msg);
}
let copied = null;
try {
  copied = await page.evaluate(async () => {
    const f = document.getElementById('game');
    const win = f && f.contentWindow;
    if (win && win.navigator.clipboard) return await win.navigator.clipboard.readText();
    return await navigator.clipboard.readText();
  });
} catch { /* may be blocked */ }
if (msg.includes('コピーしました') && copied && copied !== 'https://gamebar777.github.io/showa-crossroads/') {
  throw new Error('clipboard mismatch: ' + copied);
}

const popup = page.waitForEvent('popup', { timeout: 1500 }).then(p => p).catch(() => null);
await frame.locator('#opanel-open').click();
const popped = await popup;
if (popped) {
  await popped.close();
  throw new Error('window.open should be blocked without allow-popups');
}
const openMsg = await frame.locator('#opanel-msg').innerText();
if (!openMsg.includes('開けない場合はURLをコピー')) {
  throw new Error('missing open fallback message: ' + openMsg);
}

// no ads / a8 in the game document
const dirty = await frame.locator('body').evaluate(() => document.documentElement.innerHTML);
if (/a8\.net|adsbygoogle|goatcounter|gc\.zgo\.at/.test(dirty)) {
  throw new Error('portal build still contains ads, A8, or GoatCounter');
}

const shotDir = existsSync('/workspace/showa-shots') ? '/workspace/showa-shots' : join(root, 'release');
const shot = join(root, 'release', 'qa-plicy-iframe.png');
const officialShot = join(shotDir, 'plicy-official-panel.png');
await page.screenshot({ path: shot, fullPage: false });
await page.screenshot({ path: officialShot, fullPage: false });

// Close official panel, then jump to the ending via a finished save.
await frame.locator('#opanel-close').click();

const endingSave = JSON.stringify({
  app: 'kiro-no-junen',
  v: 1,
  st: {
    v: 1, seed: 1, rng: 1, mode: 'civ', start: 'farm_f', histMode: 'fixed',
    date: '1947-05-03',
    p: { name: '山田 花子', sex: 'f', birth: '1915-05-01', bg: 'farm_f', rank: 0, place: '東京', label: '農家' },
    s: { hp: 80, yen: 50, spirit: 60, bond: 30, rep: 40, consc: 60 },
    u: null,
    n: { cab: 45, army: 70, navy: 55, elders: 55, privy: 50, diet: 40, opinion: 50, intl: 40, econ: 50, war: 10 },
    npcs: {}, kids: [], flags: {}, items: [], fired: {}, histFired: {}, queue: [], tl: [], log: [], lives: [],
    gen: 1, over: true, dead: null, turns: 1, lastMonth: 0,
    card: {
      kind: 'end',
      lines: [{ sp: 'narr', t: '1947年5月3日。日本国憲法が施行された。' }],
      choices: [{ i: 0, icon: '🗺️', label: '年表で振り返る', tone: 'safe' }],
    },
  },
});
await frame.locator('body').evaluate((el, raw) => {
  localStorage.setItem('kiro10.save.v1', raw);
}, endingSave);
await page.locator('#game').evaluate((f) => { f.contentWindow.location.reload(); });
await frame.locator('#cont').waitFor({ timeout: 30000 });
await frame.locator('#cont').click();
await frame.locator('#e-guide').waitFor({ timeout: 15000 });
const endKicker = await frame.locator('.end .kicker').innerText();
if (!endKicker.includes('終章')) throw new Error('did not reach ending: ' + endKicker);
const guideLabel = await frame.locator('#e-guide').innerText();
if (!guideLabel.includes('遊び方ガイド（公式）')) throw new Error('unexpected guide label: ' + guideLabel);

const endingBtnShot = join(shotDir, 'plicy-ending-guide-btn.png');
await page.screenshot({ path: endingBtnShot, fullPage: false });

const guideOpened = await frame.locator('#e-guide').evaluate((el) => {
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
  return !!document.getElementById('howto-panel');
});
if (!guideOpened) throw new Error('howto panel did not open on pointerup');

const guidePanel = frame.locator('#howto-panel');
await guidePanel.waitFor({ state: 'visible' });
const guideUrlText = await frame.locator('#opanel-url').innerText();
if (guideUrlText !== 'https://gamebar777.github.io/guides/showa-crossroads/how-to-play.html') {
  throw new Error('unexpected guide url: ' + guideUrlText);
}
const guideQr = frame.locator('#howto-panel .opanel-qr');
await guideQr.waitFor({ state: 'visible' });
const guideQrOk = await guideQr.evaluate(async (img) => {
  if (!img.complete) {
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('guide qr error')); });
  }
  return img.naturalWidth > 0 && img.naturalHeight > 0 && getComputedStyle(img).display !== 'none';
});
if (!guideQrOk) throw new Error('guide QR did not render');

await page.waitForTimeout(500);
await frame.locator('#opanel-copy').click();
await frame.locator('#opanel-msg').filter({ hasText: /コピーしました|長押し/ }).waitFor({ timeout: 4000 });
const guideMsg = await frame.locator('#opanel-msg').innerText();
if (!guideMsg.includes('コピーしました') && !guideMsg.includes('長押し')) {
  throw new Error('unexpected guide copy feedback: ' + guideMsg);
}
let guideCopied = null;
try {
  guideCopied = await page.evaluate(async () => {
    const f = document.getElementById('game');
    const win = f && f.contentWindow;
    if (win && win.navigator.clipboard) return await win.navigator.clipboard.readText();
    return await navigator.clipboard.readText();
  });
} catch { /* may be blocked */ }
if (guideMsg.includes('コピーしました') && guideCopied && guideCopied !== 'https://gamebar777.github.io/guides/showa-crossroads/how-to-play.html') {
  throw new Error('guide clipboard mismatch: ' + guideCopied);
}

const guidePopup = page.waitForEvent('popup', { timeout: 1500 }).then(p => p).catch(() => null);
await frame.locator('#opanel-open').click();
const guidePopped = await guidePopup;
if (guidePopped) {
  await guidePopped.close();
  throw new Error('guide window.open should be blocked without allow-popups');
}
const guideOpenMsg = await frame.locator('#opanel-msg').innerText();
if (!guideOpenMsg.includes('開けない場合はURLをコピー')) {
  throw new Error('missing guide open fallback message: ' + guideOpenMsg);
}

const endingPanelShot = join(shotDir, 'plicy-ending-guide-panel.png');
await page.screenshot({ path: endingPanelShot, fullPage: false });

await browser.close();
server.close();
rmSync(work, { recursive: true, force: true });

const report = {
  ok: true,
  src,
  title: title.trim(),
  pointerupOpensPanel: true,
  qrRendered: true,
  copyFeedback: msg,
  clipboard: copied,
  openBlocked: true,
  openFallback: openMsg,
  endingReached: true,
  guidePointerupOpensPanel: true,
  guideQrRendered: true,
  guideCopyFeedback: guideMsg,
  guideClipboard: guideCopied,
  guideOpenBlocked: true,
  guideOpenFallback: guideOpenMsg,
  screenshot: shot,
  screenshots: [shot, officialShot, endingBtnShot, endingPanelShot],
  pageErrors: errors,
  failedRequests: failed.filter(u => !u.includes('favicon')),
};
console.log(JSON.stringify(report, null, 2));
if (errors.length) {
  console.error('page errors were reported (see above)');
  process.exit(1);
}
