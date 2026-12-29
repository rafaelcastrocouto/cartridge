import type { GameTileMap, GameData, TileMapProjection } from './constants/types';
import { getProjectionShortBadge } from './tileProjection';
import type { UiFlowGraph, UiScreenNodeDef, UiSignalConnection } from './uiFlow';

export const MAP_SCREEN_ID_PREFIX = 'map_';

export function cloneGameTileMap(tileMap: GameTileMap): GameTileMap {
  return {
    ...tileMap,
    terrain: [...tileMap.terrain],
    terrainLegend: tileMap.terrainLegend.map((entry) => ({
      ...entry,
      variants: [...entry.variants],
    })),
    ...(tileMap.props ? { props: [...tileMap.props] } : {}),
    ...(tileMap.paintedTiles ? { paintedTiles: { ...tileMap.paintedTiles } } : {}),
    ...(tileMap.customLayerTiles
      ? {
          customLayerTiles: Object.fromEntries(
            Object.entries(tileMap.customLayerTiles).map(([k, v]) => [k, [...v]])
          ),
        }
      : {}),
  };
}

function inferTileMapProjection(gameData: GameData): TileMapProjection {
  if (
    gameData.world?.projection === 'isometric_2_1' ||
    gameData.world?.projection === 'dimetric_3_4' ||
    gameData.world?.projection === 'orthogonal'
  ) {
    return gameData.world.projection;
  }
  const legend = gameData.terrainLegend;
  if (Array.isArray(legend) && legend.length > 0) {
    const isoCount = legend.filter((entry) =>
      typeof entry.id === 'string' && entry.id.startsWith('iso_')
    ).length;
    if (isoCount >= Math.ceil(legend.length * 0.6)) {
      return 'isometric_2_1';
    }
  }
  return 'orthogonal';
}

export function synthesizeSingleTileMap(gameData: GameData): GameTileMap {
  const cellSize = gameData.world?.cellSize || 48;
  const tilesX = gameData.world?.tilesX || Math.max(1, gameData.terrain[0]?.length || 16);
  const tilesY = gameData.world?.tilesY || Math.max(1, gameData.terrain.length || 12);
  const projection = inferTileMapProjection(gameData);
  const wallRows =
    projection === 'dimetric_3_4'
      ? Math.max(0, Math.min(tilesY, Math.floor(gameData.world?.wallRows ?? 2)))
      : undefined;
  const terrain =
    gameData.terrain && gameData.terrain.length > 0
      ? [...gameData.terrain]
      : Array.from({ length: tilesY }, () => 'g'.repeat(tilesX));
  return {
    id: 'main',
    name: gameData.name ? `${gameData.name}` : 'Main Map',
    projection,
    cellSize,
    tilesX,
    tilesY,
    ...(wallRows !== undefined ? { wallRows } : {}),
    terrain,
    terrainLegend: gameData.terrainLegend.map((entry) => ({
      ...entry,
      variants: [...entry.variants],
    })),
    ...(gameData.props ? { props: [...gameData.props] } : {}),
  };
}

export function getGameTileMaps(gameData: GameData): GameTileMap[] {
  if (Array.isArray(gameData.maps) && gameData.maps.length > 0) {
    return gameData.maps.map(cloneGameTileMap);
  }
  return [synthesizeSingleTileMap(gameData)];
}

export function getActiveTileMapId(gameData: GameData, maps?: GameTileMap[]): string {
  const list = maps && maps.length > 0 ? maps : getGameTileMaps(gameData);
  if (gameData.activeMapId && list.some((m) => m.id === gameData.activeMapId)) {
    return gameData.activeMapId;
  }
  return list[0].id;
}

export function createTileMapId(name: string, existing: GameTileMap[]): string {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'map';
  const used = new Set(existing.map((m) => m.id));
  if (!used.has(slug)) return slug;
  let n = 2;
  while (used.has(`${slug}_${n}`)) n++;
  return `${slug}_${n}`;
}

export function createDefaultTileMap(opts: {
  name: string;
  projection: TileMapProjection;
  tilesX: number;
  tilesY: number;
  cellSize: number;
  existing: GameTileMap[];
  templateLegend?: GameData['terrainLegend'];
}): GameTileMap {
  const tilesX = Math.max(4, Math.min(64, Math.round(opts.tilesX)));
  const tilesY = Math.max(4, Math.min(64, Math.round(opts.tilesY)));
  const cellSize = Math.max(16, Math.min(96, Math.round(opts.cellSize)));
  const fillChar = opts.templateLegend?.[0]?.character || 'g';
  const id = createTileMapId(opts.name, opts.existing);
  const terrain = Array.from({ length: tilesY }, (_, r) => {
    if (opts.projection === 'dimetric_3_4' && r < 2 && opts.templateLegend?.some((l) => l.character === 'W')) {
      return 'W'.repeat(tilesX);
    }
    return fillChar.repeat(tilesX);
  });
  return {
    id,
    name: opts.name.trim() || `Map ${opts.existing.length + 1}`,
    projection: opts.projection,
    cellSize,
    tilesX,
    tilesY,
    ...(opts.projection === 'dimetric_3_4' ? { wallRows: 2 } : {}),
    terrain,
    terrainLegend:
      opts.templateLegend && opts.templateLegend.length > 0
        ? opts.templateLegend.map((entry) => ({ ...entry, variants: [...entry.variants] }))
        : [
            {
              character: 'g',
              id: 'grass0',
              pattern: 'random',
              variants: [],
            },
          ],
    paintedTiles: {},
  };
}

export function applyActiveTileMapToMapData(gameData: GameData, activeMap: GameTileMap): GameData {
  return {
    ...gameData,
    world: {
      ...gameData.world,
      cellSize: activeMap.cellSize,
      tilesX: activeMap.tilesX,
      tilesY: activeMap.tilesY,
      projection: activeMap.projection,
      ...(activeMap.projection === 'dimetric_3_4'
        ? { wallRows: activeMap.wallRows ?? 2 }
        : { wallRows: undefined }),
    },
    terrain: [...activeMap.terrain],
    terrainLegend: activeMap.terrainLegend.map((entry) => ({
      ...entry,
      variants: [...entry.variants],
    })),
    ...(activeMap.props ? { props: [...activeMap.props] } : {}),
  };
}

export function syncPrimaryMapFields(
  gameData: GameData,
  maps: GameTileMap[],
  activeMapId: string
): GameData {
  const safeMaps = maps.length > 0 ? maps.map(cloneGameTileMap) : [synthesizeSingleTileMap(gameData)];
  const primary = safeMaps[0];
  const resolvedActiveId = safeMaps.some((m) => m.id === activeMapId) ? activeMapId : primary.id;
  return {
    ...gameData,
    maps: safeMaps,
    activeMapId: resolvedActiveId,
    world: {
      ...gameData.world,
      cellSize: primary.cellSize,
      tilesX: primary.tilesX,
      tilesY: primary.tilesY,
      projection: primary.projection,
      ...(primary.projection === 'dimetric_3_4'
        ? { wallRows: primary.wallRows ?? 2 }
        : { wallRows: undefined }),
    },
    terrain: [...primary.terrain],
    terrainLegend: primary.terrainLegend.map((entry) => ({
      ...entry,
      variants: [...entry.variants],
    })),
    ...(primary.props ? { props: [...primary.props] } : {}),
  };
}

export function getMapUiScreenId(mapId: string): string {
  return `${MAP_SCREEN_ID_PREFIX}${mapId}`;
}

/**
 * Synchronizes tile maps into the UI Flow graph:
 * - For single-map games (maps.length <= 1), reuses `in_game` without creating duplicate nodes
 *   and removes any stale `map_*` generated nodes.
 * - For multi-map games (maps.length > 1), creates/updates one unique screen node per map
 *   (`map_<id>`) with projection and dimension metadata in `params`, keeping custom positions
 *   and connecting them cleanly from `in_game` when newly created.
 */
export function syncMapsToUiFlow(graph: UiFlowGraph, maps: GameTileMap[]): UiFlowGraph {
  const isMultiMap = maps.length > 1;
  const activeMapScreenIds = new Set(isMultiMap ? maps.map((m) => getMapUiScreenId(m.id)) : []);

  const keptScreens: UiScreenNodeDef[] = [];
  const existingById = new Map<string, UiScreenNodeDef>();
  for (const s of graph.screens) {
    existingById.set(s.id, s);
    if (s.params && typeof s.params.mapId === 'string' && !activeMapScreenIds.has(s.id)) {
      continue;
    }
    keptScreens.push(s);
  }

  if (!isMultiMap) {
    const validIds = new Set(keptScreens.map((s) => s.id));
    return {
      screens: keptScreens,
      connections: graph.connections.filter(
        (c) => validIds.has(c.sourceId) && validIds.has(c.targetId)
      ),
    };
  }

  const inGameNode = existingById.get('in_game');
  const baseX = (inGameNode?.x ?? 260) + 270;
  const baseY = 60;
  const nextScreens = [...keptScreens];
  const nextConnections: UiSignalConnection[] = [...graph.connections];
  const existingConnIds = new Set(nextConnections.map((c) => c.id));

  maps.forEach((tileMap, idx) => {
    const screenId = getMapUiScreenId(tileMap.id);
    const existingIdx = nextScreens.findIndex((s) => s.id === screenId);
    const badge = getProjectionShortBadge(tileMap.projection);
    const gridLabel = `${tileMap.tilesX}×${tileMap.tilesY}`;
    const col = idx === 0 ? 0 : idx <= 3 ? 1 : 2;
    const row = idx === 0 ? 0 : (idx - 1) % 3;

    if (existingIdx >= 0) {
      const prev = nextScreens[existingIdx];
      nextScreens[existingIdx] = {
        ...prev,
        label: tileMap.name,
        phase: `${badge} · ${gridLabel}`,
        scope: 'game',
        params: {
          ...prev.params,
          mapId: tileMap.id,
          projection: tileMap.projection,
          tilesX: tileMap.tilesX,
          tilesY: tileMap.tilesY,
          ...(tileMap.wallRows !== undefined ? { wallRows: tileMap.wallRows } : {}),
        },
      };
    } else {
      const newScreen: UiScreenNodeDef = {
        id: screenId,
        label: tileMap.name,
        category: 'gameplay',
        scope: 'game',
        componentName: 'TileMapScreen',
        phase: `${badge} · ${gridLabel}`,
        visible: true,
        x: baseX + col * 240,
        y: baseY + row * 124,
        width: 204,
        height: 88,
        signals: ['map_exit', 'portal_entered'],
        methods: ['enterMap', 'refreshTiles'],
        params: {
          mapId: tileMap.id,
          projection: tileMap.projection,
          tilesX: tileMap.tilesX,
          tilesY: tileMap.tilesY,
          ...(tileMap.wallRows !== undefined ? { wallRows: tileMap.wallRows } : {}),
        },
      };
      nextScreens.push(newScreen);
    }

    if (idx === 0 && inGameNode) {
      const connId = `conn-ingame-to-${screenId}`;
      if (!existingConnIds.has(connId)) {
        nextConnections.push({
          id: connId,
          sourceId: 'in_game',
          signal: 'map_enter',
          targetId: screenId,
          method: 'enterMap',
          enabled: true,
        });
        existingConnIds.add(connId);
      }
    }
  });

  const validIds = new Set(nextScreens.map((s) => s.id));
  return {
    screens: nextScreens,
    connections: nextConnections.filter(
      (c) => validIds.has(c.sourceId) && validIds.has(c.targetId)
    ),
  };
}
