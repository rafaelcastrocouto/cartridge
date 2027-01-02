import React, { useEffect, useMemo, useState } from 'react';
import { Check, Shuffle, Sparkles, X } from 'lucide-react';
import {
  createDefaultAppearance,
  getCompositedCharacterDataUrl,
  getRigById,
  randomizeAppearance,
  type CharacterCreatorConfig,
  type SavedCharacterAppearance,
} from '../app/characterCreator';
import { getSpriteCanvas, getSpriteDataUrl } from '../app/sprites';

interface CharacterCreatorOverlayProps {
  config: CharacterCreatorConfig;
  rigId?: string;
  initialAppearance?: SavedCharacterAppearance | null;
  allowCancel?: boolean;
  title?: string;
  subtitle?: string;
  confirmLabel?: string;
  spriteRevision?: number;
  onConfirm: (appearance: SavedCharacterAppearance) => void;
  onCancel?: () => void;
}

export const CharacterCreatorOverlay: React.FC<CharacterCreatorOverlayProps> = ({
  config,
  rigId,
  initialAppearance,
  allowCancel = false,
  title,
  subtitle,
  confirmLabel,
  spriteRevision = 0,
  onConfirm,
  onCancel,
}) => {
  const rig = getRigById(config, rigId ?? initialAppearance?.rigId ?? config.defaultRigId);

  const [appearance, setAppearance] = useState<SavedCharacterAppearance>(() => {
    const base = createDefaultAppearance(config, rig?.id);
    if (!initialAppearance) return base;
    return {
      rigId: rig?.id ?? initialAppearance.rigId,
      name: initialAppearance.name || base.name,
      selections: { ...base.selections, ...initialAppearance.selections },
      tints: { ...base.tints, ...initialAppearance.tints },
    };
  });
  const [activeSlotId, setActiveSlotId] = useState<string>(() => rig?.slots[0]?.id ?? '');
  const [expression, setExpression] = useState<string>('neutral');
  const [isBlinking, setIsBlinking] = useState(false);

  const visibleSlots = useMemo(
    () => (rig?.slots ?? []).filter((s) => s.visible && !s.locked),
    [rig]
  );

  useEffect(() => {
    if (!visibleSlots.some((s) => s.id === activeSlotId)) {
      setActiveSlotId(visibleSlots[0]?.id ?? '');
    }
  }, [visibleSlots, activeSlotId]);

  useEffect(() => {
    if (expression !== 'neutral') {
      setIsBlinking(false);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const timer = window.setInterval(() => {
      setIsBlinking(true);
      window.setTimeout(() => setIsBlinking(false), 160);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [expression]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && allowCancel && onCancel) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [allowCancel, onCancel]);

  const activeSlot = visibleSlots.find((s) => s.id === activeSlotId) ?? visibleSlots[0] ?? null;
  const activePalette = useMemo(
    () => config.palettes.find((p) => p.id === activeSlot?.paletteId) ?? null,
    [config.palettes, activeSlot?.paletteId]
  );

  const effectiveExpression = isBlinking ? 'blink' : expression;
  const previewUrl = useMemo(() => {
    if (!rig) return '';
    return getCompositedCharacterDataUrl(config, appearance, getSpriteCanvas, {
      expression: effectiveExpression,
      spriteRevision,
    });
  }, [rig, config, appearance, effectiveExpression, spriteRevision]);

  const heading = title || config.screenTitle || 'Create Your Look';
  const sub = subtitle || config.screenSubtitle || 'Pick your style before heading into town';
  const cta = confirmLabel || config.confirmLabel || 'Enter Town';
  const maxNameLen = Math.max(2, config.maxNameLength || 14);

  const handleRandomize = () => {
    setAppearance((prev) => randomizeAppearance(config, prev));
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = rig?.presets.find((p) => p.id === presetId);
    if (!preset || !rig) return;
    setAppearance((prev) => ({
      rigId: rig.id,
      name: prev.name,
      selections: { ...prev.selections, ...preset.selections },
      tints: { ...prev.tints, ...preset.tints },
    }));
  };

  const handleConfirm = () => {
    const trimmed = appearance.name.trim().slice(0, maxNameLen);
    onConfirm({
      ...appearance,
      name: trimmed || config.defaultName || 'Sunny',
    });
  };

  if (!rig) return null;

  return (
    <div
      data-gamepad-scope="modal"
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-[#1b1410]/85 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="cc-modal w-full max-w-4xl max-h-[94dvh] flex flex-col rounded-md border-[3px] border-[#6b4423] bg-[#fff5e1] text-[#3a2618] shadow-[0_14px_40px_rgba(0,0,0,0.55)] overflow-hidden">
        {/* Header */}
        <div className="cc-header flex items-center justify-between gap-3 px-4 py-2.5 bg-[#f7d894] border-b-[3px] border-[#6b4423] shrink-0">
          <div className="min-w-0">
            <h2 className="cc-title font-rpg-title text-[14px] sm:text-[17px] text-[#4a2b13] truncate m-0">
              {heading}
            </h2>
            <p className="cc-muted text-[11px] text-[#6b4423] truncate m-0">{sub}</p>
          </div>
          {allowCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              data-gamepad-back="true"
              aria-label="Cancel"
              className="cc-btn-soft min-w-[44px] min-h-[44px] rounded border-2 border-[#6b4423] bg-[#ffe7b8] hover:bg-[#ffd98f] text-[#4a2b13] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          {/* Left Portrait & Name Stage */}
          <div className="cc-stage-col w-full md:w-[290px] shrink-0 flex flex-col items-center gap-3 p-4 bg-[#f5e3be] border-b-[2px] md:border-b-0 md:border-r-[2px] border-[#d2b07d]">
            <div className="cc-portrait-frame relative w-44 h-44 sm:w-52 sm:h-52 rounded-md border-[3px] border-[#6b4423] bg-[radial-gradient(circle_at_50%_75%,#fff9ec_0%,#e8f7ff_62%,#bde5f7_100%)] flex items-center justify-center shadow-inner">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt={appearance.name || 'Character preview'}
                  className="pixel-img w-36 h-44 object-contain select-none"
                  draggable={false}
                />
              )}
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-24 h-3 rounded-full bg-[#3a2618]/20 pointer-events-none" />
            </div>

            {config.allowNameInput && (
              <div className="w-full flex flex-col gap-1">
                  <label
                    htmlFor="char-creator-name"
                    className="cc-muted text-[10px] font-bold uppercase tracking-wider text-[#6b4423]"
                  >
                    Name
                  </label>
                  <input
                    id="char-creator-name"
                    type="text"
                    maxLength={maxNameLen}
                    value={appearance.name}
                    onChange={(e) =>
                      setAppearance((prev) => ({
                        ...prev,
                        name: e.target.value.slice(0, maxNameLen),
                      }))
                    }
                    placeholder={config.defaultName || 'Sunny'}
                    className="cc-input w-full min-h-[44px] px-3 rounded border-2 border-[#8c6239] bg-white text-[#3a2618] text-[14px] font-bold outline-none focus:border-[#d97706]"
                  />
              </div>
            )}

            {/* Quick expression toggle */}
            <div className="w-full flex flex-wrap gap-1.5 justify-center">
              {(rig.defaultExpressions.length > 0
                ? rig.defaultExpressions.filter((e) => e !== 'blink').slice(0, 4)
                : ['neutral', 'happy', 'sparkle', 'wink']
              ).map((exp) => (
                <button
                  key={exp}
                  type="button"
                  onClick={() => setExpression(exp)}
                  className={`min-h-[34px] px-2.5 rounded border-2 text-[11px] font-bold capitalize cursor-pointer transition-colors ${
                    expression === exp
                      ? 'bg-[#d97706] border-[#78350f] text-white'
                      : 'cc-chip bg-[#fff8ea] border-[#b0895a] text-[#5c3c22] hover:bg-[#ffefc8]'
                  }`}
                >
                  {exp}
                </button>
              ))}
            </div>

            <div className="w-full flex flex-col gap-2">
              {config.showRandomize && (
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="cc-btn-soft w-full min-h-[44px] px-3 rounded border-2 border-[#6b4423] bg-[#ffe7b8] hover:bg-[#ffd98f] text-[#4a2b13] text-[12px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Shuffle size={15} />
                  <span>Randomize</span>
                </button>
              )}

              {rig.presets.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="cc-muted text-[10px] font-bold uppercase tracking-wider text-[#6b4423] inline-flex items-center gap-1">
                    <Sparkles size={11} />
                    Starter Looks
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {rig.presets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className="cc-chip min-h-[38px] px-2 rounded border-2 border-[#b0895a] bg-[#fff8ea] hover:bg-[#ffefc8] text-[#4a2b13] text-[11px] font-bold truncate cursor-pointer"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Customization Tabs & Parts */}
          <div className="cc-right-col flex-1 min-w-0 flex flex-col overflow-hidden bg-[#fff9ed]">
            {/* Category Tabs */}
            <div className="cc-tabs flex flex-wrap gap-1.5 p-3 border-b-2 border-[#e3c99e] bg-[#fbf0d8] shrink-0">
              {visibleSlots.map((slot) => {
                const active = slot.id === activeSlot?.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setActiveSlotId(slot.id)}
                    aria-pressed={active}
                    className={`min-h-[40px] px-3 rounded border-2 text-[12px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'cc-tab-active bg-[#e89d2c] border-[#6b4423] text-white shadow-[0_2px_0_#6b4423]'
                        : 'cc-chip bg-[#fff8ea] border-[#c29b68] text-[#5c3c22] hover:bg-[#ffefc8]'
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>

            {/* Parts & Color Swatches */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 flex flex-col gap-4">
              {activeSlot && activeSlot.tintable && activePalette && activePalette.colors.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="cc-muted text-[11px] font-bold uppercase tracking-wider text-[#6b4423]">
                    {activePalette.label}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activePalette.colors.map((hex) => {
                      const selected =
                        (appearance.tints[activeSlot.id] ?? activeSlot.defaultTint ?? '').toLowerCase() ===
                        hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            setAppearance((prev) => ({
                              ...prev,
                              tints: {
                                ...prev.tints,
                                [activeSlot.id]: hex,
                              },
                            }))
                          }
                          title={hex}
                          aria-label={`Color ${hex}`}
                          aria-pressed={selected}
                          className={`w-11 h-11 rounded-md border-[3px] cursor-pointer transition-transform ${
                            selected
                              ? 'border-[#3a2618] scale-110 shadow-[0_0_0_2px_#ffd166]'
                              : 'border-[#b0895a] hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {activeSlot && (
                <div className="flex flex-col gap-2">
                  <div className="cc-muted text-[11px] font-bold uppercase tracking-wider text-[#6b4423]">
                    {activeSlot.label} Styles
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {!activeSlot.required && (
                      <button
                        type="button"
                        onClick={() =>
                          setAppearance((prev) => ({
                            ...prev,
                            selections: { ...prev.selections, [activeSlot.id]: '' },
                          }))
                        }
                        className={`min-h-[82px] p-2 rounded-md border-2 flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                          !appearance.selections[activeSlot.id]
                            ? 'cc-card-selected bg-[#ffe19c] border-[#6b4423] text-[#4a2b13] shadow-[0_2px_0_#6b4423]'
                            : 'cc-card bg-white border-[#d6b788] text-[#7a5a3a] hover:bg-[#fff4db]'
                        }`}
                      >
                        <X size={22} className="opacity-60" />
                        <span className="text-[11px] font-bold">None</span>
                      </button>
                    )}

                    {activeSlot.options.map((opt) => {
                      const selected = appearance.selections[activeSlot.id] === opt.id;
                      const thumbUrl = opt.spriteKey ? getSpriteDataUrl(opt.spriteKey) : '';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setAppearance((prev) => ({
                              ...prev,
                              selections: { ...prev.selections, [activeSlot.id]: opt.id },
                            }))
                          }
                          aria-pressed={selected}
                          className={`min-h-[82px] p-2 rounded-md border-2 flex flex-col items-center justify-between gap-1 cursor-pointer transition-colors ${
                            selected
                              ? 'cc-card-selected bg-[#ffe19c] border-[#6b4423] text-[#4a2b13] shadow-[0_2px_0_#6b4423]'
                              : 'cc-card bg-white border-[#d6b788] text-[#5c3c22] hover:bg-[#fff4db]'
                          }`}
                        >
                          <div className="w-12 h-12 flex items-center justify-center">
                            {thumbUrl ? (
                              <img
                                src={thumbUrl}
                                alt={opt.label}
                                className="pixel-img max-w-full max-h-full object-contain"
                                draggable={false}
                              />
                            ) : (
                              <span className="text-[10px] opacity-50">—</span>
                            )}
                          </div>
                          <span className="text-[11px] font-bold text-center leading-tight line-clamp-1">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="cc-footer flex items-center justify-end gap-2.5 px-4 py-3 bg-[#f7e4bc] border-t-[3px] border-[#6b4423] shrink-0">
          {allowCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="cc-chip min-h-[46px] px-4 rounded border-2 border-[#6b4423] bg-[#fff5e1] hover:bg-[#ffe7b8] text-[#4a2b13] text-[13px] font-bold cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            data-gamepad-default="true"
            onClick={handleConfirm}
            className="min-h-[46px] px-6 rounded border-2 border-[#4d2f0e] bg-[#4caf50] hover:bg-[#43a047] text-white text-[13px] font-bold inline-flex items-center gap-2 shadow-[0_3px_0_#2e6d31] active:translate-y-[1px] cursor-pointer"
          >
            <Check size={17} />
            <span>{cta}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
