/** GitHub Pages 以外（itch / PLiCy など配布ZIP）では PORTAL_BUILD=1 または A8_PR=0 で GoatCounter を除く。
 *  公式サイトへの案内は PORTAL_LINK=1 または PORTAL_BUILD=1 で有効。広告・A8 は入れない。 */
export const GOAT_BLOCK = /<!--goatcounter-start-->[\s\S]*?<!--goatcounter-end-->\s*/g;

export function shouldStripA8Pr(env = process.env) {
  return env.A8_PR === '0' || env.PORTAL_BUILD === '1';
}

export function shouldPortalLink(env = process.env) {
  return env.PORTAL_LINK === '1' || env.PORTAL_BUILD === '1';
}

/** PLiCy 配布だけ、案内ボタンは最初からゲーム内パネルを開く（window.open を枠が止めるため） */
export function shouldPortalPanel(env = process.env) {
  return env.PORTAL_TARGET === 'plicy';
}

export function stripPortalExtras(html, env = process.env) {
  if (!shouldStripA8Pr(env)) return html;
  return html.replace(GOAT_BLOCK, '');
}
