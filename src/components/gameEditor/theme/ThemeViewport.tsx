import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  Heart,
  Menu,
  MousePointerClick,
  RotateCcw,
  Shield,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  compileScopedThemeCss,
  countThemeOverrides,
  exportThemeCssString,
  THEME_ELEMENT_BY_ID,
  THEME_PRESET_LIST,
  type GameThemeConfig,
  type ThemePresetId,
} from '../../../app/gameTheme';
import { getSpriteDataUrl } from '../../../app/sprites';
import { usePersistedScroll } from '../shared/usePersistedScroll';

export interface ThemeViewportProps {
  config: GameThemeConfig;
  selectedElementId: string;
  inspectActive: boolean;
  onSelectElement: (elementId: string) => void;
  onToggleInspect: () => void;
  onChangePreset: (preset: ThemePresetId) => void;
  onRequestReset: () => void;
}

export const ThemeViewport: React.FC<ThemeViewportProps> = ({
  config,
  selectedElementId,
  inspectActive,
  onSelectElement,
  onToggleInspect,
  onChangePreset,
  onRequestReset,
}) => {
  const [hoveredElId, setHoveredElId] = useState<string | null>(null);
  const [copiedCss, setCopiedCss] = useState(false);
  const [sampleTab, setSampleTab] = useState<'overview' | 'controls' | 'audio'>('overview');
  const [sampleChecked, setSampleChecked] = useState(true);
  const [sampleSlider, setSampleSlider] = useState(72);
  const [sampleInput, setSampleInput] = useState('Player One');
  const previewScrollRef = usePersistedScroll<HTMLDivElement>('theme::viewport');

  const compiledCss = useMemo(
    () => compileScopedThemeCss(config, 'data-theme-preview-scope'),
    [config]
  );

  const overrideCount = useMemo(() => countThemeOverrides(config), [config]);
  const badgeHpSrc = getSpriteDataUrl('ui_badge_hp');
  const badgeMpSrc = getSpriteDataUrl('ui_badge_mp');
  const badgeXpSrc = getSpriteDataUrl('ui_badge_tower_blue');

  const handleCopyCss = () => {
    const css = exportThemeCssString(config);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(css).then(
        () => {
          setCopiedCss(true);
          window.setTimeout(() => setCopiedCss(false), 1600);
        },
        () => {
          setCopiedCss(false);
        }
      );
    }
  };

  const inspectAttrs = (elId: string, fallbackOnClick?: () => void) => ({
    'data-theme-el': elId,
    onMouseOver: inspectActive
      ? (e: React.MouseEvent) => {
          e.stopPropagation();
          setHoveredElId(elId);
        }
      : undefined,
    onMouseOut: inspectActive
      ? (e: React.MouseEvent) => {
          e.stopPropagation();
          setHoveredElId((prev) => (prev === elId ? null : prev));
        }
      : undefined,
    onClick: inspectActive
      ? (e: React.MouseEvent) => {
          e.preventDefault();
          e.stopPropagation();
          onSelectElement(elId);
        }
      : fallbackOnClick,
  });

  const activeHighlight = (elId: string) => {
    if (inspectActive && hoveredElId === elId) {
      return 'outline-2 outline-dashed outline-[#38bdf8] outline-offset-1 cursor-crosshair';
    }
    if (selectedElementId === elId) {
      return 'outline-1 outline-solid outline-[#fbbf24]/80 outline-offset-1';
    }
    return '';
  };

  const inspectedLabel = THEME_ELEMENT_BY_ID[hoveredElId ?? selectedElementId];

  const backdropStyle: React.CSSProperties =
    config.preset === 'light'
      ? {
          background:
            'linear-gradient(180deg, #77c7ff 0%, #b8e7ff 46%, #8ed18d 46%, #5da863 100%)',
        }
      : config.preset === 'wood'
        ? {
            background:
              'radial-gradient(circle at 50% 25%, #3d281a 0%, #1a0f09 85%)',
          }
        : {
            background:
              'radial-gradient(circle at 50% 20%, #24192a 0%, #100b14 90%)',
          };

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden bg-[#140e1a] text-[#f5ebd1]"
      data-gamepad-scope="theme-viewport"
    >
      {/* Top Studio Controls Bar (Editor Chrome — never affected by game theme CSS) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4d3c2b] bg-[#1d1422] px-3 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {THEME_PRESET_LIST.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-gamepad-focusable="true"
              aria-pressed={config.preset === preset.id}
              onClick={() => onChangePreset(preset.id)}
              className={`rpg-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] whitespace-nowrap shrink-0 ${
                config.preset === preset.id ? 'rpg-btn-active' : ''
              }`}
            >
              <span className="inline-flex items-center overflow-hidden rounded-[2px] border border-black/40">
                {preset.swatches.slice(0, 3).map((hex) => (
                  <span
                    key={hex}
                    className="block h-2.5 w-2"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
              <span>{preset.label}</span>
            </button>
          ))}
          <span className="ml-1 text-[9px] text-[#a89882] tabular-nums whitespace-nowrap">
            {overrideCount} custom {overrideCount === 1 ? 'rule' : 'rules'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-gamepad-focusable="true"
            aria-pressed={inspectActive}
            onClick={onToggleInspect}
            title="Click elements in the preview to inspect and edit their CSS"
            className={`rpg-btn inline-flex items-center gap-1 px-2.5 py-1 text-[10px] whitespace-nowrap shrink-0 ${
              inspectActive ? 'rpg-btn-active text-[#7dd3fc]' : ''
            }`}
          >
            {inspectActive ? <Crosshair size={12} /> : <MousePointerClick size={12} />}
            <span>{inspectActive ? 'Inspecting' : 'Inspect'}</span>
          </button>
          <button
            type="button"
            data-gamepad-focusable="true"
            onClick={handleCopyCss}
            title="Copy compiled scoped CSS"
            className="rpg-btn inline-flex items-center gap-1 px-2 py-1 text-[10px] whitespace-nowrap shrink-0"
          >
            {copiedCss ? <Check size={12} className="text-[#6ee7b7]" /> : <Copy size={12} />}
            <span>{copiedCss ? 'Copied' : 'Copy CSS'}</span>
          </button>
          <button
            type="button"
            data-gamepad-focusable="true"
            onClick={onRequestReset}
            title="Reset all theme overrides to the selected preset"
            className="rpg-btn inline-flex items-center gap-1 px-2 py-1 text-[10px] text-[#fca5a5] whitespace-nowrap shrink-0"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Live Preview Stage */}
      <div
        ref={previewScrollRef}
        className="relative flex-1 overflow-y-auto p-4 md:p-6"
        style={backdropStyle}
      >
        <style data-theme-preview-style="true">{compiledCss}</style>

        {/* Active Inspector Readout */}
        {inspectedLabel && (
          <div className="pointer-events-none sticky top-0 z-20 mb-3 flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded border border-[#4d3c2b] bg-[#161019]/90 px-2.5 py-1 text-[9px] text-[#e8d5b0]">
              <span className="font-semibold text-[#fbbf24]">{inspectedLabel.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#7dd3fc]">
                {inspectedLabel.selector || '[data-game-theme-scope]'}
              </span>
              {inspectActive && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#a89882]">Click any element to select</span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Scoped Generic UI Showcase */}
        <div
          data-game-theme-scope="true"
          data-theme-preview-scope="true"
          data-game-theme-preset={config.preset}
          {...inspectAttrs('root')}
          className={`mx-auto grid max-w-5xl grid-cols-1 gap-4 lg:grid-cols-12 ${activeHighlight('root')}`}
        >
          {/* 1. In-Game HUD Cluster (Full Width) */}
          <section
            {...inspectAttrs('hudBar')}
            className={`theme-hud-cluster p-3 lg:col-span-12 ${activeHighlight('hudBar')}`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  {...inspectAttrs('title')}
                  className={`font-rpg-title text-[12px] leading-none ${activeHighlight('title')}`}
                >
                  HUD Preview
                </span>
                <span
                  className="text-[10px]"
                  style={{ color: 'var(--gt-text-muted)' }}
                >
                  Stage 02 · 04:18
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span
                  {...inspectAttrs('numeric')}
                  className={`font-rpg-num text-[12px] font-bold ${activeHighlight('numeric')}`}
                  style={{ color: 'var(--gt-accent)' }}
                >
                  1,250 G
                </span>
                <span
                  className="font-rpg-num text-[12px]"
                  style={{ color: 'var(--gt-text)' }}
                >
                  LVL 08
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div
                {...inspectAttrs('well')}
                className={`rpg-well flex flex-col justify-center gap-1 p-2 ${activeHighlight('well')}`}
              >
                <div className="relative flex items-center">
                  {badgeHpSrc ? (
                    <img
                      src={badgeHpSrc}
                      alt="HP"
                      className="pixel-img hud-hp-badge relative z-10 -ml-0.5 -mr-1.5 h-5 w-5 shrink-0"
                    />
                  ) : (
                    <span className="relative z-10 -ml-0.5 -mr-1.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#8a1f24] text-[#fff0f0]">
                      <Heart size={11} />
                    </span>
                  )}
                  <div
                    {...inspectAttrs('barTrack')}
                    className={`rpg-bar-track hud-hp-track relative h-[22px] flex-1 pl-1.5 ${activeHighlight('barTrack')}`}
                  >
                    <div className="hud-bar-hp h-full" style={{ width: '84%' }} />
                    <div className="font-rpg-num hud-bar-text absolute inset-0 flex items-center justify-center text-[10px] text-[#f5ebd1]">
                      HP 780/920
                    </div>
                  </div>
                </div>
              </div>

              <div className="rpg-well flex flex-col justify-center gap-1 p-2">
                <div className="relative flex items-center">
                  {badgeMpSrc ? (
                    <img
                      src={badgeMpSrc}
                      alt="MP"
                      className="pixel-img hud-hp-badge relative z-10 -ml-0.5 -mr-1.5 h-5 w-5 shrink-0"
                    />
                  ) : (
                    <span className="relative z-10 -ml-0.5 -mr-1.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#1f4f8a] text-[#e6f3ff]">
                      <Sparkles size={11} />
                    </span>
                  )}
                  <div className="rpg-bar-track hud-mp-track relative h-[20px] flex-1 pl-1.5">
                    <div className="hud-bar-mp h-full" style={{ width: '62%' }} />
                    <div className="font-rpg-num hud-bar-text absolute inset-0 flex items-center justify-center text-[10px] text-[#f5ebd1]">
                      MP 210/340
                    </div>
                  </div>
                </div>
              </div>

              <div className="rpg-well flex flex-col justify-center gap-1 p-2">
                <div className="relative flex items-center">
                  {badgeXpSrc ? (
                    <img
                      src={badgeXpSrc}
                      alt="XP"
                      className="pixel-img hud-hp-badge relative z-10 -ml-0.5 -mr-1.5 h-5 w-5 shrink-0"
                    />
                  ) : (
                    <span className="relative z-10 -ml-0.5 -mr-1.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#7c5819] text-[#fff6d6]">
                      <Shield size={11} />
                    </span>
                  )}
                  <div className="rpg-bar-track relative h-[20px] flex-1 pl-1.5">
                    <div className="theme-bar-xp relative h-full overflow-hidden" style={{ width: '48%' }} />
                    <div className="font-rpg-num hud-bar-text absolute inset-0 flex items-center justify-center text-[10px] text-[#f5ebd1]">
                      XP 48%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Menu Window & Navigation */}
          <section
            {...inspectAttrs('window')}
            className={`rpg-window p-3.5 lg:col-span-5 ${activeHighlight('window')}`}
          >
            <div
              {...inspectAttrs('header')}
              className={`theme-menu-header mb-3 flex items-center justify-between pb-2 ${activeHighlight('header')}`}
            >
              <div className="inline-flex items-center gap-2">
                <Menu size={14} />
                <span className="font-rpg-title text-[11px]">Main Menu</span>
              </div>
              <span
                className="text-[9px]"
                style={{ color: 'var(--gt-text-muted)' }}
              >
                ESC
              </span>
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {(['overview', 'controls', 'audio'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  {...inspectAttrs(tab === sampleTab ? 'buttonActive' : 'button', () =>
                    setSampleTab(tab)
                  )}
                  className={`rpg-btn px-2.5 py-1 text-[10px] capitalize whitespace-nowrap ${
                    tab === sampleTab ? 'rpg-btn-active' : ''
                  } ${activeHighlight(tab === sampleTab ? 'buttonActive' : 'button')}`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div
              {...inspectAttrs('panel')}
              className={`rpg-panel flex flex-col gap-2 p-2.5 ${activeHighlight('panel')}`}
            >
              <button
                type="button"
                {...inspectAttrs('buttonPrimary')}
                className={`rpg-btn rpg-btn-gold w-full px-3 py-2 text-[11px] whitespace-nowrap ${activeHighlight('buttonPrimary')}`}
              >
                Continue Game
              </button>
              <button
                type="button"
                {...inspectAttrs('button')}
                className={`rpg-btn w-full px-3 py-1.5 text-[10px] whitespace-nowrap ${activeHighlight('button')}`}
              >
                Load Checkpoint
              </button>
              <button
                type="button"
                className="rpg-btn w-full px-3 py-1.5 text-[10px] opacity-45 whitespace-nowrap"
                disabled
              >
                Multiplayer (Locked)
              </button>
            </div>
          </section>

          {/* 3. Modal Dialog & Form Controls */}
          <section
            {...inspectAttrs('modal')}
            className={`theme-modal-card flex flex-col justify-between gap-3 p-3.5 lg:col-span-7 ${activeHighlight('modal')}`}
          >
            <div>
              <div className="theme-menu-header mb-3 flex items-center justify-between pb-2">
                <span className="font-rpg-title text-[11px]">Game Modal & Controls</span>
                <button
                  type="button"
                  aria-label="Close preview modal"
                  className="rpg-btn inline-flex h-6 w-6 items-center justify-center p-0 text-[10px]"
                >
                  <X size={12} />
                </button>
              </div>

              <p
                className="mb-3 text-[11px]"
                style={{ color: 'var(--gt-text-muted)' }}
              >
                Preview how menus, dialogs, tooltips, inputs, and action buttons respond to your active preset, local pixel font, and DevTools CSS overrides.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rpg-panel flex flex-col gap-2 p-2.5">
                  <label className="flex flex-col gap-1 text-[10px]">
                    <span>Profile Name</span>
                    <input
                      type="text"
                      value={sampleInput}
                      onChange={(e) => setSampleInput(e.target.value)}
                      {...inspectAttrs('input')}
                      className={`theme-input w-full px-2 py-1 text-[11px] outline-none ${activeHighlight('input')}`}
                    />
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-[10px]">
                    <input
                      type="checkbox"
                      checked={sampleChecked}
                      onChange={(e) => setSampleChecked(e.target.checked)}
                      style={{ accentColor: 'var(--gt-accent)' }}
                    />
                    <span>Show damage numbers</span>
                  </label>
                </div>

                <div className="rpg-panel flex flex-col justify-between gap-2 p-2.5">
                  <label className="flex flex-col gap-1 text-[10px]">
                    <span className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Volume2 size={11} />
                        Master Volume
                      </span>
                      <span className="font-rpg-num tabular-nums">{sampleSlider}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sampleSlider}
                      onChange={(e) => setSampleSlider(Number(e.target.value))}
                      {...inspectAttrs('slider')}
                      className={`theme-slider w-full ${activeHighlight('slider')}`}
                    />
                  </label>

                  <div
                    {...inspectAttrs('tooltip')}
                    className={`theme-tooltip px-2.5 py-1.5 text-[10px] ${activeHighlight('tooltip')}`}
                  >
                    Tooltip: Press Space to confirm or Esc to cancel.
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: 'var(--gt-panel-border)' }}>
              <span
                className="text-[10px]"
                style={{ color: 'var(--gt-text-muted)' }}
              >
                Active Preset: {config.preset.toUpperCase()}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="rpg-btn px-3 py-1.5 text-[10px] whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="rpg-btn rpg-btn-gold px-3.5 py-1.5 text-[10px] whitespace-nowrap"
                >
                  Confirm
                </button>
              </div>
            </div>
          </section>

          {/* 4. Typography & Status Specimen */}
          <section className="rpg-panel grid grid-cols-1 gap-3 p-3.5 md:grid-cols-3 lg:col-span-12">
            <div className="rpg-well flex flex-col gap-1 p-2.5">
              <span className="text-[9px]" style={{ color: 'var(--gt-text-muted)' }}>
                Title Font
              </span>
              <div className="font-rpg-title text-[14px] leading-snug">
                Quest Complete
              </div>
            </div>
            <div className="rpg-well flex flex-col gap-1 p-2.5">
              <span className="text-[9px]" style={{ color: 'var(--gt-text-muted)' }}>
                Body Font
              </span>
              <div className="text-[12px] leading-snug">
                Pack my box with five dozen liquor jugs.
              </div>
            </div>
            <div className="rpg-well flex flex-col gap-1 p-2.5">
              <span className="text-[9px]" style={{ color: 'var(--gt-text-muted)' }}>
                Numeric Font
              </span>
              <div className="font-rpg-num text-[18px] leading-snug tabular-nums">
                0123456789 · 98.5%
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
