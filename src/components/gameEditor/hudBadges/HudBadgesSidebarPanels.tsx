import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Plus,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { SpriteSheetEntry } from '../../../app/atlas';
import {
  HUD_BADGE_CONDITIONS,
  HUD_BADGE_SOURCE_FIELDS,
  HUD_BADGE_TEMPLATE_TOKENS,
  HUD_PASSIVE_TEMPLATE_TOKENS,
} from '../../../app/hudBadges';
import { getSpriteDataUrl } from '../../../app/sprites';
import type {
  GameHudBadgesConfig,
  HudBadgeCondition,
  HudBadgeRule,
  HudBadgeSourceField,
  HudPassiveRule,
} from '../../../app/types';
import { SpritePickerControl } from '../shared/SpritePickerControl';

export type HudBadgeSelection =
  | { kind: 'status'; id: string }
  | { kind: 'passive'; id: string }
  | null;

export interface HeroFilterOption {
  value: string;
  label: string;
}

export interface HudBadgesListPanelProps {
  config: GameHudBadgesConfig;
  selection: HudBadgeSelection;
  customSprites: Record<string, string>;
  onSelect: (sel: HudBadgeSelection) => void;
  onAddStatus: () => void;
  onAddPassive: () => void;
  onDuplicateStatus: (id: string) => void;
  onDeleteStatus: (id: string) => void;
  onMoveStatus: (id: string, dir: -1 | 1) => void;
  onDuplicatePassive: (id: string) => void;
  onDeletePassive: (id: string) => void;
}

export const HudBadgesListPanel: React.FC<HudBadgesListPanelProps> = ({
  config,
  selection,
  customSprites,
  onSelect,
  onAddStatus,
  onAddPassive,
  onDuplicateStatus,
  onDeleteStatus,
  onMoveStatus,
  onDuplicatePassive,
  onDeletePassive,
}) => {
  const [activeTab, setActiveTab] = useState<'statuses' | 'passives'>('statuses');

  const showTab = (tab: 'statuses' | 'passives') => {
    setActiveTab(tab);
    if (tab === 'statuses' && config.statuses.length > 0) {
      onSelect({ kind: 'status', id: config.statuses[0].id });
    } else if (tab === 'passives' && config.passives.length > 0) {
      onSelect({ kind: 'passive', id: config.passives[0].id });
    }
  };

  const effectiveTab =
    selection?.kind === 'passive'
      ? 'passives'
      : selection?.kind === 'status'
        ? 'statuses'
        : activeTab;

  return (
    <div className="space-y-1.5" data-gamepad-scope="hud-badges-list">
      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          data-gamepad-focusable="true"
          onClick={() => showTab('statuses')}
          className={`rpg-btn px-1.5 py-1 text-[9px] flex items-center justify-center gap-1 ${
            effectiveTab === 'statuses' ? 'rpg-btn-active' : ''
          }`}
        >
          <Shield size={11} />
          <span>Statuses ({config.statuses.length})</span>
        </button>
        <button
          type="button"
          data-gamepad-focusable="true"
          onClick={() => showTab('passives')}
          className={`rpg-btn px-1.5 py-1 text-[9px] flex items-center justify-center gap-1 ${
            effectiveTab === 'passives' ? 'rpg-btn-active' : ''
          }`}
        >
          <Sparkles size={11} />
          <span>Passives ({config.passives.length})</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {effectiveTab === 'statuses' ? (
          <button
            type="button"
            data-gamepad-focusable="true"
            onClick={() => {
              setActiveTab('statuses');
              onAddStatus();
            }}
            className="rpg-btn rpg-btn-gold flex items-center gap-1 px-2 py-1 text-[9px]"
          >
            <Plus size={11} />
            <span>Add Badge</span>
          </button>
        ) : (
          <button
            type="button"
            data-gamepad-focusable="true"
            onClick={() => {
              setActiveTab('passives');
              onAddPassive();
            }}
            className="rpg-btn rpg-btn-gold flex items-center gap-1 px-2 py-1 text-[9px]"
          >
            <Plus size={11} />
            <span>Add Passive</span>
          </button>
        )}
      </div>

      {effectiveTab === 'statuses' ? (
        <div className="max-h-[210px] space-y-1 overflow-y-auto pr-0.5">
          {config.statuses.length === 0 ? (
            <div className="rpg-well px-2 py-2 text-[9px] text-[#c5b593]">
              No status badges configured yet. Add one to show buffs or debuffs on the HUD.
            </div>
          ) : (
            config.statuses.map((st, idx) => {
              const selected = selection?.kind === 'status' && selection.id === st.id;
              const iconUrl = st.icon ? customSprites[st.icon] || getSpriteDataUrl(st.icon) : '';
              return (
                <div
                  key={st.id}
                  className={`flex items-center gap-1 rounded border px-1.5 py-1 transition-colors ${
                    selected
                      ? 'border-[#e4ba67] bg-[#34263a]'
                      : 'border-[#1a1218] bg-[#18111d] hover:bg-[#2b1f2e]'
                  }`}
                >
                  <button
                    type="button"
                    data-gamepad-focusable="true"
                    onClick={() => onSelect({ kind: 'status', id: st.id })}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    <div
                      className={`w-6 h-6 shrink-0 rounded border flex items-center justify-center bg-[#120f1a] ${
                        st.kind === 'debuff' ? 'border-[#ef4444]' : 'border-[#fbbf24]'
                      }`}
                    >
                      {iconUrl ? (
                        <img src={iconUrl} alt={st.label} className="pixel-img w-4 h-4 object-contain" />
                      ) : (
                        <Shield size={11} className="text-[#c5b593]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10px] font-bold text-[#f5ebd1]">{st.label}</div>
                      <div className="truncate text-[8px] text-[#c5b593]">
                        {st.kind === 'debuff' ? 'Debuff' : 'Buff'} · {st.sourceField}
                        {st.heroId ? ` · ${st.heroId}` : ''}
                      </div>
                    </div>
                  </button>
                  <div className="flex flex-col shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveStatus(st.id, -1)}
                      className="p-0.5 text-[#c5b593] hover:text-[#fae39c] disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp size={9} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === config.statuses.length - 1}
                      onClick={() => onMoveStatus(st.id, 1)}
                      className="p-0.5 text-[#c5b593] hover:text-[#fae39c] disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown size={9} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDuplicateStatus(st.id)}
                    className="rounded p-0.5 text-[#c5b593] hover:text-[#fae39c]"
                    title="Duplicate badge"
                  >
                    <Copy size={10} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteStatus(st.id)}
                    className="rounded p-0.5 text-[#c5b593] hover:text-red-400"
                    title="Delete badge"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="max-h-[210px] space-y-1 overflow-y-auto pr-0.5">
          {config.passives.length === 0 ? (
            <div className="rpg-well px-2 py-2 text-[9px] text-[#c5b593]">
              No passive counters configured yet. Add one to format unit counters on the HUD.
            </div>
          ) : (
            config.passives.map((ps) => {
              const selected = selection?.kind === 'passive' && selection.id === ps.id;
              return (
                <div
                  key={ps.id}
                  className={`flex items-center gap-1.5 rounded border px-1.5 py-1 transition-colors ${
                    selected
                      ? 'border-[#e4ba67] bg-[#34263a]'
                      : 'border-[#1a1218] bg-[#18111d] hover:bg-[#2b1f2e]'
                  }`}
                >
                  <button
                    type="button"
                    data-gamepad-focusable="true"
                    onClick={() => onSelect({ kind: 'passive', id: ps.id })}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    <Sparkles size={13} className="shrink-0 text-[#fae39c]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10px] font-bold text-[#f5ebd1]">
                        {ps.heroId ? ps.heroId : 'Default (All Units)'}
                      </div>
                      <div className="truncate text-[8px] text-[#c5b593]">
                        {ps.sourceField} → {ps.formatTemplate}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicatePassive(ps.id)}
                    className="rounded p-0.5 text-[#c5b593] hover:text-[#fae39c]"
                    title="Duplicate passive"
                  >
                    <Copy size={10} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePassive(ps.id)}
                    className="rounded p-0.5 text-[#c5b593] hover:text-red-400"
                    title="Delete passive"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export interface HudBadgesPropertiesSectionProps {
  config: GameHudBadgesConfig;
  selection: HudBadgeSelection;
  heroOptions: HeroFilterOption[];
  sprites: SpriteSheetEntry[];
  customSprites: Record<string, string>;
  editGame?: boolean;
  onUpdateStatus: (id: string, patch: Partial<HudBadgeRule>) => void;
  onUpdatePassive: (id: string, patch: Partial<HudPassiveRule>) => void;
}

export const HudBadgesPropertiesSection: React.FC<HudBadgesPropertiesSectionProps> = ({
  config,
  selection,
  heroOptions,
  sprites,
  customSprites,
  editGame,
  onUpdateStatus,
  onUpdatePassive,
}) => {
  const [showIconPicker, setShowIconPicker] = useState(false);

  const filterChoices = useMemo<HeroFilterOption[]>(() => {
    const seen = new Set<string>(['']);
    const list: HeroFilterOption[] = [{ value: '', label: 'All Units (Default)' }];
    for (const opt of heroOptions) {
      if (!opt.value || seen.has(opt.value)) continue;
      seen.add(opt.value);
      list.push(opt);
    }
    const currentHero =
      selection?.kind === 'status'
        ? config.statuses.find((s) => s.id === selection.id)?.heroId
        : selection?.kind === 'passive'
          ? config.passives.find((p) => p.id === selection.id)?.heroId
          : undefined;
    if (currentHero && !seen.has(currentHero)) {
      list.push({ value: currentHero, label: currentHero });
    }
    return list;
  }, [heroOptions, selection, config]);

  if (!selection) {
    return (
      <div className="text-[10px] text-[#c5b593]">
        Select a status badge or passive counter to edit its properties.
      </div>
    );
  }

  if (selection.kind === 'status') {
    const rule = config.statuses.find((s) => s.id === selection.id);
    if (!rule) {
      return <div className="text-[10px] text-[#c5b593]">Status badge not found.</div>;
    }
    const iconUrl = rule.icon ? customSprites[rule.icon] || getSpriteDataUrl(rule.icon) : '';
    return (
      <div className="space-y-1.5 text-[10px]" data-gamepad-scope="hud-badges-properties">
        <div>
          <label className="mb-0.5 block text-[9px] text-[#c5b593]">Badge Label</label>
          <input
            type="text"
            value={rule.label}
            onChange={(e) => onUpdateStatus(rule.id, { label: e.target.value })}
            className="w-full rounded border border-[#1a1218] bg-[#18111d] px-2 py-1 text-[10px] text-[#f5ebd1]"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="mb-0.5 block text-[9px] text-[#c5b593]">Kind</label>
            <select
              value={rule.kind}
              onChange={(e) =>
                onUpdateStatus(rule.id, { kind: e.target.value as 'buff' | 'debuff' })
              }
              className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
            >
              <option value="buff">Buff (Gold)</option>
              <option value="debuff">Debuff (Red)</option>
            </select>
          </div>
          <div>
            <label className="mb-0.5 block text-[9px] text-[#c5b593]">Hero Filter</label>
            <select
              value={rule.heroId ?? ''}
              onChange={(e) =>
                onUpdateStatus(rule.id, { heroId: e.target.value || undefined })
              }
              className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
            >
              {filterChoices.map((opt) => (
                <option key={opt.value || '__all__'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="mb-0.5 block text-[9px] text-[#c5b593]">Source Field</label>
            <select
              value={rule.sourceField}
              onChange={(e) =>
                onUpdateStatus(rule.id, {
                  sourceField: e.target.value as HudBadgeSourceField,
                })
              }
              className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
            >
              {HUD_BADGE_SOURCE_FIELDS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-0.5 block text-[9px] text-[#c5b593]">Condition</label>
            <select
              value={rule.condition}
              onChange={(e) =>
                onUpdateStatus(rule.id, {
                  condition: e.target.value as HudBadgeCondition,
                })
              }
              className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
            >
              {HUD_BADGE_CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {rule.condition === 'mod_eq' && (
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label className="mb-0.5 block text-[9px] text-[#c5b593]">Modulo</label>
              <input
                type="number"
                min={1}
                step={1}
                value={rule.conditionMod ?? 3}
                onChange={(e) =>
                  onUpdateStatus(rule.id, {
                    conditionMod: Math.max(1, Math.round(Number(e.target.value) || 1)),
                  })
                }
                className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[9px] text-[#c5b593]">Equals</label>
              <input
                type="number"
                step={1}
                value={rule.conditionValue ?? 0}
                onChange={(e) =>
                  onUpdateStatus(rule.id, {
                    conditionValue: Math.round(Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-0.5 block text-[9px] text-[#c5b593]">Icon Sprite</label>
          <div className="flex items-center gap-1.5">
            <div className="w-7 h-7 shrink-0 rounded border border-[#1a1218] bg-[#120f1a] flex items-center justify-center">
              {iconUrl ? (
                <img src={iconUrl} alt={rule.icon} className="pixel-img w-5 h-5 object-contain" />
              ) : (
                <Shield size={12} className="text-[#c5b593]" />
              )}
            </div>
            <input
              type="text"
              value={rule.icon}
              onChange={(e) => onUpdateStatus(rule.id, { icon: e.target.value })}
              className="min-w-0 flex-1 rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[9px] text-[#f5ebd1]"
            />
            <button
              type="button"
              onClick={() => setShowIconPicker((v) => !v)}
              className={`rpg-btn px-1.5 py-1 text-[9px] ${showIconPicker ? 'rpg-btn-active' : ''}`}
            >
              Pick
            </button>
          </div>
          {showIconPicker && (
            <div className="mt-1.5 rpg-well p-1.5">
              <SpritePickerControl
                sprites={sprites}
                customSprites={customSprites}
                selectedKey={rule.icon}
                onSelectSingle={(key) => {
                  onUpdateStatus(rule.id, { icon: key });
                  setShowIconPicker(false);
                }}
                columns={5}
                maxHeightClass="max-h-[140px]"
                compact
                editGame={editGame}
              />
            </div>
          )}
        </div>

        <div>
          <label className="mb-0.5 block text-[9px] text-[#c5b593]">Badge Text Template</label>
          <input
            type="text"
            value={rule.badgeTextTemplate ?? ''}
            placeholder="{timer}s"
            onChange={(e) => onUpdateStatus(rule.id, { badgeTextTemplate: e.target.value })}
            className="w-full rounded border border-[#1a1218] bg-[#18111d] px-2 py-1 text-[10px] text-[#f5ebd1]"
          />
          <div className="mt-1 flex flex-wrap gap-1">
            {['{timer}s', '{timer1}s', 'x{stacks}', 'x{charges}'].map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() => onUpdateStatus(rule.id, { badgeTextTemplate: tok })}
                className="rounded border border-[#4d3c2b] bg-[#1d1522] px-1 py-0.5 text-[8px] text-[#fae39c] hover:bg-[#34263a]"
              >
                {tok}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-0.5 block text-[9px] text-[#c5b593]">Tooltip Detail Template</label>
          <textarea
            rows={2}
            value={rule.detailTemplate}
            onChange={(e) => onUpdateStatus(rule.id, { detailTemplate: e.target.value })}
            className="w-full rounded border border-[#1a1218] bg-[#18111d] px-2 py-1 text-[10px] text-[#f5ebd1]"
          />
          <div className="mt-1 flex flex-wrap gap-1">
            {HUD_BADGE_TEMPLATE_TOKENS.map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() =>
                  onUpdateStatus(rule.id, {
                    detailTemplate: `${rule.detailTemplate}${tok}`,
                  })
                }
                className="rounded border border-[#4d3c2b] bg-[#1d1522] px-1 py-0.5 text-[8px] text-[#c5b593] hover:text-[#fae39c]"
              >
                {tok}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const passive = config.passives.find((p) => p.id === selection.id);
  if (!passive) {
    return <div className="text-[10px] text-[#c5b593]">Passive counter not found.</div>;
  }

  return (
    <div className="space-y-1.5 text-[10px]" data-gamepad-scope="hud-badges-properties">
      <div>
        <label className="mb-0.5 block text-[9px] text-[#c5b593]">Hero / Player</label>
        <select
          value={passive.heroId ?? ''}
          onChange={(e) =>
            onUpdatePassive(passive.id, { heroId: e.target.value || undefined })
          }
          className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
        >
          {filterChoices.map((opt) => (
            <option key={opt.value || '__all__'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-0.5 block text-[9px] text-[#c5b593]">Source Counter Field</label>
        <select
          value={passive.sourceField}
          onChange={(e) =>
            onUpdatePassive(passive.id, {
              sourceField: e.target.value as HudBadgeSourceField,
            })
          }
          className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
        >
          {HUD_BADGE_SOURCE_FIELDS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <div>
          <label className="mb-0.5 block text-[9px] text-[#c5b593]">Modulo (opt.)</label>
          <input
            type="number"
            min={0}
            step={1}
            value={passive.modulo ?? ''}
            placeholder="None"
            onChange={(e) => {
              const raw = e.target.value.trim();
              onUpdatePassive(passive.id, {
                modulo: raw ? Math.max(1, Math.round(Number(raw) || 1)) : undefined,
              });
            }}
            className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[9px] text-[#c5b593]">Max (opt.)</label>
          <input
            type="number"
            min={0}
            step={1}
            value={passive.max ?? ''}
            placeholder="None"
            onChange={(e) => {
              const raw = e.target.value.trim();
              onUpdatePassive(passive.id, {
                max: raw ? Math.max(1, Math.round(Number(raw) || 1)) : undefined,
              });
            }}
            className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
          />
        </div>
      </div>

      <div>
        <label className="mb-0.5 block text-[9px] text-[#c5b593]">Display Format</label>
        <input
          type="text"
          value={passive.formatTemplate}
          onChange={(e) => onUpdatePassive(passive.id, { formatTemplate: e.target.value })}
          className="w-full rounded border border-[#1a1218] bg-[#18111d] px-2 py-1 text-[10px] text-[#f5ebd1]"
        />
        <div className="mt-1 flex flex-wrap gap-1">
          {['{value}', '{value}/{max}', ...HUD_PASSIVE_TEMPLATE_TOKENS].map((tok, i) => (
            <button
              key={`${tok}_${i}`}
              type="button"
              onClick={() => onUpdatePassive(passive.id, { formatTemplate: tok })}
              className="rounded border border-[#4d3c2b] bg-[#1d1522] px-1 py-0.5 text-[8px] text-[#fae39c] hover:bg-[#34263a]"
            >
              {tok}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export interface HudBadgesLayerOptionsProps {
  previewActive: boolean;
  previewHeroId: string;
  heroOptions: HeroFilterOption[];
  onTogglePreviewActive: () => void;
  onChangePreviewHeroId: (heroId: string) => void;
  onRequestClearAll: () => void;
  hasAnyRules: boolean;
}

export const HudBadgesLayerOptions: React.FC<HudBadgesLayerOptionsProps> = ({
  previewActive,
  previewHeroId,
  heroOptions,
  onTogglePreviewActive,
  onChangePreviewHeroId,
  onRequestClearAll,
  hasAnyRules,
}) => {
  return (
    <div className="space-y-1.5 text-[10px]" data-gamepad-scope="hud-badges-options">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] text-[#c5b593]">Mock State</span>
        <button
          type="button"
          onClick={onTogglePreviewActive}
          className={`rpg-btn px-2 py-0.5 text-[9px] ${previewActive ? 'rpg-btn-active' : ''}`}
        >
          {previewActive ? 'Active' : 'Empty'}
        </button>
      </div>
      <div>
        <label className="mb-0.5 block text-[9px] text-[#c5b593]">Preview Hero / Unit</label>
        <select
          value={previewHeroId}
          onChange={(e) => onChangePreviewHeroId(e.target.value)}
          className="w-full rounded border border-[#1a1218] bg-[#18111d] px-1.5 py-1 text-[10px] text-[#f5ebd1]"
        >
          <option value="">Any / Default</option>
          {heroOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <div className="pt-1 border-t border-[#4d3c2b]/60">
        <button
          type="button"
          disabled={!hasAnyRules}
          onClick={onRequestClearAll}
          className="rpg-btn w-full py-1 text-[9px] text-red-300 disabled:opacity-35"
        >
          Clear All Icons &amp; Passives
        </button>
      </div>
    </div>
  );
};
