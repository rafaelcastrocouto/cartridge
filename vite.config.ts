import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';
import {defineConfig, normalizePath, type Plugin} from 'vite';

const rootDir = import.meta.dirname;
const pkgJson = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8')) as {
  version?: string;
};
const appVersion = typeof pkgJson.version === 'string' && pkgJson.version ? pkgJson.version : '0.0.0';

function injectVersionMeta(html: string): string {
  const metaTag = `<meta name="app-version" content="${appVersion}" />`;
  if (/<meta\s+name=["']app-version["'][^>]*>/i.test(html)) {
    return html.replace(/<meta\s+name=["']app-version["'][^>]*>/i, metaTag);
  }
  return html.replace('</head>', () => `    ${metaTag}\n  </head>`);
}

function readMenuBackgroundDataUrl(filename = 'assets/menu-background.jpg'): string {
  const bgPath = path.resolve(rootDir, filename);
  if (!fs.existsSync(bgPath)) {
    throw new Error(`Missing ${filename} required for initial HTML backdrop.`);
  }
  return `data:image/jpeg;base64,${fs.readFileSync(bgPath).toString('base64')}`;
}

function buildMenuBackgroundStyleTag(nightDataUrl: string, dayDataUrl: string): string {
  return `<style id="cartridge-menu-bg-style">:root{--cartridge-menu-bg-night:url("${nightDataUrl}");--cartridge-menu-bg-day:url("${dayDataUrl}");--cartridge-menu-bg:var(--cartridge-menu-bg-night);}:root[data-ui-theme="light"]{--cartridge-menu-bg:var(--cartridge-menu-bg-day);}</style>`;
}

function injectMenuBackgroundStyle(html: string, nightDataUrl: string, dayDataUrl: string): string {
  const styleTag = buildMenuBackgroundStyleTag(nightDataUrl, dayDataUrl);
  if (/<style\s+id=["']cartridge-menu-bg-style["'][^>]*>[\s\S]*?<\/style>/i.test(html)) {
    return html.replace(
      /<style\s+id=["']cartridge-menu-bg-style["'][^>]*>[\s\S]*?<\/style>/i,
      () => styleTag
    );
  }
  return html.replace('</head>', () => `    ${styleTag}\n  </head>`);
}

function wrapBase64(b64: string, width = 76): string {
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += width) {
    lines.push(b64.slice(i, i + width));
  }
  return lines.join('\n');
}

function collectProjectTextFiles(): Array<{ zipPath: string; content: string }> {
  const files: Array<{ zipPath: string; content: string }> = [];
  const seen = new Set<string>();

  const addFile = (absPath: string) => {
    if (!fs.existsSync(absPath)) return;
    const stat = fs.statSync(absPath);
    if (!stat.isFile()) return;
    const rel = normalizePath(path.relative(rootDir, absPath));
    if (!rel || seen.has(rel)) return;
    seen.add(rel);
    files.push({ zipPath: `project/${rel}`, content: fs.readFileSync(absPath, 'utf8') });
  };

  const srcExts = new Set(['.ts', '.tsx', '.css', '.html', '.md', '.json']);
  const walkDir = (dir: string, allowedExts: Set<string>) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist' || entry.name === 'build') {
          continue;
        }
        walkDir(full, allowedExts);
      } else if (allowedExts.has(path.extname(entry.name))) {
        addFile(full);
      }
    }
  };

  walkDir(path.resolve(rootDir, 'src'), srcExts);
  addFile(path.resolve(rootDir, 'assets/sprite-collection.json'));
  addFile(path.resolve(rootDir, 'assets/particle-sprites.json'));

  const gamesDir = path.resolve(rootDir, 'games');
  if (fs.existsSync(gamesDir)) {
    for (const entry of fs.readdirSync(gamesDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const subDir = path.join(gamesDir, entry.name);
      for (const f of fs.readdirSync(subDir, { withFileTypes: true })) {
        if (f.isFile() && f.name.endsWith('-sprite-collection.json')) {
          addFile(path.join(subDir, f.name));
        }
      }
    }
  }

  for (const rootFile of [
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'metadata.json',
    'AGENTS.md',
    'README.md',
    'LICENSE',
  ]) {
    addFile(path.resolve(rootDir, rootFile));
  }

  return files;
}

function buildBootHtml(zipBase64: string, menuBgDataUrl: string, menuBgDayDataUrl: string): string {
  const wrappedDataUrl = `data:application/zip;base64,\n${wrapBase64(zipBase64)}`;
  const bootScript = `(() => {
  const bootEl = document.getElementById('cartridge-boot');
  const barEl = document.getElementById('cb-bar-fill');
  const trackEl = document.getElementById('cb-bar-track');
  const statusEl = document.getElementById('cb-status');
  const errEl = document.getElementById('cb-error');
  const errMsgEl = document.getElementById('cb-error-msg');
  const retryEl = document.getElementById('cb-retry');
  let finished = false;
  let lastPct = 0;

  const setProgress = (pct, label) => {
    const clamped = Math.max(lastPct, Math.min(100, Math.round(pct)));
    lastPct = clamped;
    if (barEl) barEl.style.width = clamped + '%';
    if (trackEl) trackEl.setAttribute('aria-valuenow', String(clamped));
    if (statusEl && label) statusEl.textContent = label;
  };

  const showError = (msg) => {
    if (errEl) errEl.hidden = false;
    if (errMsgEl) errMsgEl.textContent = msg;
    if (statusEl) statusEl.textContent = 'Boot failed';
    if (barEl) barEl.style.background = '#e03457';
  };

  if (retryEl) {
    retryEl.addEventListener('click', () => window.location.reload());
  }

  const markReady = () => {
    if (finished) return;
    finished = true;
    setProgress(100, 'Ready');
    if (bootEl) {
      bootEl.classList.add('cb-done');
      window.setTimeout(() => {
        if (bootEl.parentNode) bootEl.parentNode.removeChild(bootEl);
      }, 260);
    }
  };

  const bootState = { projectFiles: Object.create(null), markReady };
  window.__CARTRIDGE_BOOT__ = bootState;

  const nextFrame = () =>
    new Promise((resolve) => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(resolve);
      else window.setTimeout(resolve, 0);
    });

  const decodeBase64Chunked = async (rawText) => {
    const comma = rawText.indexOf(',');
    const body = (comma >= 0 ? rawText.slice(comma + 1) : rawText).replace(/\\s+/g, '');
    const len = body.length;
    if (!len || len % 4 !== 0) throw new Error('Embedded archive payload is incomplete or corrupted.');
    let pad = 0;
    if (body.charCodeAt(len - 1) === 61) pad++;
    if (body.charCodeAt(len - 2) === 61) pad++;
    const out = new Uint8Array((len * 3) / 4 - pad);
    const chunkChars = 262144;
    let outOffset = 0;
    for (let i = 0; i < len; i += chunkChars) {
      const slice = body.slice(i, Math.min(len, i + chunkChars));
      const bin = atob(slice);
      for (let j = 0; j < bin.length; j++) {
        out[outOffset++] = bin.charCodeAt(j);
      }
      setProgress(2 + ((i + slice.length) / len) * 38, 'Reading cartridge...');
      await nextFrame();
    }
    return out;
  };

  const findEocd = (bytes, view) => {
    const min = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= min; i--) {
      if (view.getUint32(i, true) === 0x06054b50) return i;
    }
    return -1;
  };

  const inflateRaw = async (compBytes) => {
    const stream = new Blob([compBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const res = await reader.read();
      if (res.done) break;
      chunks.push(res.value);
      total += res.value.byteLength;
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      merged.set(chunks[i], offset);
      offset += chunks[i].byteLength;
    }
    return merged;
  };

  const run = async () => {
    if (typeof DecompressionStream !== 'function' || typeof Blob !== 'function' || typeof URL !== 'function') {
      throw new Error('This browser lacks DecompressionStream support. Please use a modern Chrome, Firefox, Safari, or Edge browser.');
    }
    const payloadEl = document.getElementById('cartridge-payload');
    if (!payloadEl) throw new Error('Missing embedded cartridge archive.');
    const rawPayload = payloadEl.textContent || '';
    setProgress(2, 'Reading cartridge...');
    const zipBytes = await decodeBase64Chunked(rawPayload);
    payloadEl.textContent = '';

    const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
    const eocd = findEocd(zipBytes, view);
    if (eocd < 0) throw new Error('Invalid archive header.');
    const totalEntries = view.getUint16(eocd + 10, true);
    let cdOffset = view.getUint32(eocd + 16, true);
    const td = new TextDecoder('utf-8');

    const entries = [];
    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(cdOffset, true) !== 0x02014b50) {
        throw new Error('Corrupt archive directory entry.');
      }
      const method = view.getUint16(cdOffset + 10, true);
      const compSize = view.getUint32(cdOffset + 20, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localOffset = view.getUint32(cdOffset + 42, true);
      const name = td.decode(zipBytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      entries.push({ name, method, compSize, localOffset });
      cdOffset += 46 + nameLen + extraLen + commentLen;
    }

    setProgress(44, 'Unpacking assets...');
    let appCssBytes = null;
    let appJsBytes = null;

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (!entry.name.endsWith('/')) {
        if (view.getUint32(entry.localOffset, true) !== 0x04034b50) {
          throw new Error('Corrupt local file header: ' + entry.name);
        }
        const lNameLen = view.getUint16(entry.localOffset + 26, true);
        const lExtraLen = view.getUint16(entry.localOffset + 28, true);
        const dataStart = entry.localOffset + 30 + lNameLen + lExtraLen;
        const compSlice = zipBytes.subarray(dataStart, dataStart + entry.compSize);
        let dataBytes;
        if (entry.method === 0) {
          dataBytes = compSlice;
        } else if (entry.method === 8) {
          dataBytes = await inflateRaw(compSlice);
        } else {
          throw new Error('Unsupported compression method: ' + entry.method);
        }

        if (entry.name === 'app.css') {
          appCssBytes = dataBytes;
        } else if (entry.name === 'app.js') {
          appJsBytes = dataBytes;
        } else if (entry.name.startsWith('project/')) {
          bootState.projectFiles[entry.name.slice(8)] = td.decode(dataBytes);
        }
      }

      if (i === entries.length - 1 || i % 12 === 0) {
        const pct = 44 + ((i + 1) / Math.max(1, entries.length)) * 46;
        setProgress(pct, entry.name === 'app.js' ? 'Unpacking engine...' : 'Unpacking assets...');
        await nextFrame();
      }
    }

    if (!appJsBytes) throw new Error('Archive is missing app.js.');

    setProgress(92, 'Starting engine...');
    if (appCssBytes) {
      const cssUrl = URL.createObjectURL(new Blob([appCssBytes], { type: 'text/css;charset=utf-8' }));
      await new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = cssUrl;
        link.onload = resolve;
        link.onerror = resolve;
        document.head.appendChild(link);
      });
    }

    setProgress(96, 'Launching...');
    const jsUrl = URL.createObjectURL(new Blob([appJsBytes], { type: 'text/javascript;charset=utf-8' }));
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = jsUrl;
      script.onload = () => {
        URL.revokeObjectURL(jsUrl);
        resolve();
      };
      script.onerror = () => {
        URL.revokeObjectURL(jsUrl);
        reject(new Error('Failed to start unpacked application script.'));
      };
      document.body.appendChild(script);
    });

    const rootEl = document.getElementById('root');
    if (rootEl && rootEl.childNodes.length > 0) {
      markReady();
    } else if (rootEl && typeof MutationObserver === 'function') {
      const mo = new MutationObserver(() => {
        if (rootEl.childNodes.length > 0) {
          mo.disconnect();
          markReady();
        }
      });
      mo.observe(rootEl, { childList: true });
      window.setTimeout(markReady, 4000);
    } else {
      window.setTimeout(markReady, 300);
    }
  };

  run().catch((err) => {
    showError(err && err.message ? err.message : String(err));
  });
})();`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>CARTRIDGE</title>
    <meta name="app-version" content="${appVersion}" />
    <link rel="icon" type="image/x-icon" sizes="16x16 32x32" href="./assets/favicon.ico" />
    <link rel="shortcut icon" type="image/x-icon" href="./assets/favicon.ico" />
    <meta name="generated-file" content="Generated automatically from src/vite_template.html. Edit source files and run npm run build; do not edit this file directly." />
    <meta name="description" content="90s pixel-art 2D browser game engine and editor." />
    <meta property="og:title" content="CARTRIDGE" />
    <meta property="og:description" content="90s pixel-art 2D browser game engine and editor." />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" content="#1a1218" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <script>
      (() => {
        try {
          const raw = localStorage.getItem('cartridge_options_v4') || localStorage.getItem('2dmoba_options_v4');
          const parsed = raw ? JSON.parse(raw) : null;
          const mode = parsed && (parsed.uiTheme === 'light' || parsed.uiTheme === 'dark' || parsed.uiTheme === 'system')
            ? parsed.uiTheme
            : 'system';
          const resolved = mode === 'system'
            ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
            : mode;
          const root = document.documentElement;
          root.dataset.uiTheme = resolved;
          root.dataset.uiThemeMode = mode;
          if (resolved === 'dark') root.classList.add('dark');
          root.style.colorScheme = resolved;
          const meta = document.querySelector('meta[name="theme-color"]');
          if (meta) meta.setAttribute('content', resolved === 'dark' ? '#1a1218' : '#e9dcc3');
        } catch {
          document.documentElement.dataset.uiTheme = 'dark';
        }
      })();
    </script>
    <script>
      (() => {
        try {
          const scope = new URL('./', window.location.href).href;
          const faviconUrl = new URL('./assets/favicon.ico', scope).href;
          const icon = 'data:image/svg+xml,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#1a1218"/><path fill="#d29d3f" d="M12 12h40v40H12z"/><path fill="#211723" d="M20 20h24v24H20z"/></svg>'
          );
          const manifest = {
            id: scope,
            name: 'CARTRIDGE',
            short_name: 'CARTRIDGE',
            start_url: window.location.href.split('#')[0],
            scope,
            display: 'standalone',
            background_color: '#1a1218',
            theme_color: '#1a1218',
            orientation: 'any',
            icons: [
              { src: faviconUrl, sizes: '16x16 32x32', type: 'image/x-icon' },
              { src: icon, sizes: 'any', type: 'image/svg+xml' },
            ],
          };
          const link = document.createElement('link');
          link.rel = 'manifest';
          link.href = URL.createObjectURL(
            new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' })
          );
          document.head.append(link);
        } catch {}
      })();
    </script>
    ${buildMenuBackgroundStyleTag(menuBgDataUrl, menuBgDayDataUrl)}
    <style>
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background: #14101a;
        color: #f5ebd1;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      .cb-tv-bg {
        position: fixed;
        inset: 0;
        z-index: 9999;
        overflow: hidden;
        background: #14101a var(--cartridge-menu-bg) center / cover no-repeat;
        transition: opacity 220ms ease-out;
      }
      #cartridge-boot.cb-done {
        opacity: 0;
        pointer-events: none;
      }
      .cb-cover-stage {
        position: fixed;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: max(100vw, calc(100dvh * 16 / 9));
        height: max(100dvh, calc(100vw * 9 / 16));
        pointer-events: none;
      }
      .cb-tv-screen {
        position: absolute;
        left: 50%;
        top: 40.3%;
        width: 37.2%;
        height: 48.5%;
        max-width: calc(100vw - 16px);
        max-height: calc(100dvh - 64px);
        transform: translate(-50%, -50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: clamp(10px, 1.8vw, 24px) clamp(12px, 1.8vw, 26px);
        gap: clamp(10px, 2vh, 18px);
        box-sizing: border-box;
        border-radius: 18px;
        overflow: hidden;
        pointer-events: auto;
      }
      .cb-tv-screen::before {
        content: '';
        position: absolute;
        inset: 0;
        pointer-events: none;
        border-radius: 18px;
        background: repeating-linear-gradient(
          to bottom,
          rgba(255, 255, 255, 0) 0px,
          rgba(255, 255, 255, 0) 2px,
          rgba(0, 0, 0, 0.16) 3px,
          rgba(0, 0, 0, 0.16) 4px
        );
        opacity: 0.5;
      }
      .cb-tv-screen > * {
        position: relative;
        z-index: 1;
      }
      .cb-title {
        margin: 0;
        font-size: clamp(20px, 3.1vw, 40px);
        font-weight: 900;
        letter-spacing: 0.1em;
        color: #ff8282;
        text-shadow:
          -1px -1px 0 #ffd859,
           1px -1px 0 #ffd859,
          -1px  1px 0 #ffd859,
           1px  1px 0 #ffd859,
           0 4px 0 #7a1226;
      }
      .cb-track {
        width: min(260px, 82%);
        height: 16px;
        padding: 2px;
        box-sizing: border-box;
        background: rgba(12, 8, 16, 0.85);
        border: 2px solid #ffd859;
        box-shadow: 0 3px 0 #6b0e20, inset 0 2px 0 rgba(0, 0, 0, 0.6);
      }
      .cb-fill {
        width: 0%;
        height: 100%;
        background: repeating-linear-gradient(
          90deg,
          #ffd859 0px,
          #ffd859 10px,
          #ffaa3b 10px,
          #ffaa3b 12px
        );
        transition: width 120ms steps(8, end);
      }
      .cb-status {
        margin: 0;
        font-size: clamp(10px, 1.05vw, 11px);
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #ffe9b3;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
      }
      .cb-error {
        max-width: 320px;
        padding-top: 8px;
        border-top: 1px dashed rgba(255, 216, 89, 0.7);
        font-size: clamp(11px, 1.1vw, 12px);
        line-height: 1.45;
        color: #ffb4c0;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
      }
      .cb-retry {
        margin-top: 10px;
        padding: 6px 14px;
        font-family: inherit;
        font-size: 11px;
        font-weight: bold;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #1a1218;
        background: #ffd859;
        border: 2px solid #3a0612;
        box-shadow: 0 3px 0 #6b0e20;
        cursor: pointer;
      }
      .cb-retry:active {
        transform: translateY(2px);
        box-shadow: 0 1px 0 #6b0e20;
      }
      .cb-noscript-heading {
        font-size: clamp(12px, 1.4vw, 15px);
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #ffd859;
        text-shadow: 0 2px 0 #3a0612;
      }
      .cb-noscript-copy {
        margin: 0;
        max-width: 320px;
        font-size: clamp(11px, 1.15vw, 13px);
        line-height: 1.5;
        color: #f5ebd1;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
      }
    </style>
  </head>
  <body>
    <noscript>
      <div class="cb-tv-bg" role="alert">
        <div class="cb-cover-stage">
          <div class="cb-tv-screen">
            <div class="cb-title">CARTRIDGE</div>
            <div class="cb-noscript-heading">JavaScript Required</div>
            <p class="cb-noscript-copy">Enable JavaScript and reload to play and edit games.</p>
          </div>
        </div>
      </div>
    </noscript>
    <div id="cartridge-boot" class="cb-tv-bg" role="status" aria-live="polite">
      <div class="cb-cover-stage">
        <div class="cb-tv-screen">
          <h1 class="cb-title">CARTRIDGE</h1>
          <div id="cb-bar-track" class="cb-track" role="progressbar" aria-label="Loading CARTRIDGE" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <div id="cb-bar-fill" class="cb-fill"></div>
          </div>
          <p id="cb-status" class="cb-status">Initializing...</p>
          <div id="cb-error" class="cb-error" hidden>
            <div id="cb-error-msg"></div>
            <button id="cb-retry" type="button" class="cb-retry">Reload</button>
          </div>
        </div>
      </div>
    </div>
    <div id="root"></div>
    <script type="text/plain" id="cartridge-payload">${wrappedDataUrl}</script>
    <script>
${bootScript}
    </script>
  </body>
</html>
`;
}

function singleFileDevPlugin(): Plugin {
  const srcHtmlPath = path.resolve(rootDir, 'src/vite_template.html');
  const builtIndexPath = path.resolve(rootDir, 'index.html');

  return {
    name: 'single-file-dev-html',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];
        if (url === '/__standalone_index.html' && fs.existsSync(builtIndexPath)) {
          try {
            const builtHtml = fs.readFileSync(builtIndexPath, 'utf8');
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(builtHtml);
            return;
          } catch (err) {
            next(err);
            return;
          }
        }
        if ((url === '/' || url === '/index.html') && fs.existsSync(srcHtmlPath)) {
          try {
            const rawHtml = fs.readFileSync(srcHtmlPath, 'utf8');
            const bgDataUrl = readMenuBackgroundDataUrl('assets/menu-background.jpg');
            const bgDayDataUrl = readMenuBackgroundDataUrl('assets/menu-background-day.jpg');
            const withMeta = injectMenuBackgroundStyle(injectVersionMeta(rawHtml), bgDataUrl, bgDayDataUrl);
            const transformed = await server.transformIndexHtml(req.url || '/', withMeta);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html');
            res.end(transformed);
            return;
          } catch (err) {
            next(err);
            return;
          }
        }
        next();
      });
    },
  };
}

/**
 * In production builds, strips the eager `?raw` project source glob from
 * `projectZipStore.ts` so source files are not duplicated inside `app.js`.
 * Those exact UTF-8 source files are packed directly into the embedded ZIP
 * under `project/*` by `singleFileBuildPlugin` and exposed at boot through
 * `window.__CARTRIDGE_BOOT__.projectFiles`.
 */
function externalizeProjectSourcesPlugin(): Plugin {
  const targetSuffix = '/src/components/gameEditor/script/projectZipStore.ts';
  return {
    name: 'externalize-project-sources',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      const cleanId = normalizePath(id.split('?')[0]);
      if (!cleanId.endsWith(targetSuffix)) return null;
      const globRe = /const RAW_PROJECT_FILES\s*=\s*import\.meta\.glob<string>\(\s*\[[\s\S]*?\],\s*\{[\s\S]*?\}\s*\);/;
      if (!globRe.test(code)) {
        this.error('externalize-project-sources: could not locate RAW_PROJECT_FILES glob in projectZipStore.ts');
      }
      return {
        code: code.replace(globRe, 'const RAW_PROJECT_FILES: Record<string, string> = {};'),
        map: null,
      };
    },
  };
}

function singleFileBuildPlugin(): Plugin {
  return {
    name: 'single-file-build-html',
    apply: 'build',
    generateBundle: {
      order: 'post',
      async handler(_options, bundle) {
        const cssContents: string[] = [];
        const jsContents: string[] = [];

        for (const file of Object.values(bundle)) {
          if (file.type === 'chunk') {
            jsContents.push(file.code);
          } else if (file.fileName.endsWith('.css')) {
            cssContents.push(String(file.source));
          }
        }

        if (jsContents.length === 0) {
          this.error('single-file build: missing JS bundle');
        }

        const cleanedCss = cssContents
          .join('\n')
          .replace(
            /(img,svg,video,canvas,audio,iframe,embed,object\{)([^}]*?)vertical-align:middle;([^}]*display:block)/g,
            '$1$2$3'
          )
          .replace(
            /(img,svg,video,canvas,audio,iframe,embed,object\{)([^}]*?display:block;)vertical-align:middle([;}])/g,
            '$1$2$3'
          )
          .replace(/\{[^}]*-webkit-line-clamp:[^}]*\}/g, (block) => {
            if (/(?:^|[;{])line-clamp:/.test(block)) return block;
            return block.replace(/-webkit-line-clamp:([^;}]+)/, '$&;line-clamp:$1');
          });

        const appJs = jsContents.join('\n');
        const zip = new JSZip();
        zip.file('app.css', cleanedCss);
        zip.file('app.js', appJs);

        const projectFiles = collectProjectTextFiles();
        for (const pf of projectFiles) {
          zip.file(pf.zipPath, pf.content);
        }

        const zipBuf = await zip.generateAsync({
          type: 'nodebuffer',
          compression: 'DEFLATE',
          compressionOptions: { level: 9 },
        });
        const zipBase64 = zipBuf.toString('base64');
        const menuBgDataUrl = readMenuBackgroundDataUrl('assets/menu-background.jpg');
        const menuBgDayDataUrl = readMenuBackgroundDataUrl('assets/menu-background-day.jpg');
        const html = injectVersionMeta(buildBootHtml(zipBase64, menuBgDataUrl, menuBgDayDataUrl));

        // Verify outer shell is strictly ASCII and free of HTML-sensitive sequences inside executable script tags
        for (let i = 0; i < html.length; i++) {
          if (html.charCodeAt(i) > 127) {
            this.error(`single-file build: non-ASCII character at index ${i} in generated index.html`);
          }
        }
        const execScripts = html.match(/<script(?:\s+[^>]*)?>[\s\S]*?<\/script>/gi) ?? [];
        for (const block of execScripts) {
          if (/type=["']text\/plain["']/i.test(block.slice(0, 60))) continue;
          if (/<!--|<\/style/i.test(block)) {
            this.error('single-file build: unsafe HTML sequence found inside executable <script> tag');
          }
        }

        fs.writeFileSync(path.resolve(rootDir, 'index.html'), html, 'utf8');
        const fmtMb = (n: number) => `${(n / (1024 * 1024)).toFixed(2)} MB`;
        const fmtKb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
        console.log(
          `[single-file-zip] app.js=${fmtMb(Buffer.byteLength(appJs, 'utf8'))}, app.css=${fmtMb(Buffer.byteLength(cleanedCss, 'utf8'))}, menuBg=${fmtKb(Buffer.byteLength(menuBgDataUrl, 'utf8'))}, menuBgDay=${fmtKb(Buffer.byteLength(menuBgDayDataUrl, 'utf8'))}, project=${projectFiles.length} files, zip=${fmtMb(zipBuf.length)}, index.html=${fmtMb(Buffer.byteLength(html, 'utf8'))}`
        );
      },
    },
  };
}

/**
 * Strips `atlasImageDataUrl` from bundled built-in game JSON imports during build
 * whenever the embedded PNG is byte-for-byte identical to an existing file in
 * `games/<id>/*-sprite-collection.png` or `assets/sprite-collection.png`. On-disk
 * `games/<id>/<id>.json` files remain untouched and self-contained for direct
 * import/download, while runtime hydration in `src/app/constants/gameState.ts`
 * re-attaches the single shared inlined PNG URL.
 *
 * SAFEGUARD: Because this plugin only runs on `apply: 'build'`, a missing
 * `hydrateBuiltInAtlas(rawData, spriteCollectionUrl)` call will appear fine in
 * `npm run dev` yet break all sprites for that game in the production `index.html`.
 * Always add both the static PNG import and `hydrateBuiltInAtlas(...)` when adding
 * or modifying a built-in game in `src/app/constants/gameState.ts`.
 */
function dedupeBuiltInAtlasesPlugin(): Plugin {
  const gamesDir = `${normalizePath(path.resolve(rootDir, 'games'))}/`;
  const assetsDir = path.resolve(rootDir, 'assets');
  const assetShaToFile = new Map<string, string>();

  const scanSpritePngs = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanSpritePngs(full);
      } else if (
        entry.name === 'sprite-collection.png' ||
        entry.name === 'particle-sprites.png' ||
        entry.name.endsWith('-sprite-collection.png')
      ) {
        const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
        if (!assetShaToFile.has(hash)) {
          assetShaToFile.set(hash, full);
        }
      }
    }
  };

  return {
    name: 'dedupe-builtin-atlases',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      assetShaToFile.clear();
      scanSpritePngs(path.resolve(rootDir, 'games'));
      scanSpritePngs(assetsDir);
    },
    transform(code, id) {
      const cleanId = normalizePath(id.split('?')[0]);
      if (!cleanId.startsWith(gamesDir) || !cleanId.endsWith('.json')) return null;
      if (
        cleanId.endsWith('-sprite-collection.json') ||
        cleanId.endsWith('/sprite-collection.json') ||
        cleanId.endsWith('/particle-sprites.json')
      ) return null;
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(code) as Record<string, unknown>;
      } catch {
        return null;
      }
      const dataUrl = parsed.atlasImageDataUrl;
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
        return null;
      }
      const b64 = dataUrl.slice('data:image/png;base64,'.length);
      const hash = crypto.createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');
      if (!assetShaToFile.has(hash)) return null;
      delete parsed.atlasImageDataUrl;
      return {
        code: JSON.stringify(parsed),
        map: null,
      };
    },
  };
}

export default defineConfig(({command}) => {
  if (command === 'build') {
    process.env.NODE_ENV = 'production';
  }
  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      ...(command === 'build' ? { 'process.env.NODE_ENV': JSON.stringify('production') } : {}),
    },
    plugins: [
      externalizeProjectSourcesPlugin(),
      dedupeBuiltInAtlasesPlugin(),
      react(),
      tailwindcss(),
      singleFileDevPlugin(),
      singleFileBuildPlugin(),
    ],
    build:
      command === 'build'
        ? {
            write: false,
            minify: true,
            chunkSizeWarningLimit: 2048,
            assetsInlineLimit: 100_000_000,
            cssCodeSplit: false,
            rollupOptions: {
              input: path.resolve(rootDir, 'src/vite_template.html'),
              output: {
                format: 'iife',
                codeSplitting: false,
              },
            },
          }
        : undefined,
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
