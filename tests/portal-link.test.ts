import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  stripPortalExtras, shouldStripA8Pr, shouldPortalLink, shouldPortalPanel,
} from '../scripts/strip-portal.mjs';
import {
  OFFICIAL_SITE_URL, PORTAL_BTN_TEXT, PORTAL_BTN_ID_TITLE, PORTAL_BTN_ID_ENDING,
  PORTAL_PANEL_LEAD, PORTAL_COPY_OK, PORTAL_COPY_FALLBACK, PORTAL_OPEN_FALLBACK,
  HOWTO_GUIDE_URL, HOWTO_BTN_TEXT, HOWTO_BTN_ID_ENDING, HOWTO_PANEL_ID,
  HOWTO_PANEL_TITLE, HOWTO_PANEL_LEAD,
  portalLinkHtml, guideLinkHtml, portalLinkEnabled, portalPanelFirst,
} from '../src/ui/portal-link';

const html = readFileSync('index.html', 'utf8');
const css = readFileSync('src/style.css', 'utf8');
const ui = readFileSync('src/main.ts', 'utf8');
const mod = readFileSync('src/ui/portal-link.ts', 'utf8');

describe('portal link flag', () => {
  it('is off by default and on with PORTAL_LINK=1 or PORTAL_BUILD=1', () => {
    expect(shouldPortalLink({})).toBe(false);
    expect(shouldPortalLink({ PORTAL_LINK: '1' })).toBe(true);
    expect(shouldPortalLink({ PORTAL_BUILD: '1' })).toBe(true);
    expect(shouldPortalLink({ PORTAL_LINK: '0' })).toBe(false);
    expect(shouldStripA8Pr({})).toBe(false);
    expect(shouldStripA8Pr({ A8_PR: '0' })).toBe(true);
    expect(shouldStripA8Pr({ PORTAL_BUILD: '1' })).toBe(true);
    expect(shouldPortalPanel({})).toBe(false);
    expect(shouldPortalPanel({ PORTAL_BUILD: '1' })).toBe(false);
    expect(shouldPortalPanel({ PORTAL_TARGET: 'plicy' })).toBe(true);
  });

  it('vitest / 本家相当の define では案内を出さない', () => {
    expect(portalLinkEnabled()).toBe(false);
    expect(portalPanelFirst()).toBe(false);
    expect(portalLinkHtml('title')).toBe('');
    expect(portalLinkHtml('ending')).toBe('');
    expect(portalLinkHtml('settings')).toBe('');
  });

  it('本家の終章では遊び方ガイドを通常のリンクとして出す', () => {
    const html = guideLinkHtml();
    expect(html).toContain('href="' + HOWTO_GUIDE_URL + '"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener"');
    expect(html).toContain(`id="${HOWTO_BTN_ID_ENDING}"`);
    expect(html).toContain(HOWTO_BTN_TEXT);
    expect(html).toMatch(/<a class="big portal-link-btn"/);
    expect(html).not.toContain('a8.net');
    expect(html).not.toContain('adsbygoogle');
  });
});

describe('portal button markup', () => {
  it('is a button; PLiCy opens a panel, itch tries window.open first', () => {
    expect(OFFICIAL_SITE_URL).toBe('https://gamebar777.github.io/showa-crossroads/');
    expect(PORTAL_BTN_TEXT).toBe('公式サイト（最新版）');
    expect(PORTAL_BTN_ID_TITLE).toBe('t-official');
    expect(PORTAL_BTN_ID_ENDING).toBe('e-official');
    expect(PORTAL_PANEL_LEAD).toBe('公式サイトでは最新版が遊べます');
    expect(PORTAL_COPY_OK).toBe('コピーしました');
    expect(PORTAL_COPY_FALLBACK).toBe('長押しでコピーしてください');
    expect(PORTAL_OPEN_FALLBACK).toBe('開けない場合はURLをコピーしてブラウザに貼り付けてください');
    expect(mod).toContain('button type="button"');
    expect(mod).toContain(`id="\${PORTAL_BTN_ID_TITLE}"`);
    expect(mod).toContain(`id="\${PORTAL_BTN_ID_ENDING}"`);
    expect(mod).toContain("window.open(OFFICIAL_SITE_URL, '_blank')");
    expect(mod).toContain("el.addEventListener('pointerdown', go)");
    expect(mod).toContain("el.addEventListener('mousedown', go)");
    expect(mod).toContain("el.addEventListener('pointerup', go)");
    expect(mod).toContain("el.addEventListener('click', go)");
    expect(mod).toContain("el.addEventListener('keydown', onKey)");
    expect(mod).toContain("ev.key === 'Enter' || ev.key === ' '");
    expect(mod).not.toContain('el.onclick = go');
    expect(mod).toContain('windowCanvas');
    expect(mod).not.toContain('ev?.preventDefault()');
    expect(mod).toContain('showOfficialPanel()');
    expect(mod).toContain("if (__PORTAL_PANEL__ || !openOfficialSite()) showOfficialPanel()");
    expect(mod).toContain('navigator.clipboard');
    expect(mod).toContain("execCommand('copy')");
    expect(mod).toContain('target="_blank"');
    expect(mod).toContain('img/official-qr.png');
    expect(mod).toContain('aria-label="閉じる"');
    expect(PORTAL_BTN_TEXT).not.toContain('はこちら');
    expect(mod).not.toContain('a8.net');
    expect(mod).not.toContain('adsbygoogle');
    expect(OFFICIAL_SITE_URL).not.toContain('a8');
  });
});

describe('how-to-play guide on ending', () => {
  it('uses the official guide URL, label, and the same panel machinery as the official site button', () => {
    expect(HOWTO_GUIDE_URL).toBe('https://gamebar777.github.io/guides/showa-crossroads/how-to-play.html');
    expect(HOWTO_BTN_TEXT).toBe('遊び方ガイド（公式）');
    expect(HOWTO_BTN_ID_ENDING).toBe('e-guide');
    expect(HOWTO_PANEL_ID).toBe('howto-panel');
    expect(HOWTO_PANEL_TITLE).toBe('遊び方ガイド');
    expect(HOWTO_PANEL_LEAD).toBe('公式サイトの遊び方ガイドです');
    expect(HOWTO_BTN_TEXT).not.toContain('はこちら');
    expect(HOWTO_GUIDE_URL).not.toContain('a8');
    expect(mod).toContain('img/guide-qr.png');
    expect(mod).toContain('showHowtoPanel()');
    expect(mod).toContain("if (__PORTAL_PANEL__ || !openPortalUrl(HOWTO_GUIDE_URL)) showHowtoPanel()");
    expect(mod).toContain(`id="\${HOWTO_BTN_ID_ENDING}"`);
    expect(ui).toContain('guideLinkHtml()');
  });
});

describe('official (GitHub Pages) sources stay unchanged in appearance', () => {
  it('index.html has no portal CTA, keeps GoatCounter, and has no ads or A8', () => {
    expect(html).not.toContain(PORTAL_BTN_TEXT);
    expect(html).not.toContain('t-official');
    expect(html).not.toContain('e-official');
    expect(html).toContain('goatcounter');
    expect(html).toContain('<!--goatcounter-start-->');
    expect(html).not.toContain('adsbygoogle');
    expect(html).not.toContain('a8.net');
  });

  it('title, ending and settings call the portal helpers', () => {
    expect(ui).toContain("portalLinkHtml('title')");
    expect(ui).toContain("portalLinkHtml('ending')");
    expect(ui).toContain('guideLinkHtml()');
    expect(ui).toContain("portalLinkHtml('settings')");
    expect(ui).toContain('bindPortalLinks()');
  });
});

describe('portal HTML strip', () => {
  it('PORTAL_BUILD=1 removes GoatCounter but leaves the app root', () => {
    const gone = stripPortalExtras(html, { PORTAL_BUILD: '1' });
    expect(gone).not.toContain('goatcounter');
    expect(gone).not.toContain('gc.zgo.at');
    expect(gone).toContain('<div id="app"></div>');
    expect(gone).toContain('application/ld+json');
  });

  it('A8_PR=0 also strips GoatCounter, default env strips nothing', () => {
    const gone = stripPortalExtras(html, { A8_PR: '0' });
    expect(gone).not.toContain('goatcounter');
    const keep = stripPortalExtras(html, {});
    expect(keep).toContain('goatcounter');
    expect(keep).toContain('gc.zgo.at');
  });
});

describe('portal styles and vite config', () => {
  it('defines the official panel and selectable URL', () => {
    expect(css).toContain('.opanel{');
    expect(css).toContain('user-select:all');
    expect(css).toContain('.portal-link-btn');
    expect(css).toContain('a.portal-link-btn');
  });

  it('portal vite config uses stable CSS/JS filenames', () => {
    const vite = readFileSync('vite.config.ts', 'utf8');
    expect(vite).toContain("entryFileNames: 'assets/index.js'");
    expect(vite).toContain("return 'assets/index.css'");
    expect(vite).toContain("fileName: 'img/official-qr.png'");
    expect(vite).toContain("fileName: 'img/guide-qr.png'");
    expect(vite).toContain('__PORTAL_PANEL__');
  });
});
