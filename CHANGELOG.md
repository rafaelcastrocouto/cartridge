# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.1] - 2026-12-27

### Added
- Copies of all 7 built-in game thumbnail sprites (`moba-thumb`, `rts-thumb`, `td-thumb`, `chess-thumb`, `tetro-thumb`, `empty-thumb`, `life_thumb`) in `assets/sprite-collection.png/.json` for faster **Choose a Game** previews without decoding each game's full atlas.
- Light-theme 9-slice frame sprites (`ui_window_frame_light`, `ui_panel_frame_light`, `ui_btn_normal_light`, `ui_hero_card_frame_light`, `ui_hero_card_selected_light`) packed into `assets/sprite-collection.png/.json`.

### Changed
- Standardized game terminology from legacy `map` identifiers/keys/copy to `game` across `src/`, `src/ui.json`, built-in games, scripts, and docs to avoid confusion with tile maps.
- Updated `GamePreview` and `ScriptScreenHost` to resolve built-in thumbnails directly from `GAME_ASSET_CACHE` via `hasGameSheetSprite` / `getGameSheetSpriteDataUrl` (`src/app/sprites.ts`).
- Replaced inline SVG light-theme border frames in `src/index.css` with CSS custom properties synced from `assets/sprite-collection.png`.

### Fixed
- Fixed misplaced built-in thumbnails (and shifted `background` / light-theme frame slices) by preserving explicit `(x, y, w, h)` sprite rects in `normalizeSpriteCollectionManifest` (`src/app/atlas.ts`) instead of silently realigning or repacking `version: 2` manifests in memory.
- Fixed disappearing falling pieces in Tetro (`games/tetro/tetro.json`, `04_tetro_render.js`) by accepting numeric `(viewW, viewH)` arguments in `onRenderWorld` and computing offsets via `api.worldToScreen(0, 0, viewW, viewH)`.

## [0.1.0] - 2026-12-26

### Added
- Multi-game engine (`Engine`) and 11-mode editor supporting `empty`, `moba`, `rts`, `td`, `chess`, `tetro`, and `life-sim`.
- Shared particle sprite atlas (`assets/particle-sprites.png/.json`) with Firefly Dust, Path/Object/UI/Action mode particle emitter support, and main menu ambient particles.
- Global **Particles** toggle in Options (on by default) controlling both UI overlays and world particle emitters/bursts.
- Semantic versioning (`package.json` single source of truth, `scripts/version.mjs` bump CLI, Vite `__APP_VERSION__` + `<meta name="app-version">` injection, and Start Menu version badge).

### Changed
- Optimized particle rendering with `0.5×` pixel-upscaled overlays, pre-allocated fixed-size `ParticlePool` with `O(1)` swap-and-pop removal, auto-hidden idle overlay canvases, compiled world emitter caching, viewport culling, two-pass draw batching, and live `maxFps`/`vsync` pacing.
- Renamed Vite source HTML entry to `src/vite_template.html` and moved build output from `dist/` to `build/build.html`, keeping root `index.html` as the only `index.html`.

### Fixed
- Decoupled FPS-cap frame pacing from elapsed simulation `dt` in the main game loop, raised the pause clamp to `0.25s` with `<= 1/60s` sub-stepping, switched camera smoothing to exponential decay, and moved `moveClickPulse` timing from the renderer into `updateTransientEffects`.
