import React, { useMemo } from 'react';
import { Eye, Plus, Shield, Sparkles } from 'lucide-react';
import {
  buildMockHudBadgeEntity,
  evaluateHudPassiveDisplay,
  evaluateHudStatusBadges,
} from '../../../app/hudBadges';
import { getSpriteDataUrl } from '../../../app/sprites';
import type { GameHudBadgesConfig, HudBadgeSourceField } from '../../../app/types';
import type { HeroFilterOption, HudBadgeSelection } from './HudBadgesSidebarPanels';
import { usePersistedScroll } from '../shared/usePersistedScroll';

export interface HudBadgesViewportProps {
  config: GameHudBadgesConfig;
  selection: HudBadgeSelection;
  previewActive: boolean;
  previewHeroId: string;
  mockOverrides: Partial<Record<HudBadgeSourceField, number>>;
  heroOptions: HeroFilterOption[];
  customSprites: Record<string, string>;
  onSelect: (sel: HudBadgeSelection) => void;
  onChangePreviewHeroId: (heroId: string) => void;
  onTogglePreviewActive: () => void;
  onChangeMockOverride: (field: HudBadgeSourceField, value: number) => void;
  onAddStatus: () => void;
  onAddPassive: () => void;
}

export const HudBadgesViewport: React.FC<HudBadgesViewportProps> = ({
  config,
  selection,
  previewActive,
  previewHeroId,
  mockOverrides,
  heroOptions,
  customSprites,
  onSelect,
  onChangePreviewHeroId,
  onTogglePreviewActive,
  onChangeMockOverride,
  onAddStatus,
  onAddPassive,
}) => {
  const mockEntity = useMemo(
    () => buildMockHudBadgeEntity(previewHeroId, previewActive, mockOverrides),
    [previewHeroId, previewActive, mockOverrides]
  );

  const evaluatedPassive = useMemo(
    () => evaluateHudPassiveDisplay(config, mockEntity),
    [config, mockEntity]
  );

  const evaluatedStatuses = useMemo(
    () => evaluateHudStatusBadges(config, mockEntity),
    [config, mockEntity]
  );

  const activeIds = useMemo(
    () => new Set(evaluatedStatuses.map((s) => s.id)),
    [evaluatedStatuses]
  );

  const resolveIcon = (key: string) =>
    key ? customSprites[key] || getSpriteDataUrl(key) : '';

  const viewportScrollRef = usePersistedScroll<HTMLDivElement>('hud-badges::viewport');

  return (
    <div
      ref={viewportScrollRef}
      className="h-full w-full overflow-y-auto bg-[#140e1a] p-4 text-[#f5ebd1]"
      data-gamepad-scope="hud-badges-viewport"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        {/* Live HUD Strip Preview */}
        <section className="rpg-window p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#4d3c2b] pb-2">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#ffe9b3]">
              <Eye size={14} />
              <span>LIVE HUD ICONS PREVIEW</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={previewHeroId}
                onChange={(e) => onChangePreviewHeroId(e.target.value)}
                className="rounded border border-[#1a1218] bg-[#18111d] px-2 py-1 text-[10px] text-[#f5ebd1]"
              >
                <option value="">Any / Default Unit</option>
                {heroOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-gamepad-focusable="true"
                onClick={onTogglePreviewActive}
                className={`rpg-btn px-2.5 py-1 text-[10px] ${previewActive ? 'rpg-btn-active' : ''}`}
              >
                {previewActive ? 'State: Active' : 'State: Empty'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Passive Readout */}
            <div className="rpg-well flex flex-col items-center justify-center gap-1 p-3">
              <span className="text-[9px] uppercase tracking-wider text-[#c5b593]">
                Passive Counter
              </span>
              <div className="font-rpg-num text-[24px] font-bold text-[#fae39c]">
                {evaluatedPassive}
              </div>
              <span className="text-[9px] text-[#8d7d6a]">
                {previewHeroId || 'Default unit'}
              </span>
            </div>

            {/* Authentic GameHud Status Strip */}
            <div className="rpg-well flex flex-col justify-between gap-2 p-3 md:col-span-2">
              <span className="text-[9px] uppercase tracking-wider text-[#c5b593]">
                In-Game Status Strip ({evaluatedStatuses.length} active)
              </span>
              <div className="flex min-h-[34px] flex-wrap items-center gap-2">
                {evaluatedStatuses.length > 0 ? (
                  evaluatedStatuses.map((st) => {
                    const iconSrc = resolveIcon(st.icon);
                    const selected = selection?.kind === 'status' && selection.id === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSelect({ kind: 'status', id: st.id })}
                        title={`${st.label} · ${st.detail}`}
                        className={`rpg-well relative flex h-[30px] w-[30px] shrink-0 items-center justify-center p-[2px] ${
                          st.kind === 'debuff'
                            ? 'ring-2 ring-[#ef4444]'
                            : 'ring-2 ring-[#fbbf24]'
                        } ${selected ? 'scale-110' : ''}`}
                      >
                        {iconSrc ? (
                          <img src={iconSrc} alt={st.label} className="pixel-img h-5 w-5 object-contain" />
                        ) : (
                          <Shield size={14} className="text-[#c5b593]" />
                        )}
                        {st.badgeText && (
                          <span className="font-rpg-num absolute -bottom-1 -right-1 bg-[#120c16]/95 px-0.5 text-[8px] leading-none text-[#fff6dc]">
                            {st.badgeText}
                          </span>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <span className="text-[10px] text-[#8d7d6a]">No Buffs</span>
                )}
              </div>
              <div className="text-[9px] text-[#c5b593]">
                Click any badge icon to edit its rule. Gold = buff, Red = debuff.
              </div>
            </div>
          </div>

          {/* Interactive Mock Values */}
          {previewActive && (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#4d3c2b]/60 pt-3 sm:grid-cols-4">
              {(
                [
                  ['jungleBuffTimer', 'Buff Timer', 18, 60],
                  ['passiveStacks', 'Stacks', 3, 10],
                  ['autoCounter', 'Auto Count', 2, 12],
                  ['wineCharges', 'Charges', 3, 10],
                ] as const
              ).map(([field, label, fallback, max]) => (
                <label key={field} className="flex flex-col gap-0.5 text-[9px] text-[#c5b593]">
                  <span className="flex justify-between">
                    <span>{label}</span>
                    <span className="font-rpg-num text-[#fae39c]">
                      {mockOverrides[field] ?? fallback}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={max}
                    step={1}
                    value={mockOverrides[field] ?? fallback}
                    onChange={(e) => onChangeMockOverride(field, Number(e.target.value))}
                    className="accent-[#e4ba67]"
                  />
                </label>
              ))}
            </div>
          )}
        </section>

        {/* All Configured Rules Overview */}
        <section className="rpg-window p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#4d3c2b] pb-2">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#ffe9b3]">
              <Shield size={14} />
              <span>STATUS BADGE RULES ({config.statuses.length})</span>
            </div>
            <button
              type="button"
              onClick={onAddStatus}
              className="rpg-btn rpg-btn-gold inline-flex items-center gap-1 px-2.5 py-1 text-[10px]"
            >
              <Plus size={12} />
              <span>Add Badge</span>
            </button>
          </div>

          {config.statuses.length === 0 ? (
            <div className="rpg-well flex flex-col items-center gap-2 p-6 text-center text-[10px] text-[#c5b593]">
              <Shield size={24} className="opacity-50" />
              <p>This game has no declarative status badges yet.</p>
              <p className="text-[9px] text-[#8d7d6a]">
                Add rules here or emit runtime badges via scriptHud.statuses.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {config.statuses.map((rule) => {
                const isActive = activeIds.has(rule.id);
                const selected = selection?.kind === 'status' && selection.id === rule.id;
                const evaluated = evaluatedStatuses.find((s) => s.id === rule.id);
                const iconUrl = resolveIcon(rule.icon);
                return (
                  <button
                    key={rule.id}
                    type="button"
                    data-gamepad-focusable="true"
                    onClick={() => onSelect({ kind: 'status', id: rule.id })}
                    className={`flex items-start gap-2.5 rounded border p-2.5 text-left transition-colors ${
                      selected
                        ? 'border-[#e4ba67] bg-[#34263a]'
                        : 'border-[#1a1218] bg-[#18111d] hover:bg-[#2b1f2e]'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded border bg-[#120f1a] ${
                        rule.kind === 'debuff' ? 'border-[#ef4444]' : 'border-[#fbbf24]'
                      } ${isActive ? '' : 'opacity-45'}`}
                    >
                      {iconUrl ? (
                        <img src={iconUrl} alt={rule.label} className="pixel-img h-6 w-6 object-contain" />
                      ) : (
                        <Shield size={16} className="text-[#c5b593]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] font-bold text-[#fff4d4]">
                          {rule.label}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[8px] uppercase ${
                            isActive
                              ? 'bg-[#2e4b2b] text-[#bef264]'
                              : 'bg-[#2b2230] text-[#9b8d7e]'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[9px] text-[#e4ba67]">
                        {evaluated?.detail || rule.detailTemplate || '(no detail)'}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[8px] text-[#9b8d7e]">
                        <span>{rule.sourceField}</span>
                        <span>· {rule.condition}</span>
                        {rule.heroId && <span>· Hero: {rule.heroId}</span>}
                        {evaluated?.badgeText && (
                          <span className="text-[#fae39c]">· {evaluated.badgeText}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Passive Counter Rules */}
        <section className="rpg-window p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#4d3c2b] pb-2">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#ffe9b3]">
              <Sparkles size={14} />
              <span>PASSIVE COUNTERS ({config.passives.length})</span>
            </div>
            <button
              type="button"
              onClick={onAddPassive}
              className="rpg-btn rpg-btn-gold inline-flex items-center gap-1 px-2.5 py-1 text-[10px]"
            >
              <Plus size={12} />
              <span>Add Passive</span>
            </button>
          </div>

          {config.passives.length === 0 ? (
            <div className="rpg-well p-4 text-center text-[10px] text-[#c5b593]">
              No passive counters configured. Defaults to &quot;0&quot; unless overridden by scriptHud.passiveDisplay.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {config.passives.map((ps) => {
                const selected = selection?.kind === 'passive' && selection.id === ps.id;
                return (
                  <button
                    key={ps.id}
                    type="button"
                    data-gamepad-focusable="true"
                    onClick={() => onSelect({ kind: 'passive', id: ps.id })}
                    className={`flex items-center justify-between gap-2 rounded border p-2.5 text-left transition-colors ${
                      selected
                        ? 'border-[#e4ba67] bg-[#34263a]'
                        : 'border-[#1a1218] bg-[#18111d] hover:bg-[#2b1f2e]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-bold text-[#fff4d4]">
                        {ps.heroId || 'Default (All Units)'}
                      </div>
                      <div className="truncate text-[9px] text-[#c5b593]">
                        {ps.sourceField}
                        {ps.modulo ? ` % ${ps.modulo}` : ''}
                        {ps.max ? ` / ${ps.max}` : ''}
                      </div>
                    </div>
                    <span className="font-rpg-num shrink-0 rounded border border-[#4d3c2b] bg-[#120f1a] px-2 py-1 text-[11px] text-[#fae39c]">
                      {ps.formatTemplate}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
