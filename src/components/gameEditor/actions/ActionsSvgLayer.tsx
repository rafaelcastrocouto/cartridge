import React from 'react';
import { GameData, Path } from '../../../app/constants';
import { ActionRule } from '../../../app/gameActions';
import { ActionPickTarget, EditorSnapshot } from '../types';

interface ActionsSvgLayerProps {
  baseData: GameData;
  snapshot: EditorSnapshot;
  gamePaths: Path[];
  selectedRule: ActionRule | null;
  pickTarget: ActionPickTarget;
  projectPoint?: (x: number, y: number) => { x: number; y: number };
}

export const ActionsSvgLayer: React.FC<ActionsSvgLayerProps> = ({
  baseData,
  snapshot,
  gamePaths,
  selectedRule,
  pickTarget,
  projectPoint,
}) => {
  const pt = (x: number, y: number) => (projectPoint ? projectPoint(x, y) : { x, y });
  const referencedPathPoints: Array<{ key: string; x: number; y: number; label: string }> = [];
  const referencedUnitPoints: Array<{ key: string; x: number; y: number; label: string }> = [];
  const referencedRegionIds = new Set<string>();

  if (selectedRule) {
    selectedRule.triggers.forEach((t) => {
      if (t.regionPathId) referencedRegionIds.add(t.regionPathId);
    });
    selectedRule.conditions.forEach((c) => {
      if (c.regionPathId) referencedRegionIds.add(c.regionPathId);
    });
    selectedRule.actions.forEach((a) => {
      if (a.regionPathId) referencedRegionIds.add(a.regionPathId);
      if (a.pathId) {
        const pathObj = gamePaths.find((p) => p.id === a.pathId);
        if (pathObj && pathObj.points.length > 0) {
          const idx = Math.max(0, Math.min(pathObj.points.length - 1, a.pointIndex ?? 0));
          const p = pathObj.points[idx];
          const sp = pt(p.x, p.y);
          referencedPathPoints.push({
            key: `ref-pt-${a.id}`,
            x: sp.x,
            y: sp.y,
            label: `${pathObj.name} #${idx + 1}`,
          });
        }
      } else if (a.x !== undefined && a.y !== undefined && a.type !== 'destroy_unit') {
        const sp = pt(a.x, a.y);
        referencedPathPoints.push({
          key: `ref-xy-${a.id}`,
          x: sp.x,
          y: sp.y,
          label: `Spawn (${a.x}, ${a.y})`,
        });
      }
      if ((a.type === 'destroy_unit' || a.targetRef) && a.x !== undefined && a.y !== undefined) {
        const sp = pt(a.x, a.y);
        referencedUnitPoints.push({
          key: `ref-unit-${a.id}`,
          x: sp.x,
          y: sp.y,
          label: a.targetRef || 'Target Unit',
        });
      }
    });
  }

  return (
    <g pointerEvents="none">
      {/* Closed region highlights (active when picking closedPath or when rule references one) */}
      {gamePaths
        .filter(
          (p) =>
            p.closed &&
            p.points.length >= 3 &&
            (pickTarget?.kind === 'closedPath' || referencedRegionIds.has(p.id))
        )
        .map((p) => {
          const projectedPts = p.points.map((ptItem) => pt(ptItem.x, ptItem.y));
          const ptsAttr = projectedPts.map((sp) => `${sp.x},${sp.y}`).join(' ');
          const cx = Math.round(projectedPts.reduce((s, sp) => s + sp.x, 0) / projectedPts.length);
          const cy = Math.round(projectedPts.reduce((s, sp) => s + sp.y, 0) / projectedPts.length);
          const highlighted = referencedRegionIds.has(p.id);
          return (
            <g key={`act-reg-${p.id}`}>
              <polygon
                points={ptsAttr}
                fill={highlighted ? 'rgba(52, 211, 153, 0.24)' : 'rgba(250, 204, 21, 0.14)'}
                stroke={highlighted ? '#34d399' : '#facc15'}
                strokeWidth={highlighted ? 7 : 5}
                strokeDasharray="16 10"
              />
              <text
                x={cx}
                y={cy}
                textAnchor="middle"
                fill="#fff5db"
                stroke="#0f0b14"
                strokeWidth={6}
                paintOrder="stroke"
                fontSize={24}
                fontWeight="bold"
              >
                {p.name}
              </text>
            </g>
          );
        })}

      {/* Path point targets when picking a path point */}
      {pickTarget?.kind === 'pathPoint' &&
        gamePaths.map((p) => {
          const projectedPts = p.points.map((ptItem) => pt(ptItem.x, ptItem.y));
          return (
          <g key={`act-pick-path-${p.id}`}>
            {projectedPts.length >= 2 && (
              <polyline
                points={projectedPts.map((sp) => `${sp.x},${sp.y}`).join(' ')}
                fill="none"
                stroke="#38bdf8"
                strokeWidth={5}
                strokeDasharray="14 8"
                opacity={0.85}
              />
            )}
            {projectedPts.map((sp, idx) => (
              <g key={`${p.id}-${idx}`}>
                <circle
                  cx={sp.x}
                  cy={sp.y}
                  r={24}
                  fill="rgba(56, 189, 248, 0.25)"
                  stroke="#38bdf8"
                  strokeWidth={4}
                />
                <text
                  x={sp.x}
                  y={sp.y + 7}
                  textAnchor="middle"
                  fill="#ffffff"
                  stroke="#0f0b14"
                  strokeWidth={4}
                  paintOrder="stroke"
                  fontSize={20}
                  fontWeight="bold"
                >
                  {idx + 1}
                </text>
              </g>
            ))}
          </g>
          );
        })}

      {/* Unit / structure reticles when picking a unit */}
      {pickTarget?.kind === 'unit' && (
        <g>
          {(['blue', 'red'] as const).map((team) => {
            const tw = baseData.buildings.towers[team];
            if (tw.deleted || (snapshot.removedStructureIds ?? []).includes(`tower-${team}`)) {
              return null;
            }
            const sp = pt(tw.x, tw.y);
            return (
              <circle
                key={`pick-tw-${team}`}
                cx={sp.x}
                cy={sp.y}
                r={44}
                fill="rgba(248, 113, 113, 0.2)"
                stroke="#f87171"
                strokeWidth={5}
                strokeDasharray="10 6"
              />
            );
          })}
          {baseData.camps
            .filter((c) => !snapshot.removedCampIds.includes(c.id))
            .map((camp) => {
              const sp = pt(camp.x, camp.y);
              return (
              <circle
                key={`pick-camp-${camp.id}`}
                cx={sp.x}
                cy={sp.y}
                r={38}
                fill="rgba(250, 204, 21, 0.2)"
                stroke="#facc15"
                strokeWidth={4}
                strokeDasharray="8 6"
              />
              );
            })}
          {snapshot.placedItems.map((item) => {
            const sp = pt(item.x, item.y);
            return (
            <circle
              key={`pick-placed-${item.id}`}
              cx={sp.x}
              cy={sp.y}
              r={Math.max(28, item.radius + 8)}
              fill="rgba(56, 189, 248, 0.2)"
              stroke="#38bdf8"
              strokeWidth={4}
              strokeDasharray="8 6"
            />
            );
          })}
        </g>
      )}

      {/* Referenced spawn points from selected rule */}
      {referencedPathPoints.map((ptItem) => (
        <g key={ptItem.key}>
          <circle
            cx={ptItem.x}
            cy={ptItem.y}
            r={30}
            fill="rgba(250, 204, 21, 0.22)"
            stroke="#fde047"
            strokeWidth={5}
          />
          <line x1={ptItem.x - 40} y1={ptItem.y} x2={ptItem.x + 40} y2={ptItem.y} stroke="#fde047" strokeWidth={3} />
          <line x1={ptItem.x} y1={ptItem.y - 40} x2={ptItem.x} y2={ptItem.y + 40} stroke="#fde047" strokeWidth={3} />
          <text
            x={ptItem.x}
            y={ptItem.y - 38}
            textAnchor="middle"
            fill="#fde047"
            stroke="#0f0b14"
            strokeWidth={5}
            paintOrder="stroke"
            fontSize={20}
            fontWeight="bold"
          >
            {ptItem.label}
          </text>
        </g>
      ))}

      {/* Referenced unit targets from selected rule */}
      {referencedUnitPoints.map((ptItem) => (
        <g key={ptItem.key}>
          <circle
            cx={ptItem.x}
            cy={ptItem.y}
            r={36}
            fill="rgba(239, 68, 68, 0.24)"
            stroke="#f87171"
            strokeWidth={5}
          />
          <text
            x={ptItem.x}
            y={ptItem.y - 42}
            textAnchor="middle"
            fill="#fca5a5"
            stroke="#0f0b14"
            strokeWidth={5}
            paintOrder="stroke"
            fontSize={20}
            fontWeight="bold"
          >
            {ptItem.label}
          </text>
        </g>
      ))}
    </g>
  );
};
