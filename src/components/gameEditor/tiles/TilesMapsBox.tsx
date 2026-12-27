import React, { useState } from 'react';
import { Check, Map as MapIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import type { GameTileMap, TileMapProjection } from '../../../app/constants';
import {
  getProjectionShortBadge,
  TILE_MAP_PROJECTIONS,
} from '../../../app/tileProjection';

interface TilesMapsBoxProps {
  maps: GameTileMap[];
  activeMapId: string;
  onSelectGame: (mapId: string) => void;
  onCreateMap: (spec: {
    name: string;
    projection: TileMapProjection;
    tilesX: number;
    tilesY: number;
  }) => void;
  onRenameMap: (mapId: string, name: string) => void;
  onDeleteMap: (mapId: string) => void;
}

export const TilesMapsBox: React.FC<TilesMapsBoxProps> = ({
  maps,
  activeMapId,
  onSelectGame,
  onCreateMap,
  onRenameMap,
  onDeleteMap,
}) => {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newProjection, setNewProjection] = useState<TileMapProjection>('orthogonal');
  const [newTilesX, setNewTilesX] = useState(10);
  const [newTilesY, setNewTilesY] = useState(8);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim() || `Map ${maps.length + 1}`;
    onCreateMap({
      name,
      projection: newProjection,
      tilesX: Math.max(4, Math.min(64, Number(newTilesX) || 10)),
      tilesY: Math.max(4, Math.min(64, Number(newTilesY) || 8)),
    });
    setNewName('');
    setCreating(false);
  };

  const commitRename = (mapId: string, fallback: string) => {
    const trimmed = editDraft.trim();
    if (trimmed && trimmed !== fallback) {
      onRenameMap(mapId, trimmed);
    }
    setEditingId(null);
  };

  const canDelete = maps.length > 1;

  return (
    <section className="border-t border-[#4d3c2b] pt-2.5 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 text-[10px] text-[#ffe9b3] tracking-wider">
          <MapIcon size={12} className="text-[#e6b85f] shrink-0" />
          <span>MAPS</span>
          <span className="font-rpg-num text-[8px] text-[#c7baaa]">({maps.length})</span>
        </div>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          title="Add a new tile map"
          className={`rpg-btn px-1.5 py-0.5 text-[8px] inline-flex items-center gap-0.5 ${
            creating ? 'rpg-btn-active' : ''
          }`}
        >
          <Plus size={10} />
          <span>New</span>
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="rpg-well p-1.5 flex flex-col gap-1.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={`Map ${maps.length + 1}`}
            aria-label="New map name"
            className="rpg-well w-full px-1.5 py-1 text-[9px] text-[#ffe9b3]"
          />
          <select
            value={newProjection}
            onChange={(e) => setNewProjection(e.target.value as TileMapProjection)}
            aria-label="New map projection"
            className="rpg-well w-full px-1.5 py-1 text-[8px] text-[#ffe9b3]"
          >
            {TILE_MAP_PROJECTIONS.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.label}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1">
            <label className="flex items-center gap-1 text-[8px] text-[#d4c3a2] flex-1 min-w-0">
              <span>W</span>
              <input
                type="number"
                min={4}
                max={64}
                value={newTilesX}
                onChange={(e) => setNewTilesX(Number(e.target.value))}
                aria-label="New map width in tiles"
                className="rpg-well w-full min-w-0 px-1 py-0.5 text-[8px] text-[#ffe9b3]"
              />
            </label>
            <label className="flex items-center gap-1 text-[8px] text-[#d4c3a2] flex-1 min-w-0">
              <span>H</span>
              <input
                type="number"
                min={4}
                max={64}
                value={newTilesY}
                onChange={(e) => setNewTilesY(Number(e.target.value))}
                aria-label="New map height in tiles"
                className="rpg-well w-full min-w-0 px-1 py-0.5 text-[8px] text-[#ffe9b3]"
              />
            </label>
            <button
              type="submit"
              className="rpg-btn-gold px-2 py-1 text-[8px] text-[#fff5db] shrink-0"
            >
              Add
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-1 max-h-48 overflow-y-auto pr-0.5">
        {maps.map((tileMap) => {
          const active = tileMap.id === activeMapId;
          const isEditing = editingId === tileMap.id;
          const badge = getProjectionShortBadge(tileMap.projection);
          const meta = `${badge} · ${tileMap.tilesX}×${tileMap.tilesY}`;

          return (
            <div
              key={tileMap.id}
              className={`flex items-center gap-1 ${active ? 'ring-1 ring-[#e6b85f]' : ''}`}
            >
              {isEditing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitRename(tileMap.id, tileMap.name);
                  }}
                  className="flex-1 min-w-0 flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    onBlur={() => commitRename(tileMap.id, tileMap.name)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setEditingId(null);
                      }
                    }}
                    autoFocus
                    aria-label={`Rename ${tileMap.name} map`}
                    className="rpg-well flex-1 min-w-0 px-1.5 py-1 text-[9px] text-[#ffe9b3]"
                  />
                  <button
                    type="submit"
                    aria-label="Confirm map name"
                    className="rpg-btn w-6 h-6 p-0 flex items-center justify-center shrink-0 text-[#6ee7b7]"
                  >
                    <Check size={10} />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectGame(tileMap.id)}
                  onDoubleClick={() => {
                    setEditingId(tileMap.id);
                    setEditDraft(tileMap.name);
                  }}
                  aria-pressed={active}
                  title="Click to open map, double-click to rename"
                  className={`rpg-btn px-2 py-1 text-[9px] flex-1 min-w-0 flex items-center justify-between gap-1.5 ${
                    active ? 'rpg-btn-active' : ''
                  }`}
                >
                  <span className="truncate">{tileMap.name}</span>
                  <span className="font-rpg-num text-[7.5px] text-[#d4c3a2] shrink-0">
                    {meta}
                  </span>
                </button>
              )}
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(tileMap.id);
                    setEditDraft(tileMap.name);
                  }}
                  aria-label={`Rename ${tileMap.name} map`}
                  title={`Rename ${tileMap.name}`}
                  className="rpg-btn w-6 h-7 p-0 flex items-center justify-center shrink-0 text-[#d4c3a2]"
                >
                  <Pencil size={10} />
                </button>
              )}
              <button
                type="button"
                disabled={!canDelete}
                onClick={() => onDeleteMap(tileMap.id)}
                aria-label={`Delete ${tileMap.name} map`}
                title={canDelete ? `Delete ${tileMap.name}` : 'At least one map is required'}
                className="rpg-btn w-7 h-7 p-0 flex items-center justify-center shrink-0 text-[#fca5a5] disabled:opacity-35"
              >
                <Trash2 size={11} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
