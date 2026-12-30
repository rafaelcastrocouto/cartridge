import React from 'react';
import { GameData, EditorLayerSettings, Path } from '../../../app/constants';
import {
  EditorLayerMode,
  EditorMode,
  EditorToolId,
  SelectedEntity,
} from '../types';
import { FlowFieldPreviewData } from './flowFieldPreview';
import { buildPathEntity, buildPathPointEntity } from './geometry';

interface PathSvgLayerProps {
  baseData: GameData;
  gamePaths: Path[];
  showPathRegions: boolean;
  showLanePath: boolean;
  hidePathLines: boolean;
  showFlowArrows: boolean;
  flowFieldPreview: FlowFieldPreviewData | null;
  layerSettings: EditorLayerSettings;
  pathPreviewId: string | undefined;
  tileSpriteUrls: Record<string, string>;
  selectedPathId: string | null;
  hoveredPathId?: string | null;
  hoveredPathPointId?: string | null;
  selectedEntity: SelectedEntity;
  selectedLayerMode: EditorLayerMode;
  editorMode: EditorMode;
  activeTool: EditorToolId;
  worldUnitsPerScreenPx?: number;
  projectPoint?: (x: number, y: number) => { x: number; y: number };
  isBoxSelected: (source: SelectedEntity['source'], id: string | undefined) => boolean;
  onSelectGameObject: (e: React.MouseEvent, entity: SelectedEntity) => void;
}

export const PathSvgLayer: React.FC<PathSvgLayerProps> = ({
  gamePaths,
  showPathRegions,
  showLanePath,
  hidePathLines,
  showFlowArrows,
  flowFieldPreview,
  layerSettings,
  pathPreviewId,
  tileSpriteUrls,
  selectedPathId,
  hoveredPathId = null,
  hoveredPathPointId = null,
  selectedEntity,
  selectedLayerMode,
  editorMode,
  activeTool,
  worldUnitsPerScreenPx = 1,
  projectPoint,
  isBoxSelected,
  onSelectGameObject,
}) => {
  const pathLineWidthBoost = editorMode === 'paths' ? worldUnitsPerScreenPx : 0;
  const pt = (x: number, y: number) => (projectPoint ? projectPoint(x, y) : { x, y });
  const projectedFlow =
    showFlowArrows && flowFieldPreview
      ? projectPoint
        ? {
            shaftsD: flowFieldPreview.arrows
              .map((a) => {
                const p1 = projectPoint(a.x1, a.y1);
                const p2 = projectPoint(a.x2, a.y2);
                return `M${p1.x.toFixed(1)} ${p1.y.toFixed(1)}L${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
              })
              .join(''),
            headsD: flowFieldPreview.arrows
              .map((a) => {
                const p2 = projectPoint(a.x2, a.y2);
                const h1 = projectPoint(a.h1x, a.h1y);
                const h2 = projectPoint(a.h2x, a.h2y);
                return `M${h1.x.toFixed(1)} ${h1.y.toFixed(1)}L${p2.x.toFixed(1)} ${p2.y.toFixed(1)}L${h2.x.toFixed(1)} ${h2.y.toFixed(1)}`;
              })
              .join(''),
            target: projectPoint(flowFieldPreview.field.targetX, flowFieldPreview.field.targetY),
          }
        : {
            shaftsD: flowFieldPreview.shaftsD,
            headsD: flowFieldPreview.headsD,
            target: { x: flowFieldPreview.field.targetX, y: flowFieldPreview.field.targetY },
          }
      : null;

  return (
  <g>
    {projectedFlow && (
      <g pointerEvents="none" opacity={0.82}>
        <path
          d={projectedFlow.shaftsD}
          fill="none"
          stroke="#38bdf8"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <path
          d={projectedFlow.headsD}
          fill="none"
          stroke="#e0f2fe"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={projectedFlow.target.x}
          cy={projectedFlow.target.y}
          r={34}
          fill="rgba(56, 189, 248, 0.14)"
          stroke="#38bdf8"
          strokeWidth={4}
          strokeDasharray="10 8"
        />
      </g>
    )}
    {showPathRegions &&
      gamePaths
        .filter((path) => path.visible !== false)
        .map((path) => {
          if (!path.closed || path.points.length < 3) return null;
          const projectedPts = path.points.map((p) => pt(p.x, p.y));
          const regionD = `M ${projectedPts[0].x} ${projectedPts[0].y} ${projectedPts
            .slice(1)
            .map((p) => `L ${p.x} ${p.y}`)
            .join(' ')} Z`;
          const isRegionSelected = selectedPathId === path.id && selectedEntity.source === 'path';
          const isRegionHovered = hoveredPathId === path.id;
          return (
            <path
              key={`region-${path.id}`}
              d={regionD}
              fill={
                isRegionSelected
                  ? 'rgba(56, 189, 248, 0.3)'
                  : isRegionHovered
                    ? 'rgba(253, 224, 71, 0.22)'
                    : 'rgba(56, 189, 248, 0.16)'
              }
              stroke={isRegionSelected ? '#38bdf8' : isRegionHovered ? '#fde047' : 'none'}
              strokeWidth={isRegionSelected || isRegionHovered ? 4 + pathLineWidthBoost : 0}
              pointerEvents="none"
            />
          );
        })}
    {showLanePath && (
      <>
        {gamePaths
          .filter((path) => path.visible !== false)
          .map((path, pathIdx) => {
            const hasLine = path.points.length >= 2;
            const projectedPts = path.points.map((p) => pt(p.x, p.y));
            const d = hasLine
              ? `M ${projectedPts[0].x} ${projectedPts[0].y} ${projectedPts
                  .slice(1)
                  .map((p) => `L ${p.x} ${p.y}`)
                  .join(' ')}${path.closed && path.points.length >= 3 ? ' Z' : ''}`
              : '';
            const isPathSelected = selectedPathId === path.id && selectedEntity.source === 'path';
            const isPathHovered = hoveredPathId === path.id;
            return (
              <g key={path.id}>
                {hasLine && !hidePathLines && layerSettings.path.sprites.length > 0 && (
                  <path
                    d={d}
                    fill="none"
                    stroke={
                      pathPreviewId && tileSpriteUrls[pathPreviewId]
                        ? 'url(#editor-path-pattern)'
                        : '#fbbf24'
                    }
                    strokeWidth={layerSettings.path.width + pathLineWidthBoost}
                    opacity={0.28}
                    pointerEvents="none"
                  />
                )}
                {hasLine && !hidePathLines && isPathHovered && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth={16 + pathLineWidthBoost}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.35}
                    pointerEvents="none"
                  />
                )}
                {hasLine && !hidePathLines && (
                  <path
                    d={d}
                    fill="none"
                    stroke={isPathSelected ? '#38bdf8' : isPathHovered ? '#fde047' : '#fbbf24'}
                    strokeWidth={(isPathSelected || isPathHovered ? 8 : 6) + pathLineWidthBoost}
                    strokeDasharray="36 22"
                    opacity={isPathSelected || isPathHovered ? 0.95 : 0.75}
                    pointerEvents="none"
                  />
                )}
                {hasLine && !hidePathLines && (
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={28 + pathLineWidthBoost}
                    className={editorMode === 'paths' && activeTool === 'select' ? 'cursor-move' : undefined}
                    pointerEvents={
                      editorMode === 'paths' && activeTool === 'select' ? 'stroke' : 'none'
                    }
                    onClick={(e) =>
                      onSelectGameObject(e, buildPathEntity(path, layerSettings.path.width))
                    }
                  />
                )}
                {path.points.map((point, ptIdx) => {
                  const sp = projectedPts[ptIdx] ?? pt(point.x, point.y);
                  const pointEntityId = `${path.id}:${ptIdx}`;
                  const selected =
                    (selectedEntity.source === 'pathPoint' && selectedEntity.id === pointEntityId) ||
                    isBoxSelected('pathPoint', pointEntityId);
                  const hovered = hoveredPathPointId === pointEntityId;
                  const ptLabel =
                    pathIdx === 0 && path.points.length === 2
                      ? ptIdx === 0
                        ? 'START'
                        : 'END'
                      : `P${ptIdx + 1}`;
                  return (
                    <g
                      key={pointEntityId}
                      className={
                        editorMode === 'paths' && activeTool === 'select' ? 'cursor-move' : undefined
                      }
                      pointerEvents={
                        editorMode === 'paths' && activeTool === 'select' ? 'all' : 'none'
                      }
                      onClick={(e) => onSelectGameObject(e, buildPathPointEntity(path, ptIdx))}
                    >
                      {selected && (
                        <circle
                          cx={sp.x}
                          cy={sp.y}
                          r={28}
                          fill="none"
                          stroke="#fde047"
                          strokeWidth={6}
                          pointerEvents="none"
                        />
                      )}
                      {hovered && !selected && (
                        <circle
                          cx={sp.x}
                          cy={sp.y}
                          r={26}
                          fill="rgba(253, 224, 71, 0.22)"
                          stroke="#fde047"
                          strokeWidth={4}
                          pointerEvents="none"
                        />
                      )}
                      <circle
                        cx={sp.x}
                        cy={sp.y}
                        r={18}
                        fill={selectedLayerMode === 'path' ? '#38bdf8' : '#fbbf24'}
                        stroke={selected || hovered ? '#fde047' : '#fff5db'}
                        strokeWidth={4}
                      />
                      <text
                        x={sp.x}
                        y={sp.y - 28}
                        textAnchor="middle"
                        fill="#fff5db"
                        fontSize={18}
                        fontWeight="bold"
                        pointerEvents="none"
                      >
                        {ptLabel}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
      </>
    )}
  </g>
  );
};
