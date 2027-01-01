// IMPORTANT: Every built-in game JSON under games/<id>/<id>.json MUST have a matching
// static `*-sprite-collection.png` import below AND use `hydrateBuiltInAtlas(...)`.
// During `npm run build`, `dedupeBuiltInAtlasesPlugin()` in `vite.config.ts` strips
// `atlasImageDataUrl` from built-in game JSONs to avoid duplicating the PNG inside the
// single-file `index.html`. Skipping hydration leaves that game with NO atlas at runtime!
import chessSpriteCollectionUrl from '../../../games/chess/chess-sprite-collection.png';
import emptySpriteCollectionUrl from '../../../games/empty/empty-sprite-collection.png';
import lifeSpriteCollectionUrl from '../../../games/life-sim/life-sim-sprite-collection.png';
import mobaSpriteCollectionUrl from '../../../games/moba/moba-sprite-collection.png';
import rtsSpriteCollectionUrl from '../../../games/rts/rts-sprite-collection.png';
import tdSpriteCollectionUrl from '../../../games/td/td-sprite-collection.png';
import tetroSpriteCollectionUrl from '../../../games/tetro/tetro-sprite-collection.png';
import rawChessGameData from '../../../games/chess/chess.json';
import rawEmptyGameData from '../../../games/empty/empty.json';
import rawLifeSimGameData from '../../../games/life-sim/life-sim.json';
import rawMobaGameData from '../../../games/moba/moba.json';
import rawRtsGameData from '../../../games/rts/rts.json';
import rawTdGameData from '../../../games/td/td.json';
import rawTetroGameData from '../../../games/tetro/tetro.json';
import type { SpriteCollectionManifest } from '../atlas';
import { clampCameraZoom, setActiveCameraZoom } from '../camera';
import {
  actionRulesRequireRegionCheck,
  actionRulesRequireRegionTriggerCheck,
  cloneGameActionRules,
} from '../gameActions';
import { cloneGameScripts } from '../gameScriptsZip';
import { cloneGameThemeConfig } from '../gameTheme';
import { sfx } from '../sound';
import { setGameAtlasSheet, setGameCustomSprites } from '../sprites';
import { cloneUiFlowGraph } from '../uiFlow';
import { getGamePaths } from './gridEncoding';
import { syncPlayerConfigsFromGameData } from './playerConfigs';
import { syncShopItemsFromGameData } from './shopItems';
import type { GameData, EditorLayerSettings, GameSettings, UnitOverride } from './types';

export const DEFAULT_SETTINGS: GameSettings = {
  gameSpeedMultiplier: 1.0,
  initialMatchTime: 0,
  initialWaveTimer: 0,
  initialHeroGold: 0,
  passiveGoldAmount: 0,
  passiveGoldInterval: 1,
  recallDuration: 3.0,
  goldMineCaptureTime: 3.0,
  goldMineCooldown: 30,
  goldMineBonusGold: 0,
  goldMineBonusXp: 0,
  cameraMode: 'follow',
  cameraZoom: 1.0,
  mirrorAxis: 'diagonal_point',
  allowMouseMove: true,
  allowWasdMove: true,
  physicsEnabled: true,
  gravityEnabled: false,
  gravityStrength: 980,
  jumpImpulse: 420,
  fogOfWar: false,
  fogAutotileSetId: 'fog_auto',
  editGame: false,
};

export function getGameSettings(gameData: Pick<GameData, 'settings'> = GAME_DATA): GameSettings {
  const raw = gameData?.settings;
  if (!raw) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    gameSpeedMultiplier:
      typeof raw.gameSpeedMultiplier === 'number' && Number.isFinite(raw.gameSpeedMultiplier)
        ? Math.max(0.1, Math.min(4, raw.gameSpeedMultiplier))
        : DEFAULT_SETTINGS.gameSpeedMultiplier,
    initialMatchTime:
      typeof raw.initialMatchTime === 'number' && Number.isFinite(raw.initialMatchTime)
        ? Math.max(0, raw.initialMatchTime)
        : DEFAULT_SETTINGS.initialMatchTime,
    initialWaveTimer:
      typeof raw.initialWaveTimer === 'number' && Number.isFinite(raw.initialWaveTimer)
        ? Math.max(0, raw.initialWaveTimer)
        : DEFAULT_SETTINGS.initialWaveTimer,
    initialHeroGold:
      typeof raw.initialHeroGold === 'number' && Number.isFinite(raw.initialHeroGold)
        ? Math.max(0, Math.round(raw.initialHeroGold))
        : DEFAULT_SETTINGS.initialHeroGold,
    passiveGoldAmount:
      typeof raw.passiveGoldAmount === 'number' && Number.isFinite(raw.passiveGoldAmount)
        ? Math.max(0, raw.passiveGoldAmount)
        : DEFAULT_SETTINGS.passiveGoldAmount,
    passiveGoldInterval:
      typeof raw.passiveGoldInterval === 'number' && Number.isFinite(raw.passiveGoldInterval)
        ? Math.max(0.1, raw.passiveGoldInterval)
        : DEFAULT_SETTINGS.passiveGoldInterval,
    recallDuration:
      typeof raw.recallDuration === 'number' && Number.isFinite(raw.recallDuration)
        ? Math.max(0.2, raw.recallDuration)
        : DEFAULT_SETTINGS.recallDuration,
    goldMineCaptureTime:
      typeof raw.goldMineCaptureTime === 'number' && Number.isFinite(raw.goldMineCaptureTime)
        ? Math.max(0.2, raw.goldMineCaptureTime)
        : DEFAULT_SETTINGS.goldMineCaptureTime,
    goldMineCooldown:
      typeof raw.goldMineCooldown === 'number' && Number.isFinite(raw.goldMineCooldown)
        ? Math.max(0, raw.goldMineCooldown)
        : DEFAULT_SETTINGS.goldMineCooldown,
    goldMineBonusGold:
      typeof raw.goldMineBonusGold === 'number' && Number.isFinite(raw.goldMineBonusGold)
        ? Math.max(0, Math.round(raw.goldMineBonusGold))
        : DEFAULT_SETTINGS.goldMineBonusGold,
    goldMineBonusXp:
      typeof raw.goldMineBonusXp === 'number' && Number.isFinite(raw.goldMineBonusXp)
        ? Math.max(0, Math.round(raw.goldMineBonusXp))
        : DEFAULT_SETTINGS.goldMineBonusXp,
    cameraMode:
      raw.cameraMode === 'moba' || raw.cameraMode === 'follow' || raw.cameraMode === 'side_scroller'
        ? raw.cameraMode
        : DEFAULT_SETTINGS.cameraMode,
    cameraZoom:
      typeof raw.cameraZoom === 'number' && Number.isFinite(raw.cameraZoom)
        ? clampCameraZoom(raw.cameraZoom)
        : DEFAULT_SETTINGS.cameraZoom,
    mirrorAxis:
      raw.mirrorAxis === 'diagonal_tl_br' ||
      raw.mirrorAxis === 'diagonal_tr_bl' ||
      raw.mirrorAxis === 'horizontal' ||
      raw.mirrorAxis === 'vertical' ||
      raw.mirrorAxis === 'diagonal_point'
        ? raw.mirrorAxis
        : DEFAULT_SETTINGS.mirrorAxis,
    allowMouseMove: raw.allowMouseMove ?? DEFAULT_SETTINGS.allowMouseMove,
    allowWasdMove: raw.allowWasdMove ?? DEFAULT_SETTINGS.allowWasdMove,
    physicsEnabled:
      typeof raw.physicsEnabled === 'boolean'
        ? raw.physicsEnabled
        : DEFAULT_SETTINGS.physicsEnabled,
    gravityEnabled: raw.gravityEnabled ?? DEFAULT_SETTINGS.gravityEnabled,
    gravityStrength:
      typeof raw.gravityStrength === 'number' && Number.isFinite(raw.gravityStrength)
        ? Math.max(50, raw.gravityStrength)
        : DEFAULT_SETTINGS.gravityStrength,
    jumpImpulse:
      typeof raw.jumpImpulse === 'number' && Number.isFinite(raw.jumpImpulse)
        ? Math.max(50, raw.jumpImpulse)
        : DEFAULT_SETTINGS.jumpImpulse,
    fogOfWar: typeof raw.fogOfWar === 'boolean' ? raw.fogOfWar : DEFAULT_SETTINGS.fogOfWar,
    fogAutotileSetId:
      typeof raw.fogAutotileSetId === 'string' && raw.fogAutotileSetId.trim().length > 0
        ? raw.fogAutotileSetId.trim()
        : DEFAULT_SETTINGS.fogAutotileSetId,
    editGame: typeof raw.editGame === 'boolean' ? raw.editGame : DEFAULT_SETTINGS.editGame,
  };
}

const standaloneOverrideMaps =
  typeof window !== 'undefined'
    ? (() => {
        const w = window as unknown as {
          __CARTRIDGE_STANDALONE_MAPS__?: { defaultMap?: GameData; emptyMap?: GameData };
          __2DMOBA_STANDALONE_MAPS__?: { defaultMap?: GameData; emptyMap?: GameData };
        };
        return w.__CARTRIDGE_STANDALONE_MAPS__ ?? w.__2DMOBA_STANDALONE_MAPS__;
      })()
    : undefined;

function hydrateBuiltInAtlas(source: GameData, fallbackUrl: string): GameData {
  const copy = JSON.parse(JSON.stringify(source)) as GameData;
  if (!copy.atlasImageDataUrl && fallbackUrl.startsWith('data:image/png;base64,')) {
    copy.atlasImageDataUrl = fallbackUrl;
  }
  return copy;
}

const initialMobaGameSource = standaloneOverrideMaps?.defaultMap ?? (rawMobaGameData as unknown as GameData);
const initialEmptyGameSource = standaloneOverrideMaps?.emptyMap ?? (rawEmptyGameData as unknown as GameData);

export const DEFAULT_GAME_DATA: GameData = hydrateBuiltInAtlas(
  initialMobaGameSource,
  mobaSpriteCollectionUrl
);
export const RTS_GAME_DATA: GameData = hydrateBuiltInAtlas(
  rawRtsGameData as unknown as GameData,
  rtsSpriteCollectionUrl
);
export const TD_GAME_DATA: GameData = hydrateBuiltInAtlas(
  rawTdGameData as unknown as GameData,
  tdSpriteCollectionUrl
);
// Always hydrate built-in games with their imported PNG URL (see comment at top of file).
export const CHESS_GAME_DATA: GameData = hydrateBuiltInAtlas(
  rawChessGameData as unknown as GameData,
  chessSpriteCollectionUrl
);
export const TETRO_GAME_DATA: GameData = hydrateBuiltInAtlas(
  rawTetroGameData as unknown as GameData,
  tetroSpriteCollectionUrl
);
export const LIFE_SIM_GAME_DATA: GameData = hydrateBuiltInAtlas(
  rawLifeSimGameData as unknown as GameData,
  lifeSpriteCollectionUrl
);
export const EMPTY_GAME_DATA: GameData = hydrateBuiltInAtlas(
  initialEmptyGameSource,
  emptySpriteCollectionUrl
);

export const DEFAULT_EDITOR_GAME: GameData = EMPTY_GAME_DATA;

export const BUILT_IN_GAMES: GameData[] = [
  EMPTY_GAME_DATA,
  DEFAULT_GAME_DATA,
  RTS_GAME_DATA,
  TD_GAME_DATA,
  CHESS_GAME_DATA,
  TETRO_GAME_DATA,
  LIFE_SIM_GAME_DATA,
];

export const BUILT_IN_MAP_FILES: Record<string, GameData> = {
  'games/chess/chess.json': CHESS_GAME_DATA,
  'games/empty/empty.json': EMPTY_GAME_DATA,
  'games/life-sim/life-sim.json': LIFE_SIM_GAME_DATA,
  'games/moba/moba.json': DEFAULT_GAME_DATA,
  'games/rts/rts.json': RTS_GAME_DATA,
  'games/td/td.json': TD_GAME_DATA,
  'games/tetro/tetro.json': TETRO_GAME_DATA,
};

export const GAME_DATA = hydrateBuiltInAtlas(
  initialMobaGameSource,
  mobaSpriteCollectionUrl
);

// Canonical game-centric aliases
export const BUILT_IN_GAME_FILES = BUILT_IN_MAP_FILES;

export let HAS_CLOSED_REGIONS = false;
export let CLOSED_REGIONS_CHECK = false;
export let CLOSED_REGIONS_TRIGGER_CHECK = false;

export function computeClosedRegionFlags(
  gameData: Pick<GameData, 'paths' | 'actions'>
): {
  closedRegions: boolean;
  closedRegionsCheck: boolean;
  closedRegionsTriggerCheck: boolean;
} {
  const closedRegions = Array.isArray(gameData.paths)
    ? gameData.paths.some((p) => Boolean(p?.closed) && Array.isArray(p.points) && p.points.length >= 3)
    : false;
  const closedRegionsTriggerCheck = actionRulesRequireRegionTriggerCheck(gameData.actions);
  const closedRegionsCheck =
    closedRegionsTriggerCheck || actionRulesRequireRegionCheck(gameData.actions);
  return { closedRegions, closedRegionsCheck, closedRegionsTriggerCheck };
}

export function syncClosedRegionFlags(gameData: GameData = GAME_DATA): {
  closedRegions: boolean;
  closedRegionsCheck: boolean;
  closedRegionsTriggerCheck: boolean;
} {
  const flags = computeClosedRegionFlags(gameData);
  gameData.closedRegions = flags.closedRegions;
  gameData.closedRegionsCheck = flags.closedRegionsCheck;
  if (gameData === GAME_DATA) {
    HAS_CLOSED_REGIONS = flags.closedRegions;
    CLOSED_REGIONS_CHECK = flags.closedRegionsCheck;
    CLOSED_REGIONS_TRIGGER_CHECK = flags.closedRegionsTriggerCheck;
  }
  return flags;
}

for (const builtInMap of BUILT_IN_GAMES) {
  syncClosedRegionFlags(builtInMap);
}
syncClosedRegionFlags(GAME_DATA);

sfx.registerGameSamples(GAME_DATA.audioSamples);
sfx.setSoundtrack(GAME_DATA.soundtrack);
syncPlayerConfigsFromGameData(GAME_DATA);
syncShopItemsFromGameData(GAME_DATA);

const INITIAL_SETTINGS = getGameSettings(GAME_DATA);
setActiveCameraZoom(INITIAL_SETTINGS.cameraZoom);
export let CELL_SIZE = GAME_DATA.world.cellSize;
export let GAME_SPEED_MULTIPLIER = INITIAL_SETTINGS.gameSpeedMultiplier;
export let WORLD_TILES_X = GAME_DATA.world.tilesX;
export let WORLD_TILES_Y = GAME_DATA.world.tilesY;
export let WORLD_WIDTH = WORLD_TILES_X * CELL_SIZE;
export let WORLD_HEIGHT = WORLD_TILES_Y * CELL_SIZE;
export let GRID_COLS = WORLD_TILES_X;
export let GRID_ROWS = WORLD_TILES_Y;

export const MINION_RADIUS = 12;
export const HERO_RADIUS = 20;
export const MELEE_RANGE = 80;
export const DEFAULT_RANGE = 320;

export const LANE_START = GAME_DATA.lane.start;
export const LANE_END = GAME_DATA.lane.end;

export const BLUE_FOUNTAIN = GAME_DATA.buildings.fountains.blue;
export const RED_FOUNTAIN = GAME_DATA.buildings.fountains.red;
export const BLUE_FORGE_POS = GAME_DATA.buildings.forges.blue;
export const RED_FORGE_POS = GAME_DATA.buildings.forges.red;
export let SHOP_INTERACT_RANGE = 320;
export let MAX_HERO_ITEMS = 4;
export let RECALL_DURATION = INITIAL_SETTINGS.recallDuration;
export const BLUE_TOWER_POS = GAME_DATA.buildings.towers.blue;
export const RED_TOWER_POS = GAME_DATA.buildings.towers.red;

export let GOLD_MINE_CAPTURE_RADIUS = GAME_DATA.goldMine.captureRadius;
export let GOLD_MINE_RING_RADIUS = GAME_DATA.goldMine.ringRadius;
export let GOLD_MINE_CAPTURE_TIME = INITIAL_SETTINGS.goldMineCaptureTime;
export let GOLD_MINE_COOLDOWN = INITIAL_SETTINGS.goldMineCooldown;
export let GOLD_MINE_BONUS_GOLD = INITIAL_SETTINGS.goldMineBonusGold;
export let GOLD_MINE_BONUS_XP = INITIAL_SETTINGS.goldMineBonusXp;

export const JUNGLE_CAMPS = GAME_DATA.camps;

export function cloneGameData(source: GameData): GameData {
  const copy = JSON.parse(JSON.stringify(source)) as GameData;
  if (copy.buildings && 'centerPlaza' in copy.buildings) {
    delete (copy.buildings as unknown as Record<string, unknown>).centerPlaza;
  }
  return copy;
}

export function applyGameData(next: GameData): void {
  const nextSettings = getGameSettings(next);
  GAME_DATA.id = next.id;
  GAME_DATA.name = next.name;
  GAME_DATA.description = next.description;
  GAME_DATA.thumbSprite = next.thumbSprite;
  GAME_DATA.world = { ...next.world };
  GAME_DATA.goldMine = { ...next.goldMine };
  GAME_DATA.settings = next.settings ? { ...next.settings } : undefined;
  GAME_DATA.propDrawSizes = next.propDrawSizes
    ? (JSON.parse(JSON.stringify(next.propDrawSizes)) as Record<
        string,
        { width: number; height: number }
      >)
    : {};

  CELL_SIZE = next.world.cellSize;
  WORLD_TILES_X = next.world.tilesX;
  WORLD_TILES_Y = next.world.tilesY;
  WORLD_WIDTH = WORLD_TILES_X * CELL_SIZE;
  WORLD_HEIGHT = WORLD_TILES_Y * CELL_SIZE;
  GRID_COLS = WORLD_TILES_X;
  GRID_ROWS = WORLD_TILES_Y;
  GAME_SPEED_MULTIPLIER = nextSettings.gameSpeedMultiplier;
  setActiveCameraZoom(nextSettings.cameraZoom);
  SHOP_INTERACT_RANGE =
    next.buildings?.forges?.blue?.shopInteractRange ??
    next.buildings?.fountains?.blue?.shopInteractRange ??
    320;
  const playerCfgSource = next.playerConfigs ?? next.heroConfigs ?? {};
  const playerCfgList = Object.values(playerCfgSource);
  const firstMaxItems = playerCfgList.find(
    (h) => typeof h?.maxItems === 'number' && Number.isFinite(h.maxItems)
  )?.maxItems;
  MAX_HERO_ITEMS =
    typeof firstMaxItems === 'number' ? Math.max(0, Math.min(6, Math.round(firstMaxItems))) : 4;
  RECALL_DURATION = nextSettings.recallDuration;
  GOLD_MINE_CAPTURE_RADIUS = next.goldMine.captureRadius;
  GOLD_MINE_RING_RADIUS = next.goldMine.ringRadius;
  GOLD_MINE_CAPTURE_TIME = nextSettings.goldMineCaptureTime;
  GOLD_MINE_COOLDOWN = nextSettings.goldMineCooldown;
  GOLD_MINE_BONUS_GOLD = nextSettings.goldMineBonusGold;
  GOLD_MINE_BONUS_XP = nextSettings.goldMineBonusXp;

  GAME_DATA.atlasLayout = next.atlasLayout
    ? (JSON.parse(JSON.stringify(next.atlasLayout)) as SpriteCollectionManifest)
    : undefined;
  GAME_DATA.atlasImageDataUrl =
    typeof next.atlasImageDataUrl === 'string' &&
    next.atlasImageDataUrl.startsWith('data:image/png;base64,')
      ? next.atlasImageDataUrl
      : undefined;
  setGameAtlasSheet(GAME_DATA.atlasImageDataUrl, GAME_DATA.atlasLayout);
  GAME_DATA.customSprites = next.customSprites ? { ...next.customSprites } : undefined;
  setGameCustomSprites(GAME_DATA.customSprites);
  GAME_DATA.colorPalette = next.colorPalette ? [...next.colorPalette] : undefined;
  GAME_DATA.terrain = [...next.terrain];
  GAME_DATA.fog = next.fog ? [...next.fog] : undefined;
  GAME_DATA.terrainLegend.splice(
    0,
    GAME_DATA.terrainLegend.length,
    ...next.terrainLegend.map((entry) => ({
      ...entry,
      variants: Array.isArray(entry.variants) ? [...entry.variants] : [],
    }))
  );
  GAME_DATA.props = next.props ? [...next.props] : undefined;
  GAME_DATA.propsLegend = next.propsLegend
    ? next.propsLegend.map((entry) => ({ ...entry }))
    : undefined;
  GAME_DATA.obstacles = next.obstacles ? next.obstacles.map((o) => ({ ...o })) : undefined;
  GAME_DATA.buildings.landmarks = Array.isArray(next.buildings.landmarks)
    ? next.buildings.landmarks.map((building) => ({ ...building }))
    : [];
  GAME_DATA.editorLayers = next.editorLayers
    ? (JSON.parse(JSON.stringify(next.editorLayers)) as EditorLayerSettings)
    : undefined;
  GAME_DATA.proceduralObjects = next.proceduralObjects?.map((item) => ({ ...item }));
  GAME_DATA.camps.splice(
    0,
    GAME_DATA.camps.length,
    ...(Array.isArray(next.camps) ? next.camps.map((c) => ({ ...c })) : [])
  );
  const syncBuildingPoint = <T extends { deleted?: boolean }>(target: T, source: T) => {
    Object.assign(target, source);
    if (source.deleted) target.deleted = true;
    else delete target.deleted;
  };
  syncBuildingPoint(BLUE_FOUNTAIN, next.buildings.fountains.blue);
  syncBuildingPoint(RED_FOUNTAIN, next.buildings.fountains.red);
  syncBuildingPoint(BLUE_FORGE_POS, next.buildings.forges.blue);
  syncBuildingPoint(RED_FORGE_POS, next.buildings.forges.red);
  syncBuildingPoint(BLUE_TOWER_POS, next.buildings.towers.blue);
  syncBuildingPoint(RED_TOWER_POS, next.buildings.towers.red);
  delete (GAME_DATA.buildings as unknown as Record<string, unknown>).centerPlaza;
  Object.assign(GAME_DATA.lane.start, next.lane.start);
  Object.assign(GAME_DATA.lane.end, next.lane.end);
  GAME_DATA.lane.halfWidth = next.lane.halfWidth;
  GAME_DATA.pathfinding = {
    ...next.pathfinding,
    cellSize: CELL_SIZE,
  };
  GAME_DATA.paths = next.paths ? getGamePaths(next) : undefined;
  GAME_DATA.unitOverrides = next.unitOverrides
    ? (JSON.parse(JSON.stringify(next.unitOverrides)) as Record<string, UnitOverride>)
    : undefined;
  GAME_DATA.customUnits = next.customUnits
    ? next.customUnits.map((unit) => ({ ...unit }))
    : undefined;
  GAME_DATA.removedPaletteUnitIds = next.removedPaletteUnitIds
    ? [...next.removedPaletteUnitIds]
    : undefined;
  GAME_DATA.actions = next.actions ? cloneGameActionRules(next.actions) : undefined;
  GAME_DATA.audioSamples = next.audioSamples
    ? (JSON.parse(JSON.stringify(next.audioSamples)) as GameData['audioSamples'])
    : undefined;
  sfx.registerGameSamples(GAME_DATA.audioSamples);
  GAME_DATA.soundtrack = next.soundtrack
    ? (JSON.parse(JSON.stringify(next.soundtrack)) as GameData['soundtrack'])
    : undefined;
  sfx.setSoundtrack(GAME_DATA.soundtrack);
  GAME_DATA.frameAnimations = next.frameAnimations
    ? (JSON.parse(JSON.stringify(next.frameAnimations)) as GameData['frameAnimations'])
    : undefined;
  GAME_DATA.characterCreator = next.characterCreator
    ? (JSON.parse(JSON.stringify(next.characterCreator)) as GameData['characterCreator'])
    : undefined;
  GAME_DATA.storyScenes = next.storyScenes
    ? (JSON.parse(JSON.stringify(next.storyScenes)) as GameData['storyScenes'])
    : undefined;
  GAME_DATA.hudBadges = next.hudBadges
    ? (JSON.parse(JSON.stringify(next.hudBadges)) as GameData['hudBadges'])
    : undefined;
  GAME_DATA.theme = next.theme ? cloneGameThemeConfig(next.theme) : undefined;
  GAME_DATA.scriptsZip =
    typeof next.scriptsZip === 'string' && next.scriptsZip.length > 0
      ? next.scriptsZip
      : undefined;
  GAME_DATA.scripts = next.scripts ? cloneGameScripts(next.scripts) : undefined;
  GAME_DATA.uiFlow = next.uiFlow ? cloneUiFlowGraph(next.uiFlow) : undefined;
  GAME_DATA.controlBindings = next.controlBindings
    ? (JSON.parse(JSON.stringify(next.controlBindings)) as GameData['controlBindings'])
    : undefined;
  GAME_DATA.data = next.data
    ? (JSON.parse(JSON.stringify(next.data)) as GameData['data'])
    : undefined;
  const resolvedPlayers = next.playerConfigs ?? next.heroConfigs;
  GAME_DATA.playerConfigs = resolvedPlayers
    ? (JSON.parse(JSON.stringify(resolvedPlayers)) as GameData['playerConfigs'])
    : undefined;
  delete GAME_DATA.heroConfigs;
  GAME_DATA.shopItems = next.shopItems
    ? (JSON.parse(JSON.stringify(next.shopItems)) as GameData['shopItems'])
    : undefined;
  const mergedCreeps = next.unitsTemplate?.creeps ?? next.creepTemplates;
  const mergedMinions = next.unitsTemplate?.minions ?? next.minionTemplates;
  GAME_DATA.unitsTemplate =
    mergedCreeps || mergedMinions
      ? (JSON.parse(
          JSON.stringify({
            ...(mergedCreeps ? { creeps: mergedCreeps } : {}),
            ...(mergedMinions ? { minions: mergedMinions } : {}),
          })
        ) as GameData['unitsTemplate'])
      : undefined;
  delete GAME_DATA.creepTemplates;
  delete GAME_DATA.minionTemplates;
  syncClosedRegionFlags(GAME_DATA);
  syncPlayerConfigsFromGameData(GAME_DATA);
  syncShopItemsFromGameData(GAME_DATA);
}
