import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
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
            const transformed = await server.transformIndexHtml(req.url || '/', injectVersionMeta(rawHtml));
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

function singleFileBuildPlugin(): Plugin {
  return {
    name: 'single-file-build-html',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const cssContents: string[] = [];
        const jsContents: string[] = [];
        let html = '';

        for (const file of Object.values(bundle)) {
          if (file.type === 'chunk') {
            jsContents.push(file.code);
          } else if (file.fileName.endsWith('.css')) {
            cssContents.push(String(file.source));
          } else if (file.fileName.endsWith('.html')) {
            html = String(file.source);
          }
        }

        if (!html || jsContents.length === 0) {
          this.error('single-file build: missing HTML or JS');
        }

        // Remove external bundled module script, modulepreload, and local stylesheet link tags
        html = html.replace(/<script\b[^>]*type=["']module["'][^>]*>\s*<\/script>\s*/gi, '');
        html = html.replace(
          /<link\b[^>]*rel=["'](?:stylesheet|modulepreload)["'][^>]*href=["']\.?\/assets\/[^"']*["'][^>]*>\s*/gi,
          ''
        );
        html = html.replace(
          /<link\b[^>]*href=["']\.?\/assets\/[^"']*["'][^>]*rel=["'](?:stylesheet|modulepreload)["'][^>]*>\s*/gi,
          ''
        );

        // Inline CSS into <head>
        if (cssContents.length > 0) {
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
          const safeCss = cleanedCss.replace(/<\/(style)/gi, '<\\/$1');
          html = html.replace('</head>', () => `  <style>\n${safeCss}\n  </style>\n  </head>`);
        }

        // Inline classic IIFE JS bundle right before </body> so #root exists
        const safeJs = jsContents.join('\n').replace(/<\/(script)/gi, '<\\/$1');
        html = html.replace('</body>', () => `  <script>\n${safeJs}\n  </script>\n  </body>`);

        html = injectVersionMeta(html);
        fs.writeFileSync(path.resolve(rootDir, 'index.html'), html, 'utf8');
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
  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
    },
    plugins: [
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
