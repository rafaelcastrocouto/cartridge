import React, { useEffect, useMemo, useState } from 'react';
import {
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Grid3X3,
  Layers,
  MonitorSmartphone,
  Shuffle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getCompositedCharacterDataUrl,
  getRigById,
  type CharacterCreatorConfig,
  type SavedCharacterAppearance,
} from '../../../app/characterCreator';
import { getSpriteCanvas, getSpriteDataUrl } from '../../../app/sprites';

type BackdropKind = 'checker' | 'dark' | 'sky' | 'meadow';

interface CharViewportProps {
  config: CharacterCreatorConfig;
  selectedRigId: string;
  selectedSlotId?: string;
  previewAppearance: SavedCharacterAppearance;
  spriteRevision?: number;
  zoom: number;
  showGrid: boolean;
  onToggleGrid?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomReset?: () => void;
  onSelectSlot?: (slotId: string) => void;
  onUpdateConfig?: (updater: (draft: CharacterCreatorConfig) => CharacterCreatorConfig) => void;
  onUpdatePreview: (next: SavedCharacterAppearance) => void;
  onRandomizePreview: () => void;
}

const BACKDROP_STYLES: Record<BackdropKind, React.CSSProperties> = {
  checker: {
    backgroundImage:
      'linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.06) 75%)',
    backgroundSize: '20px 20px',
    backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
    backgroundColor: '#1b1522',
  },
  dark: {
    backgroundColor: '#120e17',
  },
  sky: {
    backgroundImage: 'linear-gradient(180deg, #74b9ff 0%, #c8ecff 65%, #fff5dc 100%)',
  },
  meadow: {
    backgroundImage: 'linear-gradient(180deg, #9ad6ff 0%, #d8f2ff 55%, #78c850 56%, #5da83c 100%)',
  },
};

export const CharViewport: React.FC<CharViewportProps> = ({
  config,
  selectedRigId,
  selectedSlotId,
  previewAppearance,
  spriteRevision = 0,
  zoom,
  showGrid,
  onToggleGrid,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onSelectSlot,
  onUpdateConfig,
  onUpdatePreview,
  onRandomizePreview,
}) => {
  const [viewMode, setViewMode] = useState<'rig' | 'screen'>('rig');
  const [expression, setExpression] = useState<string>('neutral');
  const [autoBlink, setAutoBlink] = useState(true);
  const [isBlinking, setIsBlinking] = useState(false);
  const [backdrop, setBackdrop] = useState<BackdropKind>('sky');
  const [showCrosshair, setShowCrosshair] = useState(false);
  const [showLayerStrip, setShowLayerStrip] = useState(true);
  const [activeCatSlotId, setActiveCatSlotId] = useState<string>('');
  const [localGrid, setLocalGrid] = useState(showGrid);

  useEffect(() => {
    setLocalGrid(showGrid);
  }, [showGrid]);

  const effectiveGrid = onToggleGrid ? showGrid : localGrid;

  const rig = getRigById(config, selectedRigId);
  const effectiveExpression = isBlinking ? 'blink' : expression;

  useEffect(() => {
    if (!autoBlink || expression !== 'neutral') {
      setIsBlinking(false);
      return;
    }
    const timer = window.setInterval(() => {
      setIsBlinking(true);
      window.setTimeout(() => setIsBlinking(false), 160);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [autoBlink, expression]);

  const sortedSlots = useMemo(
    () => (rig ? [...rig.slots].sort((a, b) => a.zIndex - b.zIndex) : []),
    [rig]
  );

  const effectiveSlotId =
    activeCatSlotId && sortedSlots.some((s) => s.id === activeCatSlotId)
      ? activeCatSlotId
      : sortedSlots[0]?.id ?? '';
  const activeSlot = sortedSlots.find((s) => s.id === effectiveSlotId);

  const previewDataUrl = useMemo(() => {
    if (!rig) return '';
    return getCompositedCharacterDataUrl(
      config,
      { ...previewAppearance, rigId: rig.id },
      (key) => getSpriteCanvas(key),
      { expression: effectiveExpression, spriteRevision }
    );
  }, [config, rig, previewAppearance, effectiveExpression, spriteRevision]);

  const baseW = rig?.baseWidth ?? 48;
  const baseH = rig?.baseHeight ?? 64;
  // Base 4x crisp scale multiplied smoothly by the editor zoom level (0.5x -> 2x, 1x -> 4x, 5x -> 12x cap)
  const effectiveScale = Math.max(1, Math.min(12, Math.round(zoom * 4 * 10) / 10));
  const previewW = Math.round(baseW * effectiveScale);
  const previewH = Math.round(baseH * effectiveScale);
  const screenScale = Math.max(0.5, Math.min(2, zoom));

  const activePalette = activeSlot?.paletteId
    ? config.palettes.find((p) => p.id === activeSlot.paletteId)
    : undefined;

  const handleExportPng = () => {
    if (!previewDataUrl) return;
    const a = document.createElement('a');
    a.href = previewDataUrl;
    const safeName = (previewAppearance.name || rig?.id || 'character')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_');
    a.download = `${safeName}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleToggleSlotVisibility = (slotId: string) => {
    if (!onUpdateConfig || !rig) return;
    onUpdateConfig((draft) => ({
      ...draft,
      rigs: draft.rigs.map((r) =>
        r.id === rig.id
          ? {
              ...r,
              slots: r.slots.map((s) => (s.id === slotId ? { ...s, visible: !s.visible } : s)),
            }
          : r
      ),
    }));
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = rig?.presets.find((p) => p.id === presetId);
    if (!preset || !rig) return;
    onUpdatePreview({
      ...previewAppearance,
      rigId: rig.id,
      selections: { ...previewAppearance.selections, ...preset.selections },
      tints: { ...previewAppearance.tints, ...preset.tints },
    });
  };

  const selectedLayerDef = selectedSlotId
    ? sortedSlots.find((s) => s.id === selectedSlotId)
    : undefined;

  return (
    <div className="flex flex-col h-full w-full p-3 gap-2.5 text-[#efe2c6] min-h-0">
      {/* Viewport Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#4d3c2b]/60 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('rig')}
            className={`rpg-btn px-2.5 py-1 text-[10px] inline-flex items-center gap-1 ${
              viewMode === 'rig' ? 'rpg-btn-active' : ''
            }`}
          >
            <Eye size={13} />
            <span>Rig Preview</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('screen')}
            className={`rpg-btn px-2.5 py-1 text-[10px] inline-flex items-center gap-1 ${
              viewMode === 'screen' ? 'rpg-btn-active' : ''
            }`}
          >
            <MonitorSmartphone size={13} />
            <span>Screen Preview</span>
          </button>
          <div className="w-px h-5 bg-[#4d3c2b]/70 mx-0.5" />
          <button
            type="button"
            title="Toggle pixel grid"
            aria-pressed={effectiveGrid}
            onClick={() => (onToggleGrid ? onToggleGrid() : setLocalGrid((g) => !g))}
            className={`rpg-btn px-1.5 py-1 ${effectiveGrid ? 'rpg-btn-active' : ''}`}
          >
            <Grid3X3 size={13} />
          </button>
          <button
            type="button"
            title="Toggle center crosshair"
            aria-pressed={showCrosshair}
            onClick={() => setShowCrosshair((c) => !c)}
            className={`rpg-btn px-1.5 py-1 ${showCrosshair ? 'rpg-btn-active' : ''}`}
          >
            <Crosshair size={13} />
          </button>
          <button
            type="button"
            title="Toggle layer quick-bar"
            aria-pressed={showLayerStrip}
            onClick={() => setShowLayerStrip((v) => !v)}
            className={`rpg-btn px-1.5 py-1 ${showLayerStrip ? 'rpg-btn-active' : ''}`}
          >
            <Layers size={13} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          {(onZoomOut || onZoomIn) && (
            <div className="inline-flex items-center gap-0.5 mr-1">
              <button
                type="button"
                title="Zoom out"
                onClick={onZoomOut}
                className="rpg-btn px-1.5 py-1"
              >
                <ZoomOut size={12} />
              </button>
              <button
                type="button"
                title="Reset zoom"
                onClick={onZoomReset}
                className="rpg-btn px-1.5 py-0.5 tabular-nums min-w-[44px]"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                title="Zoom in"
                onClick={onZoomIn}
                className="rpg-btn px-1.5 py-1"
              >
                <ZoomIn size={12} />
              </button>
            </div>
          )}

          {viewMode === 'rig' && (
            <div className="inline-flex items-center gap-0.5" role="group" aria-label="Stage backdrop">
              {(['sky', 'meadow', 'checker', 'dark'] as BackdropKind[]).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBackdrop(b)}
                  className={`rpg-btn px-1.5 py-0.5 capitalize text-[9px] ${
                    backdrop === b ? 'rpg-btn-active' : ''
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          )}

          <label className="inline-flex items-center gap-1 cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={autoBlink}
              onChange={(e) => setAutoBlink(e.target.checked)}
            />
            <span>Blink</span>
          </label>
          <select
            aria-label="Preview expression"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            className="rpg-well px-1.5 py-0.5 text-[10px] text-[#f5ebd1]"
          >
            {(rig?.defaultExpressions ?? ['neutral', 'blink', 'happy']).map((ex) => (
              <option key={ex} value={ex}>
                {ex}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onRandomizePreview}
            className="rpg-btn px-2 py-0.5 text-[10px] inline-flex items-center gap-1"
          >
            <Shuffle size={12} />
            <span>Roll</span>
          </button>
          <button
            type="button"
            disabled={!previewDataUrl}
            onClick={handleExportPng}
            title="Export composited character PNG"
            className="rpg-btn px-2 py-0.5 text-[10px] inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Download size={12} />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {/* Quick Presets Bar */}
      {rig && rig.presets.length > 0 && viewMode === 'rig' && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] shrink-0">
          <span className="text-[#b9a282]">Presets:</span>
          {rig.presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              className="rpg-btn px-2 py-0.5 text-[10px]"
            >
              {preset.name}
            </button>
          ))}
        </div>
      )}

      {viewMode === 'rig' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-2">
          <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center rpg-well p-4">
            <div
              className="relative flex-none flex items-center justify-center border border-[#4d3c2b]/80 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
              style={{
                width: Math.max(160, previewW + 32),
                height: Math.max(180, previewH + 32),
                ...BACKDROP_STYLES[backdrop],
              }}
            >
              {/* Pixel Grid Overlay */}
              {effectiveGrid && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(0,0,0,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.16) 1px, transparent 1px)',
                    backgroundSize: `${Math.max(4, effectiveScale * 4)}px ${Math.max(4, effectiveScale * 4)}px`,
                    backgroundPosition: 'center center',
                  }}
                />
              )}

              {/* Crosshair Guide */}
              {showCrosshair && (
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-[#ff4d6d]/65" />
                  <div className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-[#ff4d6d]/65" />
                </div>
              )}

              {/* Character Frame Bounds */}
              <div
                className="relative flex items-center justify-center"
                style={{
                  width: previewW,
                  height: previewH,
                  outline: effectiveGrid ? '1px dashed rgba(255,216,89,0.55)' : undefined,
                }}
              >
                {previewDataUrl ? (
                  <img
                    src={previewDataUrl}
                    alt={previewAppearance.name || 'Character preview'}
                    className="pixel-img select-none"
                    style={{ width: previewW, height: previewH }}
                    draggable={false}
                  />
                ) : (
                  <div className="text-[11px] text-[#b9a282] text-center px-3 flex flex-col items-center gap-2">
                    <Grid3X3 size={22} className="opacity-60" />
                    <span>Add part sprites to rig layers to preview.</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#b9a282] shrink-0">
            <span className="tabular-nums">
              {previewAppearance.name || 'Unnamed'} · {baseW}×{baseH}px · {effectiveScale.toFixed(1)}× ·
              Expr: {effectiveExpression}
              {selectedLayerDef
                ? ` · Layer: ${selectedLayerDef.label} (${selectedLayerDef.offsetX},${selectedLayerDef.offsetY})`
                : ''}
            </span>
            <span className="text-[9px] opacity-80">Ctrl/Cmd + Scroll or toolbar to zoom</span>
          </div>

          {/* Layer Visibility Strip */}
          {showLayerStrip && sortedSlots.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-[#4d3c2b]/60 shrink-0">
              <span className="text-[9px] text-[#b9a282] mr-1">Layers:</span>
              {sortedSlots.map((slot) => {
                const isSelected = slot.id === selectedSlotId;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    title={slot.visible ? `Click to select or hide ${slot.label}` : `Show ${slot.label}`}
                    onClick={() => {
                      if (onSelectSlot) onSelectSlot(slot.id);
                      if (isSelected || !slot.visible) {
                        handleToggleSlotVisibility(slot.id);
                      }
                    }}
                    className={`rpg-btn px-1.5 py-0.5 text-[9px] inline-flex items-center gap-1 ${
                      isSelected ? 'rpg-btn-active' : ''
                    } ${!slot.visible ? 'opacity-45 line-through' : ''}`}
                  >
                    {slot.visible ? <Eye size={10} /> : <EyeOff size={10} />}
                    <span>{slot.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Interactive Player-Facing Creator Preview (Zoom-scaled) */
        <div className="flex-1 min-h-0 overflow-auto flex items-start justify-center p-2">
          <div
            style={{
              transform: `scale(${screenScale})`,
              transformOrigin: 'top center',
            }}
            className="w-full max-w-[780px] transition-transform duration-100"
          >
            <div className="rpg-window w-full p-4 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4">
              <div className="flex flex-col items-center justify-center gap-3 rpg-well p-4">
                <div className="text-center">
                  <div className="text-[14px] font-semibold text-[#ffe9b3]">
                    {config.screenTitle}
                  </div>
                  {config.screenSubtitle && (
                    <div className="text-[10px] text-[#b9a282] mt-0.5">{config.screenSubtitle}</div>
                  )}
                </div>
                {previewDataUrl && (
                  <img
                    src={previewDataUrl}
                    alt={previewAppearance.name}
                    className="pixel-img w-36 h-48 object-contain"
                    draggable={false}
                  />
                )}
                {config.allowNameInput && (
                  <input
                    type="text"
                    maxLength={config.maxNameLength}
                    value={previewAppearance.name}
                    onChange={(e) =>
                      onUpdatePreview({ ...previewAppearance, name: e.target.value })
                    }
                    placeholder="Character name"
                    className="rpg-well w-full px-2.5 py-1.5 text-[12px] text-center text-[#f5ebd1]"
                  />
                )}
                <div className="flex items-center gap-2 w-full">
                  {config.showRandomize && (
                    <button
                      type="button"
                      onClick={onRandomizePreview}
                      className="rpg-btn flex-1 py-1.5 text-[10px]"
                    >
                      Randomize
                    </button>
                  )}
                  <button type="button" className="rpg-btn rpg-btn-active flex-1 py-1.5 text-[10px]">
                    {config.confirmLabel}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 min-w-0">
                <div className="flex flex-wrap gap-1">
                  {sortedSlots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setActiveCatSlotId(slot.id)}
                      className={`rpg-btn px-2.5 py-1 text-[10px] whitespace-nowrap ${
                        slot.id === activeSlot?.id ? 'rpg-btn-active' : ''
                      }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
                {activeSlot && (
                  <>
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-44 overflow-y-auto">
                      {!activeSlot.required && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextSel = { ...previewAppearance.selections };
                            delete nextSel[activeSlot.id];
                            onUpdatePreview({ ...previewAppearance, selections: nextSel });
                          }}
                          className={`rpg-btn py-2 text-[10px] ${
                            !previewAppearance.selections[activeSlot.id] ? 'rpg-btn-active' : ''
                          }`}
                        >
                          None
                        </button>
                      )}
                      {activeSlot.options.map((opt) => {
                        const url = getSpriteDataUrl(opt.spriteKey);
                        const selected = previewAppearance.selections[activeSlot.id] === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onUpdatePreview({
                                ...previewAppearance,
                                selections: {
                                  ...previewAppearance.selections,
                                  [activeSlot.id]: opt.id,
                                },
                              })
                            }
                            className={`rpg-btn p-1.5 flex flex-col items-center gap-0.5 ${
                              selected ? 'rpg-btn-active' : ''
                            }`}
                          >
                            {url && (
                              <img src={url} alt={opt.label} className="pixel-img w-10 h-12 object-contain" />
                            )}
                            <span className="text-[9px] truncate w-full">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    {activeSlot.tintable && activePalette && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#4d3c2b]/60">
                        {activePalette.colors.map((hex) => {
                          const selected =
                            (previewAppearance.tints[activeSlot.id] ?? '').toLowerCase() ===
                            hex.toLowerCase();
                          return (
                            <button
                              key={hex}
                              type="button"
                              title={hex}
                              onClick={() =>
                                onUpdatePreview({
                                  ...previewAppearance,
                                  tints: { ...previewAppearance.tints, [activeSlot.id]: hex },
                                })
                              }
                              className={`w-7 h-7 border-2 cursor-pointer ${
                                selected ? 'border-[#ffd859] scale-110' : 'border-[#3a2832]'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
