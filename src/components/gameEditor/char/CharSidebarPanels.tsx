import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Search,
  Shuffle,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { SpriteSheetEntry } from '../../../app/atlas';
import {
  CHAR_LAYER_CATEGORIES,
  CHAR_LAYER_CATEGORY_META,
  type CharacterCreatorConfig,
  type CharacterRigDef,
  type CharLayerCategory,
  type CharLayerSlot,
  type CharPartOption,
  type CharTintMode,
  type SavedCharacterAppearance,
} from '../../../app/characterCreator';
import { getSpriteDataUrl } from '../../../app/sprites';

interface CharSidebarProps {
  config: CharacterCreatorConfig;
  selectedRigId: string;
  selectedSlotId: string;
  previewAppearance: SavedCharacterAppearance;
  availableSprites: SpriteSheetEntry[];
  onSelectRig: (rigId: string) => void;
  onSelectSlot: (slotId: string) => void;
  onUpdateConfig: (updater: (draft: CharacterCreatorConfig) => CharacterCreatorConfig) => void;
  onUpdatePreview: (next: SavedCharacterAppearance) => void;
  onRandomizePreview: () => void;
}

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export const CharSidebarPanels: React.FC<CharSidebarProps> = ({
  config,
  selectedRigId,
  selectedSlotId,
  previewAppearance,
  availableSprites,
  onSelectRig,
  onSelectSlot,
  onUpdateConfig,
  onUpdatePreview,
  onRandomizePreview,
}) => {
  const [spriteSearch, setSpriteSearch] = useState('');
  const [newPresetName, setNewPresetName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#ff8da1');
  const [activeTab, setActiveTab] = useState<'layers' | 'parts' | 'palettes' | 'screen'>('layers');

  const activeRig: CharacterRigDef | undefined =
    config.rigs.find((r) => r.id === selectedRigId) ?? config.rigs[0];
  const sortedSlots = useMemo(
    () => (activeRig ? [...activeRig.slots].sort((a, b) => a.zIndex - b.zIndex) : []),
    [activeRig]
  );
  const activeSlot: CharLayerSlot | undefined =
    sortedSlots.find((s) => s.id === selectedSlotId) ?? sortedSlots[0];

  const filteredSprites = useMemo(() => {
    const q = spriteSearch.trim().toLowerCase();
    return availableSprites
      .filter((s) => !q || s.key.toLowerCase().includes(q) || (s.category ?? '').toLowerCase().includes(q))
      .slice(0, 60);
  }, [availableSprites, spriteSearch]);

  const mutateRig = (fn: (rig: CharacterRigDef) => CharacterRigDef) => {
    if (!activeRig) return;
    onUpdateConfig((draft) => ({
      ...draft,
      rigs: draft.rigs.map((r) => (r.id === activeRig.id ? fn(r) : r)),
    }));
  };

  const mutateSlot = (slotId: string, fn: (slot: CharLayerSlot) => CharLayerSlot) => {
    mutateRig((rig) => ({
      ...rig,
      slots: rig.slots.map((s) => (s.id === slotId ? fn(s) : s)),
    }));
  };

  const handleAddRig = () => {
    const id = makeId('rig');
    const newRig: CharacterRigDef = {
      id,
      name: `Character ${config.rigs.length + 1}`,
      baseWidth: 48,
      baseHeight: 64,
      defaultExpressions: ['neutral', 'blink', 'happy'],
      slots: [
        {
          id: makeId('slot'),
          label: 'Body',
          category: 'body',
          zIndex: 20,
          required: true,
          visible: true,
          locked: false,
          tintable: true,
          tintMode: 'outline_safe',
          paletteId: config.palettes[0]?.id,
          defaultTint: config.palettes[0]?.colors[0] ?? '#ffd3b0',
          offsetX: 0,
          offsetY: 0,
          randomize: true,
          options: [],
        },
      ],
      presets: [],
    };
    onUpdateConfig((draft) => ({
      ...draft,
      rigs: [...draft.rigs, newRig],
    }));
    onSelectRig(id);
    onSelectSlot(newRig.slots[0].id);
  };

  const handleDuplicateRig = () => {
    if (!activeRig) return;
    const id = makeId('rig');
    const copy: CharacterRigDef = {
      ...(JSON.parse(JSON.stringify(activeRig)) as CharacterRigDef),
      id,
      name: `${activeRig.name} Copy`,
    };
    onUpdateConfig((draft) => ({ ...draft, rigs: [...draft.rigs, copy] }));
    onSelectRig(id);
  };

  const handleDeleteRig = () => {
    if (!activeRig || config.rigs.length <= 1) return;
    const remaining = config.rigs.filter((r) => r.id !== activeRig.id);
    onUpdateConfig((draft) => ({
      ...draft,
      defaultRigId: draft.defaultRigId === activeRig.id ? remaining[0].id : draft.defaultRigId,
      rigs: remaining,
    }));
    onSelectRig(remaining[0].id);
    if (remaining[0].slots[0]) onSelectSlot(remaining[0].slots[0].id);
  };

  const handleAddSlot = (category: CharLayerCategory = 'accessory') => {
    const meta = CHAR_LAYER_CATEGORY_META[category];
    const slot: CharLayerSlot = {
      id: makeId('slot'),
      label: meta.label,
      category,
      zIndex: (sortedSlots[sortedSlots.length - 1]?.zIndex ?? 10) + 10,
      required: category === 'body',
      visible: true,
      locked: false,
      tintable: category === 'body' || category === 'hair_front' || category === 'hair_back' || category === 'eyes',
      tintMode: 'outline_safe',
      paletteId:
        category === 'body'
          ? 'skin'
          : category === 'hair_front' || category === 'hair_back'
            ? 'hair'
            : category === 'eyes'
              ? 'eyes'
              : 'accent',
      offsetX: 0,
      offsetY: 0,
      randomize: category !== 'hat' && category !== 'glasses' && category !== 'accessory',
      options: [],
    };
    mutateRig((rig) => ({ ...rig, slots: [...rig.slots, slot] }));
    onSelectSlot(slot.id);
  };

  const handleMoveSlot = (slotId: string, dir: -1 | 1) => {
    const idx = sortedSlots.findIndex((s) => s.id === slotId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= sortedSlots.length) return;
    const reordered = [...sortedSlots];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(target, 0, moved);
    mutateRig((rig) => ({
      ...rig,
      slots: reordered.map((s, i) => ({ ...s, zIndex: (i + 1) * 10 })),
    }));
  };

  const handleAddSpriteOption = (spriteKey: string) => {
    if (!activeSlot) return;
    const opt: CharPartOption = {
      id: makeId('part'),
      label: spriteKey.replace(/^char_/, '').replace(/_/g, ' '),
      spriteKey,
    };
    mutateSlot(activeSlot.id, (slot) => ({
      ...slot,
      defaultOptionId: slot.defaultOptionId ?? opt.id,
      options: [...slot.options, opt],
    }));
    onUpdatePreview({
      ...previewAppearance,
      selections: { ...previewAppearance.selections, [activeSlot.id]: opt.id },
    });
  };

  const handleSavePreset = () => {
    if (!activeRig) return;
    const name = newPresetName.trim() || `Preset ${activeRig.presets.length + 1}`;
    const preset = {
      id: makeId('preset'),
      name,
      selections: { ...previewAppearance.selections },
      tints: { ...previewAppearance.tints },
    };
    mutateRig((rig) => ({ ...rig, presets: [...rig.presets, preset] }));
    setNewPresetName('');
  };

  const activePalette = activeSlot?.paletteId
    ? config.palettes.find((p) => p.id === activeSlot.paletteId)
    : undefined;

  return (
    <div className="flex flex-col gap-2.5 text-[11px] text-[#efe2c6]">
      {/* Rig Selector */}
      <section className="rpg-panel p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold tracking-wide text-[#ffe9b3]">Character Rigs</span>
          <span className="text-[10px] text-[#b9a282] tabular-nums">
            {config.rigs.length} rigs · {sortedSlots.length} layers
          </span>
        </div>

        <div className="flex items-center gap-1">
          <select
            aria-label="Active character rig"
            value={activeRig?.id ?? ''}
            onChange={(e) => onSelectRig(e.target.value)}
            className="rpg-well flex-1 min-w-0 px-2 py-1 text-[11px] text-[#f5ebd1]"
          >
            {config.rigs.map((rig) => (
              <option key={rig.id} value={rig.id}>
                {rig.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            title="New rig"
            onClick={handleAddRig}
            className="rpg-btn px-1.5 py-1"
          >
            <Plus size={13} />
          </button>
          <button
            type="button"
            title="Duplicate rig"
            onClick={handleDuplicateRig}
            className="rpg-btn px-1.5 py-1"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            title="Delete rig"
            disabled={config.rigs.length <= 1}
            onClick={handleDeleteRig}
            className="rpg-btn px-1.5 py-1 disabled:opacity-40"
          >
            <Trash2 size={13} />
          </button>
        </div>

        {activeRig && (
          <div className="grid grid-cols-3 gap-1.5">
            <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] col-span-3">
              Rig Name
              <input
                type="text"
                value={activeRig.name}
                onChange={(e) => mutateRig((r) => ({ ...r, name: e.target.value }))}
                className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
              Width
              <input
                type="number"
                min={16}
                max={256}
                value={activeRig.baseWidth}
                onChange={(e) =>
                  mutateRig((r) => ({
                    ...r,
                    baseWidth: Math.max(16, Math.min(256, Number(e.target.value) || 48)),
                  }))
                }
                className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
              Height
              <input
                type="number"
                min={16}
                max={256}
                value={activeRig.baseHeight}
                onChange={(e) =>
                  mutateRig((r) => ({
                    ...r,
                    baseHeight: Math.max(16, Math.min(256, Number(e.target.value) || 64)),
                  }))
                }
                className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
              />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={onRandomizePreview}
                className="rpg-btn w-full px-1.5 py-1 text-[10px] inline-flex items-center justify-center gap-1"
              >
                <Shuffle size={12} />
                <span>Roll</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Sub-navigation Tabs */}
      <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Char mode sections">
        {(
          [
            ['layers', 'Layers'],
            ['parts', 'Parts'],
            ['palettes', 'Colors'],
            ['screen', 'Screen'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`rpg-btn py-1 px-1 text-[10px] whitespace-nowrap ${
              activeTab === id ? 'rpg-btn-active' : ''
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* LAYERS TAB */}
      {activeTab === 'layers' && activeRig && (
        <section className="rpg-panel p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#ffe9b3]">Layer Order</span>
            <button
              type="button"
              onClick={() => handleAddSlot('accessory')}
              className="rpg-btn px-2 py-0.5 text-[10px] inline-flex items-center gap-1"
            >
              <Plus size={12} />
              <span>Add Layer</span>
            </button>
          </div>
          <p className="text-[10px] text-[#b9a282] m-0">
            Top layers draw behind; bottom layers draw in front.
          </p>

          <div className="flex flex-col divide-y divide-[#4d3c2b]/50">
            {sortedSlots.map((slot, idx) => {
              const selected = slot.id === activeSlot?.id;
              return (
                <div
                  key={slot.id}
                  onClick={() => onSelectSlot(slot.id)}
                  className={`flex items-center gap-1 py-1.5 px-1.5 cursor-pointer ${
                    selected ? 'bg-[#d29d3f]/18 text-[#fff6dc]' : 'hover:bg-[#ffffff]/5'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-medium truncate">{slot.label}</div>
                    <div className="text-[9px] text-[#b9a282] tabular-nums">
                      z:{slot.zIndex} · {slot.options.length} parts
                      {slot.tintable ? ' · tint' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    title="Move back"
                    disabled={idx === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveSlot(slot.id, -1);
                    }}
                    className="rpg-btn p-1 disabled:opacity-30"
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    type="button"
                    title="Move front"
                    disabled={idx === sortedSlots.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveSlot(slot.id, 1);
                    }}
                    className="rpg-btn p-1 disabled:opacity-30"
                  >
                    <ArrowDown size={11} />
                  </button>
                  <button
                    type="button"
                    title={slot.visible ? 'Hide layer' : 'Show layer'}
                    onClick={(e) => {
                      e.stopPropagation();
                      mutateSlot(slot.id, (s) => ({ ...s, visible: !s.visible }));
                    }}
                    className="rpg-btn p-1"
                  >
                    {slot.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                  </button>
                  <button
                    type="button"
                    title={slot.locked ? 'Unlock layer' : 'Lock layer'}
                    onClick={(e) => {
                      e.stopPropagation();
                      mutateSlot(slot.id, (s) => ({ ...s, locked: !s.locked }));
                    }}
                    className="rpg-btn p-1"
                  >
                    {slot.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  </button>
                </div>
              );
            })}
          </div>

          {activeSlot && (
            <div className="pt-2 border-t border-[#4d3c2b]/60 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#ffe9b3]">Layer Settings</span>
                <button
                  type="button"
                  onClick={() => {
                    mutateRig((rig) => ({
                      ...rig,
                      slots: rig.slots.filter((s) => s.id !== activeSlot.id),
                    }));
                  }}
                  className="rpg-btn px-1.5 py-0.5 text-[10px] inline-flex items-center gap-1"
                >
                  <Trash2 size={11} />
                  <span>Remove</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                  Label
                  <input
                    type="text"
                    value={activeSlot.label}
                    onChange={(e) =>
                      mutateSlot(activeSlot.id, (s) => ({ ...s, label: e.target.value }))
                    }
                    className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                  Category
                  <select
                    value={activeSlot.category}
                    onChange={(e) =>
                      mutateSlot(activeSlot.id, (s) => ({
                        ...s,
                        category: e.target.value as CharLayerCategory,
                      }))
                    }
                    className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                  >
                    {CHAR_LAYER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CHAR_LAYER_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                  Offset X
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Nudge left"
                      onClick={() =>
                        mutateSlot(activeSlot.id, (s) => ({ ...s, offsetX: Math.max(-64, s.offsetX - 1) }))
                      }
                      className="rpg-btn px-1.5 py-1 text-[10px]"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={-64}
                      max={64}
                      value={activeSlot.offsetX}
                      onChange={(e) =>
                        mutateSlot(activeSlot.id, (s) => ({
                          ...s,
                          offsetX: Number(e.target.value) || 0,
                        }))
                      }
                      className="rpg-well flex-1 min-w-0 px-1 py-1 text-[11px] text-center text-[#f5ebd1]"
                    />
                    <button
                      type="button"
                      title="Nudge right"
                      onClick={() =>
                        mutateSlot(activeSlot.id, (s) => ({ ...s, offsetX: Math.min(64, s.offsetX + 1) }))
                      }
                      className="rpg-btn px-1.5 py-1 text-[10px]"
                    >
                      +
                    </button>
                  </div>
                </label>
                <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                  Offset Y
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Nudge up"
                      onClick={() =>
                        mutateSlot(activeSlot.id, (s) => ({ ...s, offsetY: Math.max(-64, s.offsetY - 1) }))
                      }
                      className="rpg-btn px-1.5 py-1 text-[10px]"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={-64}
                      max={64}
                      value={activeSlot.offsetY}
                      onChange={(e) =>
                        mutateSlot(activeSlot.id, (s) => ({
                          ...s,
                          offsetY: Number(e.target.value) || 0,
                        }))
                      }
                      className="rpg-well flex-1 min-w-0 px-1 py-1 text-[11px] text-center text-[#f5ebd1]"
                    />
                    <button
                      type="button"
                      title="Nudge down"
                      onClick={() =>
                        mutateSlot(activeSlot.id, (s) => ({ ...s, offsetY: Math.min(64, s.offsetY + 1) }))
                      }
                      className="rpg-btn px-1.5 py-1 text-[10px]"
                    >
                      +
                    </button>
                  </div>
                </label>
              </div>
              <div className="flex flex-wrap gap-3 text-[10px]">
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeSlot.required}
                    onChange={(e) =>
                      mutateSlot(activeSlot.id, (s) => ({ ...s, required: e.target.checked }))
                    }
                  />
                  <span>Required</span>
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeSlot.randomize}
                    onChange={(e) =>
                      mutateSlot(activeSlot.id, (s) => ({ ...s, randomize: e.target.checked }))
                    }
                  />
                  <span>Randomize</span>
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeSlot.tintable}
                    onChange={(e) =>
                      mutateSlot(activeSlot.id, (s) => ({ ...s, tintable: e.target.checked }))
                    }
                  />
                  <span>Tintable</span>
                </label>
              </div>
              {activeSlot.tintable && (
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Tint Mode
                    <select
                      value={activeSlot.tintMode}
                      onChange={(e) =>
                        mutateSlot(activeSlot.id, (s) => ({
                          ...s,
                          tintMode: e.target.value as CharTintMode,
                        }))
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    >
                      <option value="outline_safe">Outline Safe</option>
                      <option value="multiply">Multiply</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Palette
                    <select
                      value={activeSlot.paletteId ?? ''}
                      onChange={(e) =>
                        mutateSlot(activeSlot.id, (s) => ({
                          ...s,
                          paletteId: e.target.value || undefined,
                        }))
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    >
                      <option value="">None</option>
                      {config.palettes.map((pal) => (
                        <option key={pal.id} value={pal.id}>
                          {pal.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* PARTS TAB */}
      {activeTab === 'parts' && activeSlot && (
        <section className="rpg-panel p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#ffe9b3] truncate">
              {activeSlot.label} Parts
            </span>
            <span className="text-[10px] text-[#b9a282] tabular-nums">
              {activeSlot.options.length} added
            </span>
          </div>

          <div className="flex flex-col divide-y divide-[#4d3c2b]/50 max-h-48 overflow-y-auto">
            {activeSlot.options.length === 0 && (
              <p className="text-[10px] text-[#b9a282] py-2 m-0">
                Click any sprite below to add it to this layer.
              </p>
            )}
            {activeSlot.options.map((opt) => {
              const spriteUrl = getSpriteDataUrl(opt.spriteKey);
              const isSelected = previewAppearance.selections[activeSlot.id] === opt.id;
              return (
                <div
                  key={opt.id}
                  onClick={() =>
                    onUpdatePreview({
                      ...previewAppearance,
                      selections: { ...previewAppearance.selections, [activeSlot.id]: opt.id },
                    })
                  }
                  className={`flex items-center gap-2 py-1.5 px-1 cursor-pointer ${
                    isSelected ? 'bg-[#d29d3f]/18' : 'hover:bg-white/5'
                  }`}
                >
                  <div className="w-8 h-8 shrink-0 rpg-well flex items-center justify-center overflow-hidden">
                    {spriteUrl && (
                      <img src={spriteUrl} alt={opt.label} className="pixel-img w-7 h-7 object-contain" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={opt.label}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        mutateSlot(activeSlot.id, (s) => ({
                          ...s,
                          options: s.options.map((o) =>
                            o.id === opt.id ? { ...o, label: e.target.value } : o
                          ),
                        }))
                      }
                      className="w-full bg-transparent text-[11px] text-[#f5ebd1] focus:outline-none border-b border-transparent focus:border-[#d29d3f]"
                    />
                    <div className="text-[9px] text-[#b9a282] truncate">
                      {opt.spriteKey}
                      {opt.backSpriteKey ? ` + ${opt.backSpriteKey}` : ''}
                    </div>
                    {isSelected && (
                      <select
                        aria-label="Back layer sprite"
                        value={opt.backSpriteKey ?? ''}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          mutateSlot(activeSlot.id, (s) => ({
                            ...s,
                            options: s.options.map((o) =>
                              o.id === opt.id
                                ? { ...o, backSpriteKey: e.target.value || undefined }
                                : o
                            ),
                          }))
                        }
                        className="mt-1 w-full rpg-well px-1 py-0.5 text-[9px] text-[#f5ebd1]"
                      >
                        <option value="">No back sprite</option>
                        {availableSprites.map((sp) => (
                          <option key={sp.key} value={sp.key}>
                            Back: {sp.key}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <button
                    type="button"
                    title="Remove part"
                    onClick={(e) => {
                      e.stopPropagation();
                      mutateSlot(activeSlot.id, (s) => ({
                        ...s,
                        options: s.options.filter((o) => o.id !== opt.id),
                      }));
                    }}
                    className="rpg-btn p-1"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#4d3c2b]/60 flex flex-col gap-1.5">
            <label className="text-[10px] text-[#b9a282] flex items-center gap-1.5 rpg-well px-2 py-1">
              <Search size={12} />
              <input
                type="text"
                placeholder="Search game sprites..."
                value={spriteSearch}
                onChange={(e) => setSpriteSearch(e.target.value)}
                className="flex-1 min-w-0 bg-transparent text-[11px] text-[#f5ebd1] focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-4 gap-1 max-h-52 overflow-y-auto">
              {filteredSprites.map((sp) => {
                const url = getSpriteDataUrl(sp.key);
                return (
                  <button
                    key={sp.key}
                    type="button"
                    title={`Add ${sp.key}`}
                    onClick={() => handleAddSpriteOption(sp.key)}
                    className="rpg-btn p-1 flex flex-col items-center gap-0.5 min-w-0"
                  >
                    <div className="w-8 h-8 flex items-center justify-center">
                      {url && (
                        <img src={url} alt={sp.key} className="pixel-img w-7 h-7 object-contain" />
                      )}
                    </div>
                    <span className="text-[8px] truncate w-full text-center opacity-85">
                      {sp.key}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* PALETTES & PRESETS TAB */}
      {activeTab === 'palettes' && (
        <div className="flex flex-col gap-2.5">
          <section className="rpg-panel p-2.5 flex flex-col gap-2">
            <span className="font-semibold text-[#ffe9b3]">
              {activeSlot ? `${activeSlot.label} Tint` : 'Tint Swatches'}
            </span>
            {activeSlot && activeSlot.tintable ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {(activePalette?.colors ?? ['#ffd3b0', '#c98247', '#ff8da1', '#4a90d9']).map((hex) => {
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
                        className={`w-7 h-7 border-2 cursor-pointer transition-transform ${
                          selected ? 'border-[#ffd859] scale-110' : 'border-[#3a2832]'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
                {activePalette && (
                  <div className="flex items-center gap-1.5 pt-1 border-t border-[#4d3c2b]/50">
                    <input
                      type="color"
                      aria-label="Custom swatch color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      className="w-7 h-7 p-0 bg-transparent border border-[#4d3c2b] cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateConfig((draft) => ({
                          ...draft,
                          palettes: draft.palettes.map((p) =>
                            p.id === activePalette.id && !p.colors.includes(newColorHex)
                              ? { ...p, colors: [...p.colors, newColorHex] }
                              : p
                          ),
                        }));
                      }}
                      className="rpg-btn px-2 py-1 text-[10px]"
                    >
                      Add Swatch
                    </button>
                    {previewAppearance.tints[activeSlot.id] &&
                      activePalette.colors.length > 1 &&
                      activePalette.colors.some(
                        (c) =>
                          c.toLowerCase() ===
                          (previewAppearance.tints[activeSlot.id] ?? '').toLowerCase()
                      ) && (
                        <button
                          type="button"
                          title="Remove selected swatch"
                          onClick={() => {
                            const target = (previewAppearance.tints[activeSlot.id] ?? '').toLowerCase();
                            onUpdateConfig((draft) => ({
                              ...draft,
                              palettes: draft.palettes.map((p) =>
                                p.id === activePalette.id
                                  ? {
                                      ...p,
                                      colors: p.colors.filter((c) => c.toLowerCase() !== target),
                                    }
                                  : p
                              ),
                            }));
                          }}
                          className="rpg-btn p-1 ml-auto"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-[10px] text-[#b9a282] m-0">
                Enable Tintable on the selected layer to edit swatches.
              </p>
            )}
          </section>

          {activeRig && (
            <section className="rpg-panel p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#ffe9b3]">Presets</span>
                <span className="text-[10px] text-[#b9a282] tabular-nums">
                  {activeRig.presets.length} saved
                </span>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  placeholder="Preset name..."
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  className="rpg-well flex-1 min-w-0 px-2 py-1 text-[11px] text-[#f5ebd1]"
                />
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="rpg-btn px-2 py-1 text-[10px] whitespace-nowrap"
                >
                  Save Look
                </button>
              </div>
              <div className="flex flex-col divide-y divide-[#4d3c2b]/50">
                {activeRig.presets.map((preset) => (
                  <div key={preset.id} className="flex items-center justify-between gap-2 py-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePreview({
                          ...previewAppearance,
                          rigId: activeRig.id,
                          selections: { ...preset.selections },
                          tints: { ...preset.tints },
                        })
                      }
                      className="flex-1 text-left text-[11px] text-[#f5ebd1] hover:text-[#ffd859] truncate"
                    >
                      {preset.name}
                    </button>
                    <button
                      type="button"
                      title="Delete preset"
                      onClick={() =>
                        mutateRig((r) => ({
                          ...r,
                          presets: r.presets.filter((p) => p.id !== preset.id),
                        }))
                      }
                      className="rpg-btn p-1"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* CREATOR SCREEN TAB */}
      {activeTab === 'screen' && (
        <section className="rpg-panel p-2.5 flex flex-col gap-2">
          <span className="font-semibold text-[#ffe9b3]">Player Creator Screen</span>
          <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
            Screen Title
            <input
              type="text"
              value={config.screenTitle}
              onChange={(e) => onUpdateConfig((d) => ({ ...d, screenTitle: e.target.value }))}
              className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
            Subtitle
            <input
              type="text"
              value={config.screenSubtitle ?? ''}
              onChange={(e) => onUpdateConfig((d) => ({ ...d, screenSubtitle: e.target.value }))}
              className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
            />
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
              Confirm Label
              <input
                type="text"
                value={config.confirmLabel}
                onChange={(e) => onUpdateConfig((d) => ({ ...d, confirmLabel: e.target.value }))}
                className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
              Default Name
              <input
                type="text"
                value={config.defaultName}
                onChange={(e) => onUpdateConfig((d) => ({ ...d, defaultName: e.target.value }))}
                className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
              />
            </label>
          </div>
          <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
            Max Name Length
            <input
              type="number"
              min={4}
              max={28}
              value={config.maxNameLength}
              onChange={(e) =>
                onUpdateConfig((d) => ({
                  ...d,
                  maxNameLength: Math.max(4, Math.min(28, Number(e.target.value) || 14)),
                }))
              }
              className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
            />
          </label>
          <div className="flex flex-wrap gap-3 text-[10px]">
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => onUpdateConfig((d) => ({ ...d, enabled: e.target.checked }))}
              />
              <span>Enabled</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={config.allowNameInput}
                onChange={(e) =>
                  onUpdateConfig((d) => ({ ...d, allowNameInput: e.target.checked }))
                }
              />
              <span>Name Input</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showRandomize}
                onChange={(e) =>
                  onUpdateConfig((d) => ({ ...d, showRandomize: e.target.checked }))
                }
              />
              <span>Randomize Button</span>
            </label>
          </div>
        </section>
      )}
    </div>
  );
};
