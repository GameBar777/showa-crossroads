/** PLiCy / itch など配布版だけに出す、公式サイトへの案内。本家（GitHub Pages）ビルドでは出さない。
 *  PLiCy では iframe の sandbox に allow-popups が無く、window.open が届かないことがある。
 *  そのため PLiCy（__PORTAL_PANEL__）では最初からゲーム内パネルを開き、URL のコピーや QR で案内する。
 *  itch / その他の配布ZIPは 1 回の操作で新しいタブを開き、開けなかったときだけ同じパネルを出す。
 *  終章の「遊び方ガイド（公式）」は本家でも出す。本家は通常のリンク、配布版は上と同じパネル／新規タブの仕組み。 */
export const OFFICIAL_SITE_URL = 'https://gamebar777.github.io/showa-crossroads/';
/** ボタン用の短い文言（「はこちら」は付けない） */
export const PORTAL_BTN_TEXT = '公式サイト（最新版）';
export const PORTAL_BTN_ID_TITLE = 't-official';
export const PORTAL_BTN_ID_ENDING = 'e-official';
export const PORTAL_BTN_ID_SETTINGS = 's-official';
export const OFFICIAL_PANEL_ID = 'official-panel';
export const PORTAL_PANEL_LEAD = '公式サイトでは最新版が遊べます';
export const PORTAL_COPY_OK = 'コピーしました';
export const PORTAL_COPY_FALLBACK = '長押しでコピーしてください';
export const PORTAL_OPEN_FALLBACK = '開けない場合はURLをコピーしてブラウザに貼り付けてください';

export const HOWTO_GUIDE_URL = 'https://gamebar777.github.io/guides/showa-crossroads/how-to-play.html';
export const HOWTO_BTN_TEXT = '遊び方ガイド（公式）';
export const HOWTO_BTN_ID_ENDING = 'e-guide';
export const HOWTO_PANEL_ID = 'howto-panel';
export const HOWTO_PANEL_TITLE = '遊び方ガイド';
export const HOWTO_PANEL_LEAD = '公式サイトの遊び方ガイドです';

declare const __PORTAL_LINK__: boolean;
declare const __PORTAL_PANEL__: boolean;

const BASE = (import.meta as any).env?.BASE_URL ?? './';

export function portalLinkEnabled(): boolean {
  return __PORTAL_LINK__;
}

/** PLiCy 配布だけ true。itch や本家では false。 */
export function portalPanelFirst(): boolean {
  return __PORTAL_LINK__ && __PORTAL_PANEL__;
}

export function portalLinkHtml(kind: 'title' | 'ending' | 'settings'): string {
  // __PORTAL_LINK__ が false の本家ビルドでは、この分岐ごと案内を落とす
  if (__PORTAL_LINK__) {
    if (kind === 'ending') {
      return `<button type="button" class="big portal-link-btn" id="${PORTAL_BTN_ID_ENDING}">${PORTAL_BTN_TEXT}</button>`;
    }
    if (kind === 'settings') {
      return `<button type="button" class="ghost portal-link-btn" id="${PORTAL_BTN_ID_SETTINGS}">${PORTAL_BTN_TEXT}</button>`;
    }
    return `<button type="button" class="ghost portal-link-btn" id="${PORTAL_BTN_ID_TITLE}">${PORTAL_BTN_TEXT}</button>`;
  }
  return '';
}

/** 終章に出す公式の遊び方ガイド。本家は通常のリンク、PLiCy / itch は公式サイト案内と同じボタン。 */
export function guideLinkHtml(): string {
  if (__PORTAL_LINK__) {
    return `<button type="button" class="big portal-link-btn" id="${HOWTO_BTN_ID_ENDING}">${HOWTO_BTN_TEXT}</button>`;
  }
  return `<a class="big portal-link-btn" id="${HOWTO_BTN_ID_ENDING}" href="${HOWTO_GUIDE_URL}" target="_blank" rel="noopener">${HOWTO_BTN_TEXT}</a>`;
}

type PortalDest = {
  panelId: string;
  title: string;
  lead: string;
  url: string;
  qrFile: string;
  qrAlt: string;
};

const OFFICIAL_DEST: PortalDest = {
  panelId: OFFICIAL_PANEL_ID,
  title: '公式サイト',
  lead: PORTAL_PANEL_LEAD,
  url: OFFICIAL_SITE_URL,
  qrFile: 'img/official-qr.png',
  qrAlt: '公式サイトのQRコード',
};

const HOWTO_DEST: PortalDest = {
  panelId: HOWTO_PANEL_ID,
  title: HOWTO_PANEL_TITLE,
  lead: HOWTO_PANEL_LEAD,
  url: HOWTO_GUIDE_URL,
  qrFile: 'img/guide-qr.png',
  qrAlt: '遊び方ガイドのQRコード',
};

/** メニューボタンと同じく、ユーザー操作から window.open する。枠が止めたら null。 */
export function openOfficialSite(): boolean {
  if (!__PORTAL_LINK__) return false;
  try {
    // 'noopener' を第3引数に付けると、開いても戻り値が必ず null になり、itch で成功判定できない
    const w = window.open(OFFICIAL_SITE_URL, '_blank');
    if (w) {
      try { w.opener = null; } catch { /* ignore */ }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function openPortalUrl(url: string): boolean {
  if (url === OFFICIAL_SITE_URL) return openOfficialSite();
  try {
    const w = window.open(url, '_blank');
    if (w) {
      try { w.opener = null; } catch { /* ignore */ }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function setPanelMsg(text: string): void {
  const el = document.getElementById('opanel-msg');
  if (el) el.textContent = text;
}

export function closeOfficialPanel(): void {
  document.getElementById(OFFICIAL_PANEL_ID)?.remove();
  document.getElementById(HOWTO_PANEL_ID)?.remove();
  window.removeEventListener('keydown', onPanelKey);
}

function onPanelKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    closeOfficialPanel();
  }
}

export async function copyOfficialUrl(): Promise<'ok' | 'select'> {
  return copyPortalUrl(OFFICIAL_SITE_URL);
}

async function copyPortalUrl(url: string): Promise<'ok' | 'select'> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      return 'ok';
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (ok) return 'ok';
  } catch { /* fall through */ }
  const el = document.getElementById('opanel-url');
  if (el) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }
  return 'select';
}

function showPortalPanel(dest: PortalDest): void {
  closeOfficialPanel();
  const d = document.createElement('div');
  d.id = dest.panelId;
  d.className = 'opanel';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'opanel-title');
  d.innerHTML = `<div class="opanel-card panel">
    <div class="mh"><b id="opanel-title">${dest.title}</b><button type="button" id="opanel-close" aria-label="閉じる">×</button></div>
    <div class="mb">
      <p class="opanel-lead">${dest.lead}</p>
      <a id="opanel-url" class="opanel-url" href="${dest.url}" target="_blank" rel="noopener">${dest.url}</a>
      <img class="opanel-qr" src="${BASE}${dest.qrFile}" width="112" height="112" alt="${dest.qrAlt}">
      <div class="opanel-row">
        <button type="button" id="opanel-copy">URLをコピー</button>
        <button type="button" id="opanel-open" class="primary">新しいタブで開く</button>
      </div>
      <p class="opanel-msg" id="opanel-msg" aria-live="polite"></p>
    </div>
  </div>`;
  document.documentElement.appendChild(d);
  window.addEventListener('keydown', onPanelKey);
  const qr = d.querySelector<HTMLImageElement>('.opanel-qr');
  if (qr) qr.onerror = () => { qr.style.display = 'none'; };
  // 開いた直後の同じジェスチャ（pointerup / click）がパネルに当たって閉じたり、中のボタンを押したりしない
  d.style.pointerEvents = 'none';
  const arm = () => { d.style.pointerEvents = ''; };
  window.setTimeout(arm, 400);
  document.getElementById('opanel-close')!.onclick = () => closeOfficialPanel();
  d.onclick = e => { if (e.target === d && d.style.pointerEvents !== 'none') closeOfficialPanel(); };
  document.getElementById('opanel-copy')!.onclick = () => {
    void copyPortalUrl(dest.url).then(r => setPanelMsg(r === 'ok' ? PORTAL_COPY_OK : PORTAL_COPY_FALLBACK));
  };
  document.getElementById('opanel-open')!.onclick = () => {
    if (!openPortalUrl(dest.url)) setPanelMsg(PORTAL_OPEN_FALLBACK);
  };
  document.getElementById('opanel-close')!.focus();
}

export function showOfficialPanel(): void {
  if (!__PORTAL_LINK__) return;
  showPortalPanel(OFFICIAL_DEST);
}

export function showHowtoPanel(): void {
  showPortalPanel(HOWTO_DEST);
}

function bindPortalButton(el: HTMLElement | null, go: (ev?: Event) => void): void {
  if (!el || (el as any)._portalBound) return;
  (el as any)._portalBound = true;
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      ev.stopPropagation();
      go(ev);
    }
  };
  // PLiCy の親ページ #windowCanvas が最初の pointerdown を奪い、ゲーム側には pointerup / mouseup だけが届く。
  // click は発火しないので、pointerup でも開く。pointerdown / mousedown / click / Enter / Space も受けて保険にする。
  // preventDefault はポインタには掛けない（以前 itch の判定を壊したため）。
  el.addEventListener('pointerdown', go);
  el.addEventListener('mousedown', go);
  el.addEventListener('pointerup', go);
  el.addEventListener('click', go);
  el.addEventListener('keydown', onKey);
}

export function bindPortalLinks(): void {
  let last = 0;
  const debounce = (): boolean => {
    const now = Date.now();
    if (now - last < 400) return true;
    last = now;
    return false;
  };

  if (__PORTAL_LINK__) {
    const goOfficial = (ev?: Event) => {
      ev?.stopPropagation();
      if (debounce()) return;
      // PLiCy は最初からパネル。itch はまず新しいタブ、止まれば同じパネル。
      if (__PORTAL_PANEL__ || !openOfficialSite()) showOfficialPanel();
    };
    document.querySelectorAll<HTMLElement>('.portal-link-btn').forEach(el => {
      if (el.id === HOWTO_BTN_ID_ENDING) return;
      bindPortalButton(el, goOfficial);
    });
    bindPortalButton(document.getElementById(PORTAL_BTN_ID_TITLE), goOfficial);
    bindPortalButton(document.getElementById(PORTAL_BTN_ID_ENDING), goOfficial);
  }

  const guide = document.getElementById(HOWTO_BTN_ID_ENDING);
  // 本家の <a target=_blank> はそのままブラウザに任せる
  if (guide && (__PORTAL_LINK__ || guide.tagName !== 'A')) {
    const goGuide = (ev?: Event) => {
      ev?.stopPropagation();
      if (debounce()) return;
      if (__PORTAL_PANEL__ || !openPortalUrl(HOWTO_GUIDE_URL)) showHowtoPanel();
    };
    bindPortalButton(guide, goGuide);
  }
}
