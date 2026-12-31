import React from 'react';
import {
  resolveThemeToken,
  type GameThemeConfig,
} from '../../../app/gameTheme';
import { getSpriteDataUrl } from '../../../app/sprites';
import { extractSwatchHex } from './CompoundCssEditor';

export interface HudLayoutPanelProps {
  config: GameThemeConfig;
  onSetElementProp: (elementId: string, prop: string, value: string, enabled?: boolean) => void;
  onRemoveElementProp: (elementId: string, prop: string) => void;
}

type ButtonShape = 'square' | 'rounded' | 'circle';

function detectButtonShape(config: GameThemeConfig): ButtonShape {
  const rad = (
    config.elementRules.button?.radius?.value ||
    config.elementRules.button?.['border-radius']?.value ||
    resolveThemeToken(config, '--gt-radius-btn') ||
    '4px'
  ).trim();
  if (rad === '50%' || rad === '999px' || rad === '9999px') return 'circle';
  const num = parseFloat(rad);
  if (!Number.isNaN(num) && num <= 2) return 'square';
  return 'rounded';
}

function isBorderlessHudActive(config: GameThemeConfig): boolean {
  const bg = (config.elementRules.window?.background?.value ?? '').trim().toLowerCase();
  const bd = (config.elementRules.window?.border?.value ?? '').trim().toLowerCase();
  return bg === 'transparent' && (bd === 'none' || bd === '0' || bd === '0px');
}

export const HudLayoutPanel: React.FC<HudLayoutPanelProps> = ({
  config,
  onSetElementProp,
  onRemoveElementProp,
}) => {
  const hpColor = resolveThemeToken(config, '--gt-bar-hp') || '#b83227';
  const mpColor = resolveThemeToken(config, '--gt-bar-mp') || '#2c6fb8';
  const xpColor = resolveThemeToken(config, '--gt-bar-xp') || '#c99326';
  const trackColor = resolveThemeToken(config, '--gt-bar-track') || '#18111d';
  const buttonShape = detectButtonShape(config);
  const borderless = isBorderlessHudActive(config);

  const badgeHpSrc = getSpriteDataUrl('ui_badge_hp');
  const badgeMpSrc = getSpriteDataUrl('ui_badge_mp');
  const badgeXpSrc = getSpriteDataUrl('ui_badge_tower_blue');

  const applyButtonShape = (shape: ButtonShape) => {
    const value = shape === 'circle' ? '9999px' : shape === 'rounded' ? '10px' : '2px';
    onSetElementProp('root', '--gt-radius-btn', value, true);
    onSetElementProp('button', 'border-radius', value, true);
  };

  const toggleBorderlessHud = () => {
    if (borderless) {
      onRemoveElementProp('window', 'background');
      onRemoveElementProp('window', 'border');
      onRemoveElementProp('window', 'box-shadow');
      onRemoveElementProp('well', 'background');
      onRemoveElementProp('well', 'border');
      onRemoveElementProp('well', 'box-shadow');
    } else {
      onSetElementProp('window', 'background', 'transparent', true);
      onSetElementProp('window', 'border', 'none', true);
      onSetElementProp('window', 'box-shadow', 'none', true);
      onSetElementProp('well', 'background', 'transparent', true);
      onSetElementProp('well', 'border', 'none', true);
      onSetElementProp('well', 'box-shadow', 'none', true);
    }
  };

  const barRows = [
    { label: 'HP Bar', token: '--gt-bar-hp', color: hpColor, pct: 76, icon: badgeHpSrc },
    { label: 'MP Bar', token: '--gt-bar-mp', color: mpColor, pct: 62, icon: badgeMpSrc },
    { label: 'XP Bar', token: '--gt-bar-xp', color: xpColor, pct: 48, icon: badgeXpSrc },
  ];

  return (
    <div className="flex flex-col gap-2.5 text-[10px]" data-gamepad-scope="theme-hud-layout">
      {/* Live Mini Bar Preview matching in-game sprite badges */}
      <div className="flex flex-col gap-1.5 rounded border border-[#4d3c2b]/70 bg-[#140e1a] p-2">
        {barRows.map((bar) => (
          <div key={bar.token} className="flex items-center gap-1.5">
            {bar.icon ? (
              <img src={bar.icon} alt="" className="pixel-img h-4 w-4 shrink-0" />
            ) : (
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: bar.color }} />
            )}
            <div
              className="relative h-2.5 flex-1 overflow-hidden rounded border border-black/50"
              style={{ backgroundColor: trackColor }}
            >
              <div
                className="h-full transition-all"
                style={{ width: `${bar.pct}%`, backgroundColor: bar.color }}
              />
            </div>
            <input
              type="color"
              aria-label={`${bar.label} color`}
              value={extractSwatchHex(bar.color)}
              onChange={(e) => onSetElementProp('root', bar.token, e.target.value, true)}
              className="h-4 w-5 shrink-0 cursor-pointer rounded border border-[#4d3c2b] bg-transparent p-0"
            />
          </div>
        ))}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#4d3c2b]/50">
          <span className="text-[8px] text-[#a89882]">Bar Track</span>
          <div className="flex items-center gap-1">
            <input
              type="color"
              aria-label="Bar track color"
              value={extractSwatchHex(trackColor)}
              onChange={(e) => onSetElementProp('root', '--gt-bar-track', e.target.value, true)}
              className="h-4 w-5 shrink-0 cursor-pointer rounded border border-[#4d3c2b] bg-transparent p-0"
            />
            <span className="font-mono text-[8px] text-[#c5b593]">{trackColor.slice(0, 12)}</span>
          </div>
        </div>
      </div>

      {/* HUD Button Shape */}
      <div className="flex flex-col gap-1">
        <span className="text-[9px] text-[#c5b593]">Button Shape</span>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              ['square', 'Square'],
              ['rounded', 'Rounded'],
              ['circle', 'Circle'],
            ] as const
          ).map(([shape, label]) => (
            <button
              key={shape}
              type="button"
              data-gamepad-focusable="true"
              aria-pressed={buttonShape === shape}
              onClick={() => applyButtonShape(shape)}
              className={`rpg-btn py-1 px-1 text-[8px] ${
                buttonShape === shape ? 'rpg-btn-active' : ''
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Transparent / Borderless HUD Containers */}
      <div className="flex items-center justify-between gap-2 rounded border border-[#4d3c2b]/70 bg-[#140e1a] px-2 py-1.5">
        <div className="min-w-0">
          <div className="text-[9px] text-[#f5ebd1]">Borderless HUD</div>
          <div className="text-[7px] text-[#a89882]">Remove box bg & borders</div>
        </div>
        <button
          type="button"
          data-gamepad-focusable="true"
          aria-pressed={borderless}
          onClick={toggleBorderlessHud}
          className={`rpg-btn shrink-0 px-2 py-0.5 text-[8px] ${
            borderless ? 'rpg-btn-active' : ''
          }`}
        >
          {borderless ? 'On' : 'Off'}
        </button>
      </div>
    </div>
  );
};
