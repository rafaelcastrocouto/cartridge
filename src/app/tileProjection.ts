import type { TileMapProjection } from './constants/types';

export interface ProjectionBounds {
  width: number;
  height: number;
  originX: number;
  originY: number;
  tileW: number;
  tileH: number;
  wallRows: number;
  wallRowH: number;
  slabHeight: number;
}

export const TILE_MAP_PROJECTIONS: Array<{
  id: TileMapProjection;
  label: string;
  shortBadge: string;
}> = [
  { id: 'orthogonal', label: 'Orthogonal', shortBadge: 'ORTHO' },
  { id: 'isometric_2_1', label: 'Isometric 2:1', shortBadge: 'ISO 2:1' },
  { id: 'dimetric_3_4', label: 'Dimetric 3/4', shortBadge: '3/4' },
];

export function getProjectionLabel(projection: TileMapProjection): string {
  switch (projection) {
    case 'isometric_2_1':
      return 'Isometric 2:1';
    case 'dimetric_3_4':
      return 'Dimetric 3/4';
    default:
      return 'Orthogonal';
  }
}

export function getProjectionShortBadge(projection: TileMapProjection): string {
  switch (projection) {
    case 'isometric_2_1':
      return 'ISO 2:1';
    case 'dimetric_3_4':
      return '3/4';
    default:
      return 'ORTHO';
  }
}

export function getTileDimensions(
  cellSize: number,
  projection: TileMapProjection
): { tileW: number; tileH: number } {
  if (projection === 'isometric_2_1') {
    return {
      tileW: cellSize * 2,
      tileH: cellSize,
    };
  }
  if (projection === 'dimetric_3_4') {
    return {
      tileW: cellSize,
      tileH: Math.max(12, Math.round(cellSize * 0.75)),
    };
  }
  return {
    tileW: cellSize,
    tileH: cellSize,
  };
}

export function getProjectionBounds(
  tilesX: number,
  tilesY: number,
  cellSize: number,
  projection: TileMapProjection,
  wallRows = 0
): ProjectionBounds {
  const safeX = Math.max(1, tilesX);
  const safeY = Math.max(1, tilesY);
  const safeCell = Math.max(8, cellSize);
  const { tileW, tileH } = getTileDimensions(safeCell, projection);

  if (projection === 'isometric_2_1') {
    const padX = Math.round(safeCell * 0.55);
    const padY = Math.round(safeCell * 0.65);
    const slabHeight = Math.round(safeCell * 0.44);
    const halfW = tileW / 2;
    const halfH = tileH / 2;
    const width = (safeX + safeY) * halfW + padX * 2;
    const height = (safeX + safeY) * halfH + padY * 2 + slabHeight;
    return {
      width,
      height,
      originX: safeY * halfW + padX,
      originY: padY,
      tileW,
      tileH,
      wallRows: 0,
      wallRowH: tileH,
      slabHeight,
    };
  }

  if (projection === 'dimetric_3_4') {
    const clampedWallRows = Math.max(0, Math.min(safeY, Math.floor(wallRows)));
    const wallRowH = safeCell;
    const height = clampedWallRows * wallRowH + (safeY - clampedWallRows) * tileH;
    return {
      width: safeX * tileW,
      height,
      originX: 0,
      originY: 0,
      tileW,
      tileH,
      wallRows: clampedWallRows,
      wallRowH,
      slabHeight: 0,
    };
  }

  return {
    width: safeX * safeCell,
    height: safeY * safeCell,
    originX: 0,
    originY: 0,
    tileW: safeCell,
    tileH: safeCell,
    wallRows: 0,
    wallRowH: safeCell,
    slabHeight: 0,
  };
}

export function gridCornerToScreen(
  col: number,
  row: number,
  bounds: ProjectionBounds,
  projection: TileMapProjection
): { x: number; y: number } {
  if (projection === 'isometric_2_1') {
    const halfW = bounds.tileW / 2;
    const halfH = bounds.tileH / 2;
    return {
      x: bounds.originX + (col - row) * halfW,
      y: bounds.originY + (col + row) * halfH,
    };
  }
  if (projection === 'dimetric_3_4') {
    const wallPart = Math.min(row, bounds.wallRows);
    const floorPart = Math.max(0, row - bounds.wallRows);
    return {
      x: bounds.originX + col * bounds.tileW,
      y: bounds.originY + wallPart * bounds.wallRowH + floorPart * bounds.tileH,
    };
  }
  return {
    x: bounds.originX + col * bounds.tileW,
    y: bounds.originY + row * bounds.tileH,
  };
}

export function gridToScreen(
  col: number,
  row: number,
  bounds: ProjectionBounds,
  projection: TileMapProjection
): { x: number; y: number } {
  if (projection === 'isometric_2_1') {
    return gridCornerToScreen(col + 0.5, row + 0.5, bounds, projection);
  }
  const rect = getTileRect(col, row, bounds, projection);
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
  };
}

export function getTileRect(
  col: number,
  row: number,
  bounds: ProjectionBounds,
  projection: TileMapProjection
): { x: number; y: number; width: number; height: number } {
  if (projection === 'dimetric_3_4') {
    const top = gridCornerToScreen(col, row, bounds, projection);
    const isWall = row < bounds.wallRows;
    return {
      x: top.x,
      y: top.y,
      width: bounds.tileW,
      height: isWall ? bounds.wallRowH : bounds.tileH,
    };
  }
  if (projection === 'isometric_2_1') {
    const center = gridCornerToScreen(col + 0.5, row + 0.5, bounds, projection);
    return {
      x: center.x - bounds.tileW / 2,
      y: center.y - bounds.tileH / 2,
      width: bounds.tileW,
      height: bounds.tileH,
    };
  }
  return {
    x: col * bounds.tileW,
    y: row * bounds.tileH,
    width: bounds.tileW,
    height: bounds.tileH,
  };
}

export function getTileDiamondPoints(
  col: number,
  row: number,
  bounds: ProjectionBounds,
  projection: TileMapProjection
): string {
  const n = gridCornerToScreen(col, row, bounds, projection);
  const e = gridCornerToScreen(col + 1, row, bounds, projection);
  const s = gridCornerToScreen(col + 1, row + 1, bounds, projection);
  const w = gridCornerToScreen(col, row + 1, bounds, projection);
  return `${n.x},${n.y} ${e.x},${e.y} ${s.x},${s.y} ${w.x},${w.y}`;
}

export function screenToGrid(
  x: number,
  y: number,
  tilesX: number,
  tilesY: number,
  bounds: ProjectionBounds,
  projection: TileMapProjection
): { col: number; row: number } {
  const maxCol = Math.max(0, tilesX - 1);
  const maxRow = Math.max(0, tilesY - 1);

  if (projection === 'isometric_2_1') {
    const dx = x - bounds.originX;
    const dy = y - bounds.originY;
    const halfW = bounds.tileW / 2;
    const halfH = bounds.tileH / 2;
    const u = (dx / halfW + dy / halfH) * 0.5;
    const v = (dy / halfH - dx / halfW) * 0.5;
    return {
      col: Math.max(0, Math.min(maxCol, Math.floor(u))),
      row: Math.max(0, Math.min(maxRow, Math.floor(v))),
    };
  }

  if (projection === 'dimetric_3_4') {
    const col = Math.max(0, Math.min(maxCol, Math.floor((x - bounds.originX) / bounds.tileW)));
    const relY = y - bounds.originY;
    const wallTotalH = bounds.wallRows * bounds.wallRowH;
    let row = 0;
    if (bounds.wallRows > 0 && relY < wallTotalH) {
      row = Math.floor(relY / bounds.wallRowH);
    } else {
      row = bounds.wallRows + Math.floor((relY - wallTotalH) / bounds.tileH);
    }
    return {
      col,
      row: Math.max(0, Math.min(maxRow, row)),
    };
  }

  return {
    col: Math.max(0, Math.min(maxCol, Math.floor((x - bounds.originX) / bounds.tileW))),
    row: Math.max(0, Math.min(maxRow, Math.floor((y - bounds.originY) / bounds.tileH))),
  };
}

export function worldToProjectedScreen(
  x: number,
  y: number,
  cellSize: number,
  bounds: ProjectionBounds,
  projection: TileMapProjection
): { x: number; y: number } {
  if (projection === 'orthogonal') {
    return { x, y };
  }
  const safeCell = Math.max(1, cellSize);
  return gridCornerToScreen(x / safeCell, y / safeCell, bounds, projection);
}

export function projectedScreenToWorld(
  sx: number,
  sy: number,
  tilesX: number,
  tilesY: number,
  cellSize: number,
  bounds: ProjectionBounds,
  projection: TileMapProjection
): { x: number; y: number; col: number; row: number } {
  const safeTilesX = Math.max(1, tilesX);
  const safeTilesY = Math.max(1, tilesY);
  const safeCell = Math.max(1, cellSize);
  const maxCol = safeTilesX - 1;
  const maxRow = safeTilesY - 1;
  const maxW = safeTilesX * safeCell;
  const maxH = safeTilesY * safeCell;

  let u = (sx - bounds.originX) / bounds.tileW;
  let v = (sy - bounds.originY) / bounds.tileH;

  if (projection === 'isometric_2_1') {
    const dx = sx - bounds.originX;
    const dy = sy - bounds.originY;
    const halfW = bounds.tileW / 2;
    const halfH = bounds.tileH / 2;
    u = (dx / halfW + dy / halfH) * 0.5;
    v = (dy / halfH - dx / halfW) * 0.5;
  } else if (projection === 'dimetric_3_4') {
    const relY = sy - bounds.originY;
    const wallTotalH = bounds.wallRows * bounds.wallRowH;
    if (bounds.wallRows > 0 && relY < wallTotalH) {
      v = relY / bounds.wallRowH;
    } else {
      v = bounds.wallRows + (relY - wallTotalH) / bounds.tileH;
    }
  }

  return {
    x: Math.max(0, Math.min(maxW, Math.round(u * safeCell))),
    y: Math.max(0, Math.min(maxH, Math.round(v * safeCell))),
    col: Math.max(0, Math.min(maxCol, Math.floor(u))),
    row: Math.max(0, Math.min(maxRow, Math.floor(v))),
  };
}

