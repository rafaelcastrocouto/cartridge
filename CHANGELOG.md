# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.3] - 2027-01-01

### Added
- Added a welcome animation dialog (`empty_welcome`) to the Empty Starter game using the customized `$player` Cartie portrait, automatic first-play intro, a **Welcome** replay HUD button, and a gentle floating idle bob on the hero sprite.
- Added smooth entrance fade/slide and `motion` (`hop` / `shake`) beat transitions to `StoryCutsceneOverlay` (respecting `prefers-reduced-motion`).

### Fixed
- Restored the `data:application/zip;base64,` prefix on `scriptsZip` in Empty Starter and Sunny Life, added loader diagnostics in `src/app/gameScriptsZip.ts`, and guarded `StoryCutsceneOverlay` trigger beats against duplicate firing.

## [0.2.2] - 2026-12-31

### Changed
- Simplified the Start Menu CRT title to a single `<h1>` element using pure CSS borders, dark-red 3D shadow, and gradient fill (`::after`).
- Synced the Theme Studio CSS editor bi-directionally with the currently selected element's live CSS rules and Styles tab inputs (with global custom CSS in a collapsible section).

### Fixed
- Restored the full Sunny Lands (`life-sim`) sprite collection losslessly from the original sheet and spliced only the 4 blinking `avatar_*_1` frames (0 diff outside those 4 rectangles).
- Fixed Sunny Lands building click hit-testing across screen sizes by passing exact unscaled viewport dimensions to `renderScriptScreen`, adding float tolerance in `getLayout`, and picking the closest building center when hitboxes overlap.
- Fixed editor scroll positions resetting on mode switches by removing unmount/clamp overwrites in `usePersistedScroll`, `CodeMirrorPanel`, and `CssCodeEditor`, keying sidebar and tool rail containers by mode, and persisting scroll positions across Theme, HUD Icons, and Script panels.

## [0.2.1] - 2026-12-31

### Changed
- Moved the Start Menu CRT hand cursor (`ui_hand_pointer`) into `assets/sprite-collection.png/.json` and removed the duplicate yellow triangle indicator beside active menu items.
- Updated Sunny Lands theme and script defaults to pill rounding (`9999px`) so wide pause menu buttons have circular ends while square HUD buttons remain circular, and kept themed wells softly rounded (`14px`).
- Updated HUD layout button-shape helper to emit `9999px` for circular/pill buttons instead of `50%`.

### Fixed
- Restored Chess sprites in single-file production builds by importing `games/chess/chess-sprite-collection.png` and calling `hydrateBuiltInAtlas(...)` in `src/app/constants/gameState.ts`, and added safeguard comments and documentation in `src/app/constants/gameState.ts`, `vite.config.ts`, and `AGENTS.md` to prevent unhydrated built-in atlases.

## [0.2.0] - 2026-12-29

### Added
- Configurable **Camera Zoom Level** (`0.25`–`4.0`, step `0.05`) in Game Settings, applied across rendering, minimap bounds, camera panning, and pointer conversion, with Tower Defense set to `1.25`.
- **Wall rows** control for Dimetric 3/4 tile maps in the editor.
- **Ivory King Fall** and **Ebony King Fall** checkmate frame animations and capture bursts in Chess, with named `frameAnimId` playback support for scripted minion animations.
- Reusable `spawnParticleBurst` engine/script helper powering multi-layer rubble, fire/soulfire, shockwave, and smoke building destruction effects in MOBA and RTS.

### Changed
- Placed `<meta name="app-version">` directly beneath `<title>` in `src/vite_template.html` so it sits at the top of `<head>` in the generated root `index.html`.
- Standardized Sunny Life (`life-sim`) with explicit **Isometric 2:1** tile map projection metadata and inferred projection support for isometric tile legends.
- Updated editor copy from **Edit Game** to **Edit Cartridge**, stopped saving `customSprites` in game JSON (baking edited sprites directly into the sprite atlas), and pruned unused sprites across built-in atlases.

### Fixed
- Improved editor tile projection rendering with aligned 2:1 isometric sprites, floating island slab overhang rims, projected mirror-symmetry guides, and `activeTerrain`-aware orthogonal rendering.
- Integrated Chess piece idle and end-game frame animations during gameplay by ticking `idleAnimTimer`, `frameAnimTimer`, and particles inside Chess's custom update loop.
- Fixed Empty Starter transparent hero rendering, chess piece atlas framing, and **Back to Editor** navigation from pause and game-over screens across all games.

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
