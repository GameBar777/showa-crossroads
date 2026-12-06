import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stripPortalExtras, shouldPortalLink, shouldStripA8Pr, shouldPortalPanel } from './scripts/strip-portal.mjs';

const base = process.env.BASE_PATH || '/';
const portal = shouldStripA8Pr();

export default defineConfig({
  base,
  build: portal ? {
    // PLiCy はアップロード直後に、ハッシュ付き CSS/JS がまだファイル表に無いことがある。
    // 配布ZIPでは名前を固定し、index.html と資産の組み合わせがずれないようにする。
    rollupOptions: {
      output: {
        entryFileNames: 'assets/index.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: (info) => {
          const name = (info.names && info.names[0]) || info.name || '';
          if (String(name).endsWith('.css')) return 'assets/index.css';
          return 'assets/[name][extname]';
        },
      },
    },
  } : undefined,
  define: {
    // PLiCy / itch など配布ZIPのみ公式サイト案内を出す。GitHub Pages の通常ビルドでは false。
    __PORTAL_LINK__: JSON.stringify(shouldPortalLink()),
    // PORTAL_TARGET=plicy のときだけ、案内は最初からゲーム内パネル。
    __PORTAL_PANEL__: JSON.stringify(shouldPortalPanel()),
    __PORTAL_BUILD__: JSON.stringify(shouldStripA8Pr()),
  },
  plugins: [
    { name: 'official-qr', generateBundle() {
      if (!shouldPortalLink()) return;
      const png = readFileSync(resolve('scripts/official-qr.png'));
      this.emitFile({ type: 'asset', fileName: 'img/official-qr.png', source: png });
      const guide = readFileSync(resolve('scripts/guide-qr.png'));
      this.emitFile({ type: 'asset', fileName: 'img/guide-qr.png', source: guide });
    } },
    { name: 'portal-extras', transformIndexHtml(html) { return stripPortalExtras(html); } },
  ],
});
