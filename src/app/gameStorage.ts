import {
  BUILT_IN_GAMES,
  cloneGameData,
  CustomTileLayerDef,
  DEFAULT_GAME_DATA,
  getGameDebris,
  getGameObstacles,
  HERO_CONFIGS,
  GameBuildings,
  GameData,
  TerrainTileLayerSettings,
  resolveHeroConfigsFromGameData,
  syncClosedRegionFlags,
} from './constants';
import {
  extractSpriteSheetEntries,
  normalizeSpriteCategory,
  type SpriteCollectionManifest,
  type SpriteSheetEntry,
} from './atlas';
import { isValidGameActionRuleArray } from './gameActions';
import {
  isValidGameScriptsZipDataUrl,
  packScriptsZipDataUrlSync,
  resolveGameScripts,
} from './gameScriptsZip';
import type { HeroId } from './types';
import { isValidFrameAnimationLibrary } from './frameAnimations';
import { isValidUiFlowGraph } from './uiFlow';

export const CUSTOM_GAMES_STORAGE_KEY = 'cardridge_custom_games_v1';
const LEGACY_CUSTOM_GAMES_STORAGE_KEY = '2dmoba_custom_games_v1';

export interface InGameEntry {
  gameData: GameData;
  builtIn: boolean;
}

export interface ImportedGameCandidate {
  id: string;
  gameData: GameData;
  sourceKind: 'game' | 'save';
  sourceLabel: string;
  subtitle: string;
}

const BUILT_IN_IDS = new Set(BUILT_IN_GAMES.map((m) => m.id));

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isPoint(val: unknown): boolean {
  return isRecord(val) && Number.isFinite(val.x) && Number.isFinite(val.y);
}

function validPattern(pattern: unknown): boolean {
  return pattern === 'random' || pattern === 'chess' || pattern === 'autotile';
}

function validTileSettings(settings: unknown): boolean {
  if (settings === undefined) return true;
  if (!isRecord(settings)) return false;
  return (
    Array.isArray((settings as unknown as TerrainTileLayerSettings).sprites) &&
    typeof (settings as unknown as TerrainTileLayerSettings).procedural === 'boolean' &&
    validPattern((settings as unknown as TerrainTileLayerSettings).pattern) &&
    ((settings as unknown as TerrainTileLayerSettings).autotileSetId === undefined ||
      typeof (settings as unknown as TerrainTileLayerSettings).autotileSetId === 'string') &&
    ((settings as unknown as TerrainTileLayerSettings).blocksPathfinding === undefined ||
      typeof (settings as unknown as TerrainTileLayerSettings).blocksPathfinding === 'boolean') &&
    ((settings as unknown as TerrainTileLayerSettings).label === undefined ||
      typeof (settings as unknown as TerrainTileLayerSettings).label === 'string')
  );
}

export function isValidGameJson(raw: unknown): raw is GameData {
  if (!isRecord(raw)) return false;
  const candidate = raw as Partial<GameData> & { structures?: GameData['structures'] };
  const buildings = candidate.buildings ?? candidate.structures;
  const lane = candidate.lane;
  const pathfinding = candidate.pathfinding;
  const layerSettings = candidate.editorLayers;

  const validCustomTileLayers =
    layerSettings?.tiles?.customLayers === undefined ||
    (Array.isArray(layerSettings.tiles.customLayers) &&
      layerSettings.tiles.customLayers.every(
        (layer: CustomTileLayerDef) =>
          Boolean(layer) &&
          typeof layer.id === 'string' &&
          typeof layer.name === 'string' &&
          (layer.visible === undefined || typeof layer.visible === 'boolean') &&
          typeof layer.procedural === 'boolean' &&
          Array.isArray(layer.sprites) &&
          validPattern(layer.pattern) &&
          Array.isArray(layer.tiles) &&
          layer.tiles.every((row) => typeof row === 'string') &&
          (layer.autotileSetId === undefined || typeof layer.autotileSetId === 'string') &&
          (layer.blocksPathfinding === undefined || typeof layer.blocksPathfinding === 'boolean')
      ));

  const validLayers =
    layerSettings === undefined ||
    (Array.isArray(layerSettings.tiles?.sprites) &&
      typeof layerSettings.tiles.procedural === 'boolean' &&
      validPattern(layerSettings.tiles.pattern) &&
      validTileSettings(layerSettings.tiles.grass) &&
      validTileSettings(layerSettings.tiles.lane) &&
      (layerSettings.tiles.laneDeleted === undefined ||
        typeof layerSettings.tiles.laneDeleted === 'boolean') &&
      validCustomTileLayers &&
      Array.isArray(layerSettings.path?.sprites) &&
      typeof layerSettings.path.width === 'number' &&
      layerSettings.path.width > 0 &&
      typeof layerSettings.path.procedural === 'boolean' &&
      validPattern(layerSettings.path.pattern) &&
      Array.isArray(layerSettings.objects?.unitTypes) &&
      typeof layerSettings.objects.procedural === 'boolean' &&
      Number.isFinite(layerSettings.objects.spreadCount) &&
      validPattern(layerSettings.objects.pattern));

  const validProceduralObjects =
    candidate.proceduralObjects === undefined ||
    (Array.isArray(candidate.proceduralObjects) &&
      candidate.proceduralObjects.every(
        (object) =>
          isRecord(object) &&
          typeof object.id === 'string' &&
          typeof object.itemId === 'string' &&
          Number.isFinite(object.x) &&
          Number.isFinite(object.y)
      ));

  const validCustomSprites =
    candidate.customSprites === undefined ||
    (isRecord(candidate.customSprites) &&
      Object.entries(candidate.customSprites).every(
        ([key, dataUrl]) =>
          typeof key === 'string' &&
          key.trim().length > 0 &&
          typeof dataUrl === 'string' &&
          dataUrl.startsWith('data:image/png;base64,')
      ));

  const validAtlasLayout =
    candidate.atlasLayout === undefined ||
    (isRecord(candidate.atlasLayout) &&
      (Array.isArray(candidate.atlasLayout.sprites) || isRecord(candidate.atlasLayout.sprites)) &&
      typeof candidate.atlasLayout.sheetWidth === 'number' &&
      typeof candidate.atlasLayout.sheetHeight === 'number' &&
      isRecord(candidate.atlasLayout.grid));

  const validAtlasImageDataUrl =
    candidate.atlasImageDataUrl === undefined ||
    (typeof candidate.atlasImageDataUrl === 'string' &&
      candidate.atlasImageDataUrl.startsWith('data:image/png;base64,'));

  const hasProps =
    (Array.isArray(candidate.props) &&
      candidate.props.every((row) => typeof row === 'string') &&
      Array.isArray(candidate.propsLegend)) ||
    Array.isArray(candidate.obstacles);

  const hasDebris =
    candidate.debris === undefined ||
    (Array.isArray(candidate.debris) &&
      candidate.debris.every((row) => typeof row === 'string') &&
      Array.isArray(candidate.debrisLegend)) ||
    Array.isArray(candidate.floorDebris);

  const validPaths =
    candidate.paths === undefined ||
    (Array.isArray(candidate.paths) &&
      candidate.paths.every(
        (path) =>
          Boolean(path) &&
          typeof path.id === 'string' &&
          typeof path.name === 'string' &&
          Array.isArray(path.points) &&
          path.points.every(
            (pt) => Boolean(pt) && Number.isFinite(pt.x) && Number.isFinite(pt.y)
          ) &&
          (path.closed === undefined || typeof path.closed === 'boolean') &&
          (path.visible === undefined || typeof path.visible === 'boolean') &&
          (path.scatter === undefined ||
            (isRecord(path.scatter) &&
              typeof path.scatter.procedural === 'boolean' &&
              Number.isFinite(path.scatter.spreadCount) &&
              Array.isArray(path.scatter.unitTypes) &&
              validPattern(path.scatter.pattern)))
      ));

  const validActions =
    candidate.actions === undefined || isValidGameActionRuleArray(candidate.actions);

  const validScripts =
    candidate.scripts === undefined ||
    (isRecord(candidate.scripts) &&
      Object.entries(candidate.scripts).every(
        ([name, code]) => typeof name === 'string' && name.trim().length > 0 && typeof code === 'string'
      ));

  const validScriptsZip =
    candidate.scriptsZip === undefined || isValidGameScriptsZipDataUrl(candidate.scriptsZip);

  const validUiFlow =
    candidate.uiFlow === undefined || isValidUiFlowGraph(candidate.uiFlow);

  const validPlayerConfigs =
    candidate.playerConfigs === undefined || isRecord(candidate.playerConfigs);

  const validHeroConfigs =
    candidate.heroConfigs === undefined || isRecord(candidate.heroConfigs);

  const validShopItems =
    candidate.shopItems === undefined ||
    (Array.isArray(candidate.shopItems) &&
      candidate.shopItems.every(
        (item) =>
          isRecord(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.cost === 'number'
      ));

  const validUnitsTemplate =
    candidate.unitsTemplate === undefined || isRecord(candidate.unitsTemplate);

  const validCreepTemplates =
    candidate.creepTemplates === undefined || isRecord(candidate.creepTemplates);

  const validMinionTemplates =
    candidate.minionTemplates === undefined || isRecord(candidate.minionTemplates);

  const validColorPalette =
    candidate.colorPalette === undefined ||
    (Array.isArray(candidate.colorPalette) &&
      candidate.colorPalette.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)));

  const validFog =
    candidate.fog === undefined ||
    (Array.isArray(candidate.fog) &&
      candidate.fog.every((row) => typeof row === 'string' && /^[FHN]+$/.test(row)));

  const validSoundtrack =
    candidate.soundtrack === undefined ||
    (isRecord(candidate.soundtrack) &&
      Array.isArray(candidate.soundtrack.songs) &&
      candidate.soundtrack.songs.every(
        (song) =>
          isRecord(song) &&
          typeof song.id === 'string' &&
          typeof song.name === 'string' &&
          typeof song.bpm === 'number' &&
          Array.isArray(song.instruments) &&
          Array.isArray(song.notes)
      ));

  const validFrameAnimations =
    candidate.frameAnimations === undefined || isValidFrameAnimationLibrary(candidate.frameAnimations);

  return (
    typeof candidate.name === 'string' &&
    candidate.name.trim().length > 0 &&
    (candidate.thumbSprite === undefined || typeof candidate.thumbSprite === 'string') &&
    Array.isArray(candidate.terrain) &&
    candidate.terrain.length > 0 &&
    candidate.terrain.every((row) => typeof row === 'string') &&
    validFog &&
    Array.isArray(candidate.terrainLegend) &&
    hasProps &&
    hasDebris &&
    Array.isArray(candidate.camps) &&
    validLayers &&
    validProceduralObjects &&
    validCustomSprites &&
    validAtlasLayout &&
    validAtlasImageDataUrl &&
    validColorPalette &&
    validPaths &&
    (candidate.closedRegions === undefined || typeof candidate.closedRegions === 'boolean') &&
    (candidate.closedRegionsCheck === undefined ||
      typeof candidate.closedRegionsCheck === 'boolean') &&
    validActions &&
    validSoundtrack &&
    validFrameAnimations &&
    validScripts &&
    validScriptsZip &&
    validUiFlow &&
    validPlayerConfigs &&
    validHeroConfigs &&
    validShopItems &&
    validUnitsTemplate &&
    validCreepTemplates &&
    validMinionTemplates &&
    (candidate.settings === undefined || isRecord(candidate.settings)) &&
    isRecord(lane) &&
    isPoint(lane.start) &&
    isPoint(lane.end) &&
    Number.isFinite(lane.halfWidth) &&
    isRecord(pathfinding) &&
    Number.isFinite(pathfinding.cellSize) &&
    Number.isFinite(pathfinding.heroClearance) &&
    (pathfinding.enforceLaneBoundary === undefined ||
      typeof pathfinding.enforceLaneBoundary === 'boolean') &&
    isRecord(buildings) &&
    isRecord(buildings.fountains) &&
    isPoint(buildings.fountains.blue) &&
    isPoint(buildings.fountains.red) &&
    isRecord(buildings.forges) &&
    isPoint(buildings.forges.blue) &&
    isPoint(buildings.forges.red) &&
    isRecord(buildings.towers) &&
    isPoint(buildings.towers.blue) &&
    isPoint(buildings.towers.red) &&
    (buildings.landmarks === undefined || Array.isArray(buildings.landmarks))
  );
}

function isValidStoredGame(raw: unknown): raw is GameData {
  return isRecord(raw) && typeof raw.id === 'string' && raw.id.trim().length > 0 && isValidGameJson(raw);
}

export function normalizeGameDataFromJson(raw: unknown): GameData {
  if (!isValidGameJson(raw)) {
    throw new Error('File does not contain valid game data.');
  }
  const source = raw as Partial<GameData> & { structures?: GameData['structures'] };
  const buildings = source.buildings ?? source.structures;
  if (!buildings) throw new Error('Map is missing buildings data.');
  const { structures: _legacyStructures, ...rest } = source;
  const legacyBuildingKinds = new Set([
    'goldMine',
    'forgeBuilding',
    'buildingWatchtower',
  ]);
  const expandedObstacles = getGameObstacles(source as GameData);
  const expandedDebris = getGameDebris(source as GameData);
  const hasLandmarks = Array.isArray((buildings as Partial<GameBuildings>).landmarks);
  const legacyLandmarks = hasLandmarks
    ? (buildings as Partial<GameBuildings>).landmarks ?? []
    : expandedObstacles.filter((obstacle) => legacyBuildingKinds.has(obstacle.kind));
  const obstacles = hasLandmarks
    ? expandedObstacles
    : expandedObstacles.filter((obstacle) => !legacyBuildingKinds.has(obstacle.kind));
  const cleanedBuildings = { ...buildings } as Record<string, unknown>;
  delete cleanedBuildings.centerPlaza;
  const resolvedName = (source.name ?? 'Custom Game').trim() || 'Custom Game';
  const resolvedId =
    typeof source.id === 'string' && source.id.trim().length > 0
      ? source.id.trim()
      : slugifyGameName(resolvedName);

  const normalizedAtlasLayout: SpriteCollectionManifest | undefined = rest.atlasLayout
    ? {
        ...rest.atlasLayout,
        sprites: extractSpriteSheetEntries(
          rest.atlasLayout.sprites as SpriteSheetEntry[] | Record<string, SpriteSheetEntry> | undefined
        ).map((sprite) => ({
          ...sprite,
          category: normalizeSpriteCategory(sprite.category, sprite.key, sprite.autotileSlot),
        })),
      }
    : undefined;

  const resolvedScripts = resolveGameScripts(rest);
  const normalizedScriptsZip =
    rest.scriptsZip && isValidGameScriptsZipDataUrl(rest.scriptsZip)
      ? rest.scriptsZip
      : resolvedScripts
        ? packScriptsZipDataUrlSync(resolvedScripts)
        : undefined;

  const normalized = cloneGameData({
    ...rest,
    id: resolvedId,
    name: resolvedName,
    description:
      typeof source.description === 'string' && source.description.trim().length > 0
        ? source.description
        : 'Custom arena.',
    ...(normalizedAtlasLayout ? { atlasLayout: normalizedAtlasLayout } : {}),
    ...(typeof rest.atlasImageDataUrl === 'string' &&
    rest.atlasImageDataUrl.startsWith('data:image/png;base64,')
      ? { atlasImageDataUrl: rest.atlasImageDataUrl }
      : {}),
    scripts: undefined,
    scriptsZip: normalizedScriptsZip,
    ...(rest.playerConfigs !== undefined || rest.heroConfigs !== undefined
      ? { playerConfigs: resolveHeroConfigsFromGameData(rest), heroConfigs: undefined }
      : {}),
    obstacles,
    floorDebris: expandedDebris,
    buildings: {
      ...(cleanedBuildings as Omit<GameBuildings, 'landmarks'>),
      landmarks: legacyLandmarks.map((building) => ({ ...building })),
    },
  } as GameData);
  syncClosedRegionFlags(normalized);
  return normalized;
}

function formatSaveClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function loadCustomGames(): GameData[] {
  try {
    const raw =
      window.localStorage.getItem(CUSTOM_GAMES_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_CUSTOM_GAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const maps: GameData[] = [];
    for (const item of parsed) {
      if (isValidStoredGame(item) && !BUILT_IN_IDS.has(item.id)) {
        const cloned = cloneGameData(item);
        if (!cloned.scriptsZip && cloned.scripts) {
          const packed = packScriptsZipDataUrlSync(cloned.scripts);
          if (packed) cloned.scriptsZip = packed;
          delete cloned.scripts;
        }
        syncClosedRegionFlags(cloned);
        maps.push(cloned);
      }
    }
    return maps;
  } catch {
    return [];
  }
}

function persistCustomInGames(maps: GameData[]): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(CUSTOM_GAMES_STORAGE_KEY, JSON.stringify(maps));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Could not save game to browser storage: ${err.message}`
          : 'Could not save game to browser storage.',
    };
  }
}

export function getGames(): InGameEntry[] {
  return [
    ...BUILT_IN_GAMES.map((gameData) => ({ gameData: cloneGameData(gameData), builtIn: true })),
    ...loadCustomGames().map((gameData) => ({ gameData, builtIn: false })),
  ];
}

export function findGameById(gameId: string): GameData | null {
  const builtIn = BUILT_IN_GAMES.find((m) => m.id === gameId);
  if (builtIn) return cloneGameData(builtIn);
  const custom = loadCustomGames().find((m) => m.id === gameId);
  return custom ? custom : null;
}

export function getGameById(gameId: string): GameData {
  return findGameById(gameId) ?? cloneGameData(DEFAULT_GAME_DATA);
}

function extractSaveCandidate(saveRaw: unknown, index: number): ImportedGameCandidate | null {
  if (!isRecord(saveRaw) || !isRecord(saveRaw.state)) return null;
  const state = saveRaw.state;
  const meta = isRecord(saveRaw.meta) ? saveRaw.meta : null;

  let resolvedMap: GameData | null = null;
  if (state.gameData !== undefined && isValidGameJson(state.gameData)) {
    resolvedMap = normalizeGameDataFromJson(state.gameData);
  } else if (typeof state.gameId === 'string' && state.gameId.trim().length > 0) {
    resolvedMap = findGameById(state.gameId.trim());
  }
  if (!resolvedMap) return null;

  const saveName =
    typeof saveRaw.name === 'string' && saveRaw.name.trim().length > 0
      ? saveRaw.name.trim()
      : resolvedMap.name;
  const heroId = meta && typeof meta.playerHeroId === 'string' ? (meta.playerHeroId as HeroId) : null;
  const heroName = heroId && HERO_CONFIGS[heroId] ? HERO_CONFIGS[heroId].name : null;
  const matchTime =
    meta && typeof meta.matchTime === 'number' && Number.isFinite(meta.matchTime)
      ? formatSaveClock(meta.matchTime)
      : null;
  const subtitleParts = [resolvedMap.name];
  if (heroName) subtitleParts.push(heroName);
  if (matchTime) subtitleParts.push(matchTime);

  return {
    id: `save-${index}-${typeof saveRaw.id === 'string' ? saveRaw.id : resolvedMap.id}`,
    gameData: resolvedMap,
    sourceKind: 'save',
    sourceLabel: saveName,
    subtitle: subtitleParts.join(' · '),
  };
}

export function extractGameCandidatesFromJsonText(rawJsonText: string): {
  ok: boolean;
  candidates?: ImportedGameCandidate[];
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    return { ok: false, error: 'Selected file is not valid JSON.' };
  }

  const candidates: ImportedGameCandidate[] = [];

  if (Array.isArray(parsed)) {
    parsed.forEach((item, index) => {
      const fromSave = extractSaveCandidate(item, index);
      if (fromSave) {
        candidates.push(fromSave);
      } else if (isValidGameJson(item)) {
        const normalized = normalizeGameDataFromJson(item);
        candidates.push({
          id: `game-${index}-${normalized.id}`,
          gameData: normalized,
          sourceKind: 'game',
          sourceLabel: normalized.name,
          subtitle: normalized.description,
        });
      }
    });
  } else if (isRecord(parsed)) {
    if (Array.isArray(parsed.saves)) {
      parsed.saves.forEach((save, index) => {
        const candidate = extractSaveCandidate(save, index);
        if (candidate) candidates.push(candidate);
      });
      if (candidates.length === 0) {
        return {
          ok: false,
          error: 'No valid custom games were found inside this saved game file.',
        };
      }
    } else if (Array.isArray(parsed.maps)) {
      parsed.maps.forEach((item, index) => {
        if (isValidGameJson(item)) {
          const normalized = normalizeGameDataFromJson(item);
          candidates.push({
            id: `game-${index}-${normalized.id}`,
            gameData: normalized,
            sourceKind: 'game',
            sourceLabel: normalized.name,
            subtitle: normalized.description,
          });
        }
      });
    } else {
      const fromSingleSave = extractSaveCandidate(parsed, 0);
      if (fromSingleSave) {
        candidates.push(fromSingleSave);
      } else if (isValidGameJson(parsed)) {
        const normalized = normalizeGameDataFromJson(parsed);
        candidates.push({
          id: `map-0-${normalized.id}`,
          gameData: normalized,
          sourceKind: 'game',
          sourceLabel: normalized.name,
          subtitle: normalized.description,
        });
      }
    }
  }

  if (candidates.length === 0) {
    return {
      ok: false,
      error: 'Selected file does not contain a valid game JSON or saved match.',
    };
  }

  return { ok: true, candidates };
}

function slugifyGameName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'custom-game';
}

export function saveCustomGame(
  gameData: GameData,
  desiredName: string,
  sourceMapId?: string
): { ok: boolean; savedGame?: GameData; games?: InGameEntry[]; error?: string } {
  const trimmedName = desiredName.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Please enter a game name.' };
  }

  const existingCustom = loadCustomGames();
  const normalizedTargetName = trimmedName.toLowerCase();
  const matchingIndex = existingCustom.findIndex(
    (m) =>
      (sourceMapId && !BUILT_IN_IDS.has(sourceMapId) && m.id === sourceMapId && m.name.trim().toLowerCase() === normalizedTargetName) ||
      m.name.trim().toLowerCase() === normalizedTargetName
  );

  let nextId: string;
  if (matchingIndex >= 0) {
    nextId = existingCustom[matchingIndex].id;
  } else {
    const baseSlug = slugifyGameName(trimmedName);
    const candidateBase = BUILT_IN_IDS.has(baseSlug) ? `custom-${baseSlug}` : baseSlug;
    const usedIds = new Set([...BUILT_IN_IDS, ...existingCustom.map((m) => m.id)]);
    nextId = candidateBase;
    let counter = 2;
    while (usedIds.has(nextId)) {
      nextId = `${candidateBase}-${counter++}`;
    }
  }

  const savedGame = cloneGameData(gameData);
  savedGame.id = nextId;
  savedGame.name = trimmedName;
  if (!savedGame.description || savedGame.description.trim().length === 0) {
    savedGame.description = 'Custom game created in Editor.';
  }
  syncClosedRegionFlags(savedGame);

  const nextCustom = [...existingCustom];
  if (matchingIndex >= 0) {
    nextCustom[matchingIndex] = savedGame;
  } else {
    nextCustom.unshift(savedGame);
  }

  const writeRes = persistCustomInGames(nextCustom);
  if (!writeRes.ok) {
    return { ok: false, error: writeRes.error };
  }

  return {
    ok: true,
    savedGame: cloneGameData(savedGame),
    games: getGames(),
  };
}

export function deleteCustomGame(gameId: string): InGameEntry[] {
  if (BUILT_IN_IDS.has(gameId)) return getGames();
  const next = loadCustomGames().filter((m) => m.id !== gameId);
  persistCustomInGames(next);
  return getGames();
}
