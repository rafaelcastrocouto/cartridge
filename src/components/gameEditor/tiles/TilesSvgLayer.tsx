import React, { useEffect, useMemo, useState } from 'react';
import { AutotileSetDef, AUTOTILE_SLOT_ORDER } from '../../../app/atlas';
import {
  AUTOTILE_MASK_FULL,
  computeAutotileMask,
  getAutotileTileDataUrl,
  resolveAutotileSet,
} from '../../../app/autotile';
import {
  CELL_SIZE,
  decodeCustomLayerTiles,
  GameTileMap,
  GameData,
  MapEditorLayerSettings,
  WORLD_TILES_X,
  WORLD_TILES_Y,
} from '../../../app/constants';
import {
  getProjectionBounds,
  getTileDiamondPoints,
  getTileRect,
  gridCornerToScreen,
  gridToScreen,
} from '../../../app/tileProjection';
import {
  ALL_PALETTE_ITEMS,
  EditorSnapshot,
  LayerKey,
} from '../types';
import { pickTerrainVariantSprite } from './tileOps';

interface TilesSvgLayerProps {
  baseData: GameData;
  activeMap?: GameTileMap;
  autotileSets: AutotileSetDef[];
  customSprites: Record<string, string>;
  layersVisible: Record<LayerKey, boolean>;
  debrisVisible: boolean;
  tileSpriteUrls: Record<string, string>;
  grassPreviewId: string;
  stonePreviewId: string;
  layerSettings: MapEditorLayerSettings;
  baseStoneCells: Array<{ col: number; row: number }>;
  snapshot: EditorSnapshot;
  paintedTileEntries: Array<[string, string]>;
  paintedDebrisEntries: Array<[string, string]>;
}

export const TilesSvgLayer: React.FC<TilesSvgLayerProps> = ({
  baseData,
  activeMap,
  autotileSets,
  customSprites,
  layersVisible,
  debrisVisible,
  tileSpriteUrls,
  grassPreviewId,
  stonePreviewId,
  layerSettings,
  baseStoneCells,
  snapshot,
  paintedTileEntries,
  paintedDebrisEntries,
}) => {
  const [customImages, setCustomImages] = useState<Map<string, HTMLImageElement>>(
    () => new Map()
  );

  const projection = activeMap?.projection ?? 'orthogonal';
  const cellSize = activeMap?.cellSize || baseData.world?.cellSize || CELL_SIZE;
  const worldTilesX = activeMap?.tilesX || baseData.world?.tilesX || WORLD_TILES_X;
  const worldTilesY = activeMap?.tilesY || baseData.world?.tilesY || WORLD_TILES_Y;
  const wallRows = activeMap?.wallRows ?? 0;
  const activeTerrain = activeMap?.terrain ?? baseData.terrain;
  const activeLegend = activeMap?.terrainLegend ?? baseData.terrainLegend;
  const projBounds = useMemo(
    () => getProjectionBounds(worldTilesX, worldTilesY, cellSize, projection, wallRows),
    [worldTilesX, worldTilesY, cellSize, projection, wallRows]
  );
  const worldWidth = projBounds.width;
  const worldHeight = projBounds.height;

  const customTileLayers = useMemo(
    () => layerSettings.tiles.customLayers ?? [],
    [layerSettings.tiles.customLayers]
  );

  const grassCfg = layerSettings.tiles.grass;
  const laneCfg = layerSettings.tiles.lane;
  const laneDeleted = Boolean(layerSettings.tiles.laneDeleted);
  const grassAuto = grassCfg.pattern === 'autotile';
  const laneAuto = !laneDeleted && laneCfg.pattern === 'autotile';
  const anyCustomAuto = customTileLayers.some(
    (layer) => layer.visible !== false && layer.pattern === 'autotile'
  );
  const grassAutoSet = useMemo(
    () =>
      grassAuto
        ? resolveAutotileSet(grassCfg.autotileSetId, autotileSets, 'grass_auto')
        : undefined,
    [grassAuto, grassCfg.autotileSetId, autotileSets]
  );
  const stoneAutoSet = useMemo(
    () =>
      laneAuto
        ? resolveAutotileSet(laneCfg.autotileSetId, autotileSets, 'stone_auto')
        : undefined,
    [laneAuto, laneCfg.autotileSetId, autotileSets]
  );

  useEffect(() => {
    if (!grassAuto && !laneAuto && !anyCustomAuto) return;
    const entries = Object.entries(customSprites);
    if (entries.length === 0) {
      setCustomImages(new Map());
      return;
    }
    let cancelled = false;
    const map = new Map<string, HTMLImageElement>();
    Promise.all(
      entries.map(
        ([k, url]) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              map.set(k, img);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = url;
          })
      )
    ).then(() => {
      if (!cancelled) setCustomImages(map);
    });
    return () => {
      cancelled = true;
    };
  }, [grassAuto, laneAuto, anyCustomAuto, customSprites]);

  const customToken = useMemo(() => {
    if (!grassAutoSet && !stoneAutoSet && !anyCustomAuto) return '';
    const customLayerSetKeys = customTileLayers
      .filter((layer) => layer.visible !== false && layer.pattern === 'autotile')
      .flatMap((layer) => {
        const set = resolveAutotileSet(layer.autotileSetId, autotileSets, 'grass_auto');
        return set ? AUTOTILE_SLOT_ORDER.map((s) => set.slots[s]) : [];
      });
    const keys = [
      ...(grassAutoSet ? AUTOTILE_SLOT_ORDER.map((s) => grassAutoSet.slots[s]) : []),
      ...(stoneAutoSet ? AUTOTILE_SLOT_ORDER.map((s) => stoneAutoSet.slots[s]) : []),
      ...customLayerSetKeys,
    ];
    return keys
      .map((k) => {
        const url = customSprites[k];
        return url ? `${k}:${url.length}:${url.slice(-10)}` : k;
      })
      .join('|');
  }, [grassAutoSet, stoneAutoSet, anyCustomAuto, customTileLayers, autotileSets, customSprites]);

  const terrainCharAt = useMemo(() => {
    const painted = snapshot.paintedTiles;
    const terrainRows = baseData.terrain;
    return (col: number, row: number): 'g' | 'l' => {
      if (col < 0 || row < 0 || col >= worldTilesX || row >= worldTilesY) return 'g';
      const override = painted[`${col},${row}`];
      if (override) return override.startsWith('stone') && !laneDeleted ? 'l' : 'g';
      return !laneDeleted && terrainRows[row]?.[col] === 'l' ? 'l' : 'g';
    };
  }, [baseData.terrain, snapshot.paintedTiles, worldTilesX, worldTilesY, laneDeleted]);

  const grassEdgeTiles = useMemo(() => {
    if (!layersVisible.terrain || !grassAutoSet) return [];
    const list: Array<{ col: number; row: number; url: string }> = [];
    const isGrass = (c: number, r: number) => {
      if (c < 0 || r < 0 || c >= worldTilesX || r >= worldTilesY) return true;
      return terrainCharAt(c, r) === 'g';
    };
    for (let r = 0; r < worldTilesY; r++) {
      for (let c = 0; c < worldTilesX; c++) {
        if (terrainCharAt(c, r) !== 'g') continue;
        const mask = computeAutotileMask(isGrass, c, r);
        if (mask === AUTOTILE_MASK_FULL) continue;
        const url = getAutotileTileDataUrl(grassAutoSet, mask, customImages, customToken);
        if (url) list.push({ col: c, row: r, url });
      }
    }
    return list;
  }, [layersVisible.terrain, grassAutoSet, terrainCharAt, customImages, customToken, worldTilesX, worldTilesY]);

  const legendByChar = useMemo(
    () => new Map(activeLegend.map((entry) => [entry.character, entry] as const)),
    [activeLegend]
  );
  const hasGrassLegend = legendByChar.has('g');

  const grassVariantOverlays = useMemo(() => {
    if (
      !layersVisible.terrain ||
      !hasGrassLegend ||
      grassAutoSet ||
      !grassCfg.procedural ||
      grassCfg.sprites.length <= 1
    ) {
      return [];
    }
    const baseSprite = grassCfg.sprites[0];
    const items: Array<{ col: number; row: number; url: string }> = [];
    for (let r = 0; r < worldTilesY; r++) {
      for (let c = 0; c < worldTilesX; c++) {
        if (terrainCharAt(c, r) !== 'g') continue;
        const spriteId = pickTerrainVariantSprite(
          grassCfg.sprites,
          grassCfg.procedural,
          grassCfg.pattern,
          c,
          r,
          grassPreviewId
        );
        if (spriteId === baseSprite) continue;
        const url = tileSpriteUrls[spriteId];
        if (url) items.push({ col: c, row: r, url });
      }
    }
    return items;
  }, [
    layersVisible.terrain,
    hasGrassLegend,
    grassAutoSet,
    grassCfg.procedural,
    grassCfg.sprites,
    grassCfg.pattern,
    grassPreviewId,
    terrainCharAt,
    tileSpriteUrls,
    worldTilesX,
    worldTilesY,
  ]);

  const laneAutotiles = useMemo(() => {
    if (laneDeleted || !layersVisible.terrainLane || !stoneAutoSet) return [];
    const list: Array<{ col: number; row: number; url: string }> = [];
    const isLane = (c: number, r: number) => {
      if (c < 0 || r < 0 || c >= worldTilesX || r >= worldTilesY) return false;
      return terrainCharAt(c, r) === 'l';
    };
    for (let r = 0; r < worldTilesY; r++) {
      for (let c = 0; c < worldTilesX; c++) {
        if (terrainCharAt(c, r) !== 'l') continue;
        const mask = computeAutotileMask(isLane, c, r);
        const url = getAutotileTileDataUrl(stoneAutoSet, mask, customImages, customToken);
        if (url) list.push({ col: c, row: r, url });
      }
    }
    return list;
  }, [laneDeleted, layersVisible.terrainLane, stoneAutoSet, terrainCharAt, customImages, customToken, worldTilesX, worldTilesY]);

  const renderedCustomLayers = useMemo(() => {
    return customTileLayers
      .filter((layer) => layer.visible !== false)
      .map((layer) => {
        const tiles = snapshot.customLayerTiles[layer.id] ?? decodeCustomLayerTiles(layer.tiles);
        const tileSet = new Set(tiles);
        const autoSet =
          layer.pattern === 'autotile'
            ? resolveAutotileSet(layer.autotileSetId, autotileSets, 'grass_auto')
            : undefined;
        const items: Array<{ col: number; row: number; url?: string; key: string }> = [];
        for (const key of tiles) {
          const [colStr, rowStr] = key.split(',');
          const col = Number(colStr);
          const row = Number(rowStr);
          if (!Number.isInteger(col) || !Number.isInteger(row)) continue;
          let url: string | undefined;
          if (autoSet) {
            const mask = computeAutotileMask((nc, nr) => tileSet.has(`${nc},${nr}`), col, row);
            url = getAutotileTileDataUrl(autoSet, mask, customImages, customToken) ?? undefined;
          } else if (layer.sprites.length > 0) {
            const spriteId = pickTerrainVariantSprite(
              layer.sprites,
              layer.procedural,
              layer.pattern,
              col,
              row,
              layer.sprites[0]
            );
            url = tileSpriteUrls[spriteId];
          }
          items.push({ col, row, url, key });
        }
        return { id: layer.id, items };
      });
  }, [
    customTileLayers,
    snapshot.customLayerTiles,
    autotileSets,
    customImages,
    customToken,
    tileSpriteUrls,
  ]);

  const customLegendCells = useMemo(() => {
    if (!layersVisible.terrain) return [];
    const list: Array<{ col: number; row: number; url: string; key: string }> = [];
    for (let r = 0; r < worldTilesY; r++) {
      const rowStr = baseData.terrain[r];
      if (!rowStr) continue;
      for (let c = 0; c < worldTilesX; c++) {
        if (snapshot.paintedTiles[`${c},${r}`]) continue;
        const ch = rowStr[c];
        if (!ch || ch === 'g' || ch === 'l') continue;
        const legend = legendByChar.get(ch);
        if (!legend) continue;
        const variants = legend.id ? [legend.id, ...legend.variants] : [...legend.variants];
        if (variants.length === 0) continue;
        const spriteId = pickTerrainVariantSprite(
          variants,
          true,
          legend.pattern,
          c,
          r,
          variants[0]
        );
        const url = tileSpriteUrls[spriteId];
        if (url) {
          list.push({ col: c, row: r, url, key: `leg-${c}-${r}` });
        }
      }
    }
    return list;
  }, [
    layersVisible.terrain,
    baseData.terrain,
    legendByChar,
    snapshot.paintedTiles,
    tileSpriteUrls,
    worldTilesX,
    worldTilesY,
  ]);

  const primaryGrassSprite = grassCfg.sprites[0];
  const firstLegendSprite = baseData.terrainLegend[0]?.id;
  const grassBaseFill = useMemo(() => {
    if (!layersVisible.terrain) return '#1b2019';
    if (!hasGrassLegend && firstLegendSprite && tileSpriteUrls[firstLegendSprite]) {
      return `url(#editor-pattern-${firstLegendSprite})`;
    }
    if (grassAutoSet) {
      const centerKey = grassAutoSet.slots.c;
      if (tileSpriteUrls[centerKey]) {
        return 'url(#editor-pattern-grass-auto-c)';
      }
    }
    if (primaryGrassSprite && tileSpriteUrls[primaryGrassSprite]) {
      return `url(#editor-pattern-${primaryGrassSprite})`;
    }
    if (grassCfg.sprites.length > 0 && tileSpriteUrls[grassPreviewId]) {
      return `url(#editor-pattern-${grassPreviewId})`;
    }
    return '#4a6e25';
  }, [
    layersVisible.terrain,
    hasGrassLegend,
    firstLegendSprite,
    grassAutoSet,
    tileSpriteUrls,
    primaryGrassSprite,
    grassCfg.sprites.length,
    grassPreviewId,
  ]);

  const resolveProjectedCellSprite = (col: number, row: number): { url?: string; color: string; key: string } => {
    const coordKey = `${col},${row}`;
    const paintedId = snapshot.paintedTiles[coordKey];
    if (paintedId) {
      const directUrl = tileSpriteUrls[paintedId];
      if (directUrl) return { url: directUrl, color: '#4a6e25', key: coordKey };
      const item = ALL_PALETTE_ITEMS.find((p) => p.id === paintedId);
      const laneTile = paintedId.startsWith('stone');
      const fallbackCfg = laneTile ? laneCfg : grassCfg;
      const previewId = laneTile ? stonePreviewId : grassPreviewId;
      const variantId = pickTerrainVariantSprite(
        fallbackCfg.sprites,
        fallbackCfg.procedural,
        fallbackCfg.pattern,
        col,
        row,
        previewId
      );
      return {
        url: tileSpriteUrls[variantId] ?? tileSpriteUrls[item?.spriteKey ?? ''],
        color: item?.previewColor ?? (laneTile ? '#7a6a4d' : '#4a6e25'),
        key: coordKey,
      };
    }
    const ch = activeTerrain[row]?.[col];
    const legend = ch ? legendByChar.get(ch) : undefined;
    if (legend) {
      const variants = legend.id ? [legend.id, ...legend.variants] : [...legend.variants];
      const spriteId =
        variants.length > 0
          ? pickTerrainVariantSprite(variants, true, legend.pattern, col, row, variants[0])
          : legend.id;
      const colorMap: Record<string, string> = {
        g: '#5ea14e',
        f: '#7ac266',
        r: '#d7b88d',
        p: '#e8d4b4',
        w: '#59b5e6',
        W: '#b99375',
      };
      return {
        url: tileSpriteUrls[spriteId],
        color: (ch && colorMap[ch]) || '#689f54',
        key: coordKey,
      };
    }
    return {
      url: undefined,
      color: '#5ea14e',
      key: coordKey,
    };
  };

  if (projection === 'isometric_2_1') {
    const slabH = projBounds.slabHeight;
    const sw = gridCornerToScreen(0, worldTilesY, projBounds, projection);
    const s = gridCornerToScreen(worldTilesX, worldTilesY, projBounds, projection);
    const se = gridCornerToScreen(worldTilesX, 0, projBounds, projection);
    const leftSlabPoints = `${sw.x},${sw.y} ${s.x},${s.y} ${s.x},${s.y + slabH} ${sw.x},${sw.y + slabH}`;
    const rightSlabPoints = `${s.x},${s.y} ${se.x},${se.y} ${se.x},${se.y + slabH} ${s.x},${s.y + slabH}`;
    const spriteW = projBounds.tileW * 1.05;
    const spriteH = projBounds.tileH * 1.24;

    return (
      <>
        <rect
          width={worldWidth}
          height={worldHeight}
          fill={layersVisible.terrain ? activeMap?.backgroundColor ?? '#77c7ff' : '#1b2019'}
        />
        {layersVisible.terrain && (
          <g>
            {/* Floating island slab sides */}
            <polygon points={leftSlabPoints} fill="#b47e54" stroke="#5b3d28" strokeWidth={1.5} />
            <polygon points={rightSlabPoints} fill="#8a5c3a" stroke="#5b3d28" strokeWidth={1.5} />
            {/* Painter's order isometric 2:1 tiles */}
            {Array.from({ length: worldTilesY }, (_, r) =>
              Array.from({ length: worldTilesX }, (__, c) => {
                const { url, color, key } = resolveProjectedCellSprite(c, r);
                const center = gridToScreen(c, r, projBounds, projection);
                if (url) {
                  return (
                    <image
                      key={`iso-${key}`}
                      href={url}
                      x={center.x - spriteW / 2}
                      y={center.y - projBounds.tileH * 0.56}
                      width={spriteW}
                      height={spriteH}
                      preserveAspectRatio="none"
                    />
                  );
                }
                return (
                  <polygon
                    key={`iso-${key}`}
                    points={getTileDiamondPoints(c, r, projBounds, projection)}
                    fill={color}
                    stroke="rgba(36, 26, 18, 0.25)"
                    strokeWidth={1}
                  />
                );
              })
            )}
          </g>
        )}
        {renderedCustomLayers.map((layer) => (
          <g key={`custom-iso-layer-${layer.id}`}>
            {layer.items.map(({ col, row, url, key }) => {
              const center = gridToScreen(col, row, projBounds, projection);
              return url ? (
                <image
                  key={`${layer.id}-${key}`}
                  href={url}
                  x={center.x - spriteW / 2}
                  y={center.y - projBounds.tileH * 0.56}
                  width={spriteW}
                  height={spriteH}
                  preserveAspectRatio="none"
                />
              ) : (
                <polygon
                  key={`${layer.id}-${key}`}
                  points={getTileDiamondPoints(col, row, projBounds, projection)}
                  fill="#4a6e25"
                />
              );
            })}
          </g>
        ))}
        {debrisVisible &&
          paintedDebrisEntries.map(([key, itemId]) => {
            const [colStr, rowStr] = key.split(',');
            const col = Number(colStr);
            const row = Number(rowStr);
            const center = gridToScreen(col, row, projBounds, projection);
            const item = ALL_PALETTE_ITEMS.find((p) => p.id === itemId);
            const spriteUrl = tileSpriteUrls[itemId];
            const size = projBounds.tileH * 0.65;
            if (spriteUrl) {
              return (
                <image
                  key={`iso-debris-${key}`}
                  href={spriteUrl}
                  x={center.x - size / 2}
                  y={center.y - size / 2}
                  width={size}
                  height={size}
                />
              );
            }
            return (
              <circle
                key={`iso-debris-${key}`}
                cx={center.x}
                cy={center.y}
                r={size * 0.35}
                fill={item?.previewColor ?? '#9f9482'}
              />
            );
          })}
      </>
    );
  }

  if (projection === 'dimetric_3_4') {
    const wallSplitY = projBounds.wallRows * projBounds.wallRowH;
    return (
      <>
        <rect
          width={worldWidth}
          height={worldHeight}
          fill={layersVisible.terrain ? activeMap?.backgroundColor ?? '#3b2e3a' : '#1b2019'}
        />
        {layersVisible.terrain &&
          Array.from({ length: worldTilesY }, (_, r) =>
            Array.from({ length: worldTilesX }, (__, c) => {
              const { url, color, key } = resolveProjectedCellSprite(c, r);
              const rect = getTileRect(c, r, projBounds, projection);
              if (url) {
                return (
                  <image
                    key={`dim-${key}`}
                    href={url}
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    preserveAspectRatio="none"
                  />
                );
              }
              return (
                <rect
                  key={`dim-${key}`}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  fill={color}
                />
              );
            })
          )}
        {layersVisible.terrain && projBounds.wallRows > 0 && (
          <rect
            x={0}
            y={wallSplitY - 2}
            width={worldWidth}
            height={6}
            fill="rgba(20, 12, 18, 0.32)"
            pointerEvents="none"
          />
        )}
        {renderedCustomLayers.map((layer) => (
          <g key={`custom-dim-layer-${layer.id}`}>
            {layer.items.map(({ col, row, url, key }) => {
              const rect = getTileRect(col, row, projBounds, projection);
              return url ? (
                <image
                  key={`${layer.id}-${key}`}
                  href={url}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  preserveAspectRatio="none"
                />
              ) : (
                <rect
                  key={`${layer.id}-${key}`}
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  fill="#4a6e25"
                />
              );
            })}
          </g>
        ))}
        {debrisVisible &&
          paintedDebrisEntries.map(([key, itemId]) => {
            const [colStr, rowStr] = key.split(',');
            const col = Number(colStr);
            const row = Number(rowStr);
            const rect = getTileRect(col, row, projBounds, projection);
            const item = ALL_PALETTE_ITEMS.find((p) => p.id === itemId);
            const spriteUrl = tileSpriteUrls[itemId];
            const size = Math.min(rect.width, rect.height) * 0.68;
            if (spriteUrl) {
              return (
                <image
                  key={`dim-debris-${key}`}
                  href={spriteUrl}
                  x={rect.x + (rect.width - size) / 2}
                  y={rect.y + (rect.height - size) / 2}
                  width={size}
                  height={size}
                />
              );
            }
            return (
              <circle
                key={`dim-debris-${key}`}
                cx={rect.x + rect.width / 2}
                cy={rect.y + rect.height / 2}
                r={size * 0.35}
                fill={item?.previewColor ?? '#9f9482'}
              />
            );
          })}
      </>
    );
  }

  return (
    <>
      <rect width={worldWidth} height={worldHeight} fill={grassBaseFill} />

      {grassVariantOverlays.map(({ col, row, url }) => (
        <image
          key={`gvar-${col}-${row}`}
          href={url}
          x={col * cellSize}
          y={row * cellSize}
          width={cellSize}
          height={cellSize}
          preserveAspectRatio="none"
        />
      ))}

      {grassEdgeTiles.map(({ col, row, url }) => (
        <image
          key={`gauto-${col}-${row}`}
          href={url}
          x={col * cellSize}
          y={row * cellSize}
          width={cellSize}
          height={cellSize}
          preserveAspectRatio="none"
        />
      ))}

      {customLegendCells.map(({ col, row, url, key }) => (
        <image
          key={key}
          href={url}
          x={col * cellSize}
          y={row * cellSize}
          width={cellSize}
          height={cellSize}
          preserveAspectRatio="none"
        />
      ))}

      {!laneDeleted &&
        layersVisible.terrainLane &&
        (stoneAutoSet ? (
          laneAutotiles.map(({ col, row, url }) => (
            <image
              key={`lauto-${col}-${row}`}
              href={url}
              x={col * cellSize}
              y={row * cellSize}
              width={cellSize}
              height={cellSize}
              preserveAspectRatio="none"
            />
          ))
        ) : (
          baseStoneCells.map(({ col, row }) => {
            if (snapshot.paintedTiles[`${col},${row}`]) return null;
            const spriteId = pickTerrainVariantSprite(
              laneCfg.sprites,
              laneCfg.procedural,
              laneCfg.pattern,
              col,
              row,
              stonePreviewId
            );
            const url = laneCfg.sprites.length > 0 ? tileSpriteUrls[spriteId] : undefined;
            if (url) {
              return (
                <image
                  key={`base-l-${col}-${row}`}
                  href={url}
                  x={col * cellSize}
                  y={row * cellSize}
                  width={cellSize}
                  height={cellSize}
                  preserveAspectRatio="none"
                />
              );
            }
            return (
              <rect
                key={`base-l-${col}-${row}`}
                x={col * cellSize}
                y={row * cellSize}
                width={cellSize}
                height={cellSize}
                fill="#7a6a4d"
              />
            );
          })
        ))}

      {paintedTileEntries.map(([key, itemId]) => {
        const [colStr, rowStr] = key.split(',');
        const col = Number(colStr);
        const row = Number(rowStr);
        const item = ALL_PALETTE_ITEMS.find((p) => p.id === itemId);
        const laneTile = itemId.startsWith('stone');
        if (laneTile && (laneDeleted || stoneAutoSet)) return null;
        if (!laneTile && grassAutoSet) return null;
        if (laneTile ? !layersVisible.terrainLane : !layersVisible.terrain) return null;
        const activeLayerCfg = laneTile ? laneCfg : grassCfg;
        const previewId = laneTile ? stonePreviewId : grassPreviewId;
        const variantId = pickTerrainVariantSprite(
          activeLayerCfg.sprites,
          activeLayerCfg.procedural,
          activeLayerCfg.pattern,
          col,
          row,
          previewId
        );
        const spriteUrl =
          activeLayerCfg.sprites.length > 0
            ? tileSpriteUrls[variantId] ?? tileSpriteUrls[itemId]
            : undefined;
        if (spriteUrl) {
          return (
            <image
              key={`tile-${key}`}
              href={spriteUrl}
              x={col * cellSize}
              y={row * cellSize}
              width={cellSize}
              height={cellSize}
              preserveAspectRatio="none"
            />
          );
        }
        return (
          <rect
            key={`tile-${key}`}
            x={col * cellSize}
            y={row * cellSize}
            width={cellSize}
            height={cellSize}
            fill={laneTile ? '#7a6a4d' : item?.previewColor ?? '#4a6e25'}
          />
        );
      })}

      {renderedCustomLayers.map((layer) => (
        <g key={`custom-tile-layer-${layer.id}`}>
          {layer.items.map(({ col, row, url, key }) =>
            url ? (
              <image
                key={`${layer.id}-${key}`}
                href={url}
                x={col * cellSize}
                y={row * cellSize}
                width={cellSize}
                height={cellSize}
                preserveAspectRatio="none"
              />
            ) : (
              <rect
                key={`${layer.id}-${key}`}
                x={col * cellSize}
                y={row * cellSize}
                width={cellSize}
                height={cellSize}
                fill="#4a6e25"
              />
            )
          )}
        </g>
      ))}

      {debrisVisible &&
        paintedDebrisEntries.map(([key, itemId]) => {
          const [colStr, rowStr] = key.split(',');
          const col = Number(colStr);
          const row = Number(rowStr);
          const item = ALL_PALETTE_ITEMS.find((p) => p.id === itemId);
          const spriteUrl = tileSpriteUrls[itemId];
          if (spriteUrl) {
            return (
              <image
                key={`debris-${key}`}
                href={spriteUrl}
                x={col * cellSize + 8}
                y={row * cellSize + 8}
                width={cellSize - 16}
                height={cellSize - 16}
              />
            );
          }
          return (
            <circle
              key={`debris-${key}`}
              cx={col * cellSize + cellSize / 2}
              cy={row * cellSize + cellSize / 2}
              r={10}
              fill={item?.previewColor ?? '#9f9482'}
            />
          );
        })}
    </>
  );
};
