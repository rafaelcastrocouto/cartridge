import { JumpPointFinder, VectorFlowField } from '../../../app/pathfinding';

export interface FlowFieldArrowSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  h1x: number;
  h1y: number;
  h2x: number;
  h2y: number;
}

export interface FlowFieldPreviewData {
  field: VectorFlowField;
  shaftsD: string;
  headsD: string;
  arrows: FlowFieldArrowSegment[];
}

export function buildFlowFieldArrowPaths(
  field: VectorFlowField,
  jps: JumpPointFinder
): FlowFieldPreviewData {
  const shafts: string[] = [];
  const heads: string[] = [];
  const arrows: FlowFieldArrowSegment[] = [];
  const halfLen = Math.min(field.cellWidth, field.cellHeight) * 0.27;
  const headBack = halfLen * 0.62;
  const headWing = halfLen * 0.45;

  for (let r = 0; r < field.rows; r++) {
    for (let c = 0; c < field.cols; c++) {
      if (!jps.isWalkable(c, r)) continue;
      const idx = r * field.cols + c;
      if (field.distances[idx] <= 0) continue;
      const vx = field.dirX[idx];
      const vy = field.dirY[idx];
      if (vx === 0 && vy === 0) continue;

      const cx = (c + 0.5) * field.cellWidth;
      const cy = (r + 0.5) * field.cellHeight;
      const x1 = cx - vx * halfLen;
      const y1 = cy - vy * halfLen;
      const x2 = cx + vx * halfLen;
      const y2 = cy + vy * halfLen;
      const bx = x2 - vx * headBack;
      const by = y2 - vy * headBack;
      const h1x = bx - vy * headWing;
      const h1y = by + vx * headWing;
      const h2x = bx + vy * headWing;
      const h2y = by - vx * headWing;

      const sx = x1.toFixed(1);
      const sy = y1.toFixed(1);
      const txStr = x2.toFixed(1);
      const tyStr = y2.toFixed(1);
      const w1x = h1x.toFixed(1);
      const w1y = h1y.toFixed(1);
      const w2x = h2x.toFixed(1);
      const w2y = h2y.toFixed(1);

      shafts.push(`M${sx} ${sy}L${txStr} ${tyStr}`);
      heads.push(`M${w1x} ${w1y}L${txStr} ${tyStr}L${w2x} ${w2y}`);
      arrows.push({ x1, y1, x2, y2, h1x, h1y, h2x, h2y });
    }
  }

  return {
    field,
    shaftsD: shafts.join(''),
    headsD: heads.join(''),
    arrows,
  };
}
