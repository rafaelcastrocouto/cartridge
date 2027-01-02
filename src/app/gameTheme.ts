export type ThemePresetId = 'solid' | 'wood' | 'light';

export type PixelFontId =
  | 'silkscreen'
  | 'press-start-2p'
  | 'geist-pixel'
  | 'pixelify-sans'
  | 'sixtyfour'
  | 'jacquarda-bastarda-9'
  | 'handjet'
  | 'coral-pixels';

export type ThemeFontRole = 'body' | 'title' | 'numeric';

export interface FontAxisDef {
  tag: string;
  label: string;
  min: number;
  max: number;
  default: number;
  step: number;
  presets?: Array<{ label: string; value: number }>;
}

export interface PixelFontCatalogEntry {
  id: PixelFontId;
  label: string;
  cssFamily: string;
  fallback: string;
  isVariable: boolean;
  isColorFont?: boolean;
  staticWeights?: number[];
  note?: string;
  axes: FontAxisDef[];
}

export interface GameThemeFontRoleConfig {
  familyId: PixelFontId;
  weight?: number;
  axes?: Record<string, number>;
}

export interface GameThemeDeclarationOverride {
  value: string;
  enabled: boolean;
}

export interface GameThemeConfig {
  preset: ThemePresetId;
  fonts: {
    body: GameThemeFontRoleConfig;
    title: GameThemeFontRoleConfig;
    numeric: GameThemeFontRoleConfig;
    syncRoles?: boolean;
  };
  tokens: Record<string, string>;
  elementRules: Record<string, Record<string, GameThemeDeclarationOverride>>;
  customCss: string;
}

export interface ThemePresetDefinition {
  id: ThemePresetId;
  label: string;
  summary: string;
  swatches: [string, string, string, string];
  defaultFonts: {
    body: PixelFontId;
    title: PixelFontId;
    numeric: PixelFontId;
  };
  tokens: Record<string, string>;
}

export interface ThemeElementTarget {
  id: string;
  label: string;
  selector: string;
  description: string;
  suggestedProps: Array<{
    prop: string;
    label: string;
    kind: 'color' | 'length' | 'number' | 'text' | 'shadow' | 'fontWeight';
    tokenKey?: string;
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    placeholder?: string;
  }>;
}

export const PIXEL_FONT_CATALOG: PixelFontCatalogEntry[] = [
  {
    id: 'geist-pixel',
    label: 'Geist Pixel',
    cssFamily: "'Geist Pixel Variable'",
    fallback: 'monospace',
    isVariable: true,
    note: 'Morphs between 5 pixel shapes along ELSH.',
    axes: [
      {
        tag: 'ELSH',
        label: 'Element Shape',
        min: 0,
        max: 100,
        default: 0,
        step: 1,
        presets: [
          { label: 'Square', value: 0 },
          { label: 'Circle', value: 25 },
          { label: 'Grid', value: 50 },
          { label: 'Tri', value: 75 },
          { label: 'Line', value: 100 },
        ],
      },
    ],
  },
  {
    id: 'pixelify-sans',
    label: 'Pixelify Sans',
    cssFamily: "'Pixelify Sans Variable'",
    fallback: 'sans-serif',
    isVariable: true,
    note: 'Clean proportional pixel sans with smooth weight.',
    axes: [
      {
        tag: 'wght',
        label: 'Weight',
        min: 400,
        max: 700,
        default: 400,
        step: 10,
        presets: [
          { label: 'Reg', value: 400 },
          { label: 'Med', value: 500 },
          { label: 'Semi', value: 600 },
          { label: 'Bold', value: 700 },
        ],
      },
    ],
  },
  {
    id: 'press-start-2p',
    label: 'Press Start 2P',
    cssFamily: "'Press Start 2P'",
    fallback: "'Courier New', monospace",
    isVariable: false,
    staticWeights: [400],
    note: 'Classic 8-bit arcade bitmap face. Best at 8px multiples.',
    axes: [],
  },
  {
    id: 'sixtyfour',
    label: 'Sixtyfour',
    cssFamily: "'Sixtyfour Variable'",
    fallback: 'monospace',
    isVariable: true,
    note: 'Vintage CRT terminal font with scanline and bleed axes.',
    axes: [
      {
        tag: 'SCAN',
        label: 'Scanlines',
        min: -53,
        max: 100,
        default: 0,
        step: 1,
      },
      {
        tag: 'BLED',
        label: 'Phosphor Bleed',
        min: 0,
        max: 100,
        default: 0,
        step: 1,
      },
    ],
  },
  {
    id: 'jacquarda-bastarda-9',
    label: 'Jacquarda Bastarda 9',
    cssFamily: "'Jacquarda Bastarda 9'",
    fallback: 'serif',
    isVariable: false,
    staticWeights: [400],
    note: 'Ornate 9-row gothic blackletter pixel display face.',
    axes: [],
  },
  {
    id: 'silkscreen',
    label: 'Silkscreen',
    cssFamily: "'Silkscreen'",
    fallback: "'Courier New', monospace",
    isVariable: false,
    staticWeights: [400, 700],
    note: 'Compact bitmap UI font with Regular and Bold cuts.',
    axes: [],
  },
  {
    id: 'handjet',
    label: 'Handjet',
    cssFamily: "'Handjet Variable'",
    fallback: 'monospace',
    isVariable: true,
    note: 'Modular dot-matrix font with weight, grid, and shape axes.',
    axes: [
      {
        tag: 'wght',
        label: 'Weight',
        min: 100,
        max: 900,
        default: 400,
        step: 10,
      },
      {
        tag: 'ELGR',
        label: 'Element Grid',
        min: 1,
        max: 2,
        default: 1,
        step: 0.1,
      },
      {
        tag: 'ELSH',
        label: 'Element Shape',
        min: 0,
        max: 16,
        default: 2,
        step: 0.5,
      },
    ],
  },
  {
    id: 'coral-pixels',
    label: 'Coral Pixels',
    cssFamily: "'Coral Pixels'",
    fallback: 'monospace',
    isVariable: false,
    isColorFont: true,
    staticWeights: [400],
    note: 'COLR subpixel color font; preserves its built-in dot colors.',
    axes: [],
  },
];

export const PIXEL_FONT_BY_ID: Record<PixelFontId, PixelFontCatalogEntry> = Object.fromEntries(
  PIXEL_FONT_CATALOG.map((f) => [f.id, f])
) as Record<PixelFontId, PixelFontCatalogEntry>;

export const THEME_PRESETS: Record<ThemePresetId, ThemePresetDefinition> = {
  solid: {
    id: 'solid',
    label: 'Solid',
    summary: 'Current dark plum & gold stepped pixel frame theme.',
    swatches: ['#1a1218', '#2b1f2e', '#403044', '#d29d3f'],
    defaultFonts: {
      body: 'silkscreen',
      title: 'press-start-2p',
      numeric: 'silkscreen',
    },
    tokens: {
      '--gt-root-bg': '#1a1218',
      '--gt-text': '#f5ebd1',
      '--gt-text-muted': '#c7baaa',
      '--gt-window-bg': '#2b1f2e',
      '--gt-window-border': '#1a1218',
      '--gt-panel-bg': '#211723',
      '--gt-panel-border': '#4d3c2b',
      '--gt-panel-selected-bg': '#34263a',
      '--gt-well-bg': '#18111d',
      '--gt-well-border': '#1a1218',
      '--gt-btn-bg': '#403044',
      '--gt-btn-text': '#f5ebd1',
      '--gt-btn-border': '#1a1218',
      '--gt-btn-gold-bg': '#d29d3f',
      '--gt-btn-gold-text': '#1a1218',
      '--gt-btn-active-bg': '#573d60',
      '--gt-btn-active-text': '#fae39c',
      '--gt-accent': '#d29d3f',
      '--gt-danger': '#dc2626',
      '--gt-success': '#16a34a',
      '--gt-warning': '#f59e0b',
      '--gt-modal-scrim': 'rgba(12, 9, 16, 0.78)',
      '--gt-bar-track': '#120d15',
      '--gt-bar-hp': '#ef4444',
      '--gt-bar-mp': '#38bdf8',
      '--gt-bar-xp': '#fbbf24',
      '--gt-tooltip-bg': '#18111d',
      '--gt-radius-window': '0px',
      '--gt-radius-panel': '0px',
      '--gt-radius-btn': '0px',
      '--gt-radius-well': '0px',
      '--gt-border-w-window': '6px',
      '--gt-border-w-panel': '3px',
      '--gt-border-w-btn': '3px',
      '--gt-shadow-window': '0 10px 28px rgba(0, 0, 0, 0.55)',
      '--gt-shadow-btn': '0 2px 0 #120c14',
      '--gt-blur': '0px',
      '--gt-padding-window': '14px',
      '--gt-font-size-base': '11px',
      '--gt-line-height': '1.45',
      '--gt-letter-spacing': '0px',
    },
  },
  wood: {
    id: 'wood',
    label: 'Wood',
    summary: 'Warm walnut timber, oak bevels, and brass trim like Chess.',
    swatches: ['#140c07', '#2d1c12', '#6e4c2e', '#d4a44c'],
    defaultFonts: {
      body: 'pixelify-sans',
      title: 'jacquarda-bastarda-9',
      numeric: 'silkscreen',
    },
    tokens: {
      '--gt-root-bg': '#140c07',
      '--gt-text': '#f5ebd6',
      '--gt-text-muted': '#cbb391',
      '--gt-window-bg': '#2d1c12',
      '--gt-window-border': '#6e4c2e',
      '--gt-panel-bg': '#3f2d22',
      '--gt-panel-border': '#6e4c2e',
      '--gt-panel-selected-bg': '#523928',
      '--gt-well-bg': '#1d120b',
      '--gt-well-border': '#4f3520',
      '--gt-btn-bg': '#3b2618',
      '--gt-btn-text': '#f5e7cb',
      '--gt-btn-border': '#6e4c2e',
      '--gt-btn-gold-bg': '#b8893c',
      '--gt-btn-gold-text': '#140c07',
      '--gt-btn-active-bg': '#d4a44c',
      '--gt-btn-active-text': '#140c07',
      '--gt-accent': '#e8c882',
      '--gt-danger': '#b91c1c',
      '--gt-success': '#4d7c0f',
      '--gt-warning': '#d4a44c',
      '--gt-modal-scrim': 'rgba(20, 12, 7, 0.78)',
      '--gt-bar-track': '#140c07',
      '--gt-bar-hp': '#dc2626',
      '--gt-bar-mp': '#3b82f6',
      '--gt-bar-xp': '#e8c882',
      '--gt-tooltip-bg': '#2a1a11',
      '--gt-radius-window': '6px',
      '--gt-radius-panel': '4px',
      '--gt-radius-btn': '4px',
      '--gt-radius-well': '4px',
      '--gt-border-w-window': '4px',
      '--gt-border-w-panel': '2px',
      '--gt-border-w-btn': '2px',
      '--gt-shadow-window': '0 12px 30px rgba(10, 5, 2, 0.65), inset 0 1px 0 rgba(232, 200, 130, 0.28)',
      '--gt-shadow-btn': '0 3px 0 #140c07, inset 0 1px 0 rgba(243, 216, 154, 0.24)',
      '--gt-blur': '0px',
      '--gt-padding-window': '16px',
      '--gt-font-size-base': '12px',
      '--gt-line-height': '1.45',
      '--gt-letter-spacing': '0.2px',
    },
  },
  light: {
    id: 'light',
    label: 'Light',
    summary: 'Translucent frosted cream & rounded controls like Sunny Lands.',
    swatches: ['#fff7e8', '#f6e8cf', '#4c324a', '#ff7b93'],
    defaultFonts: {
      body: 'pixelify-sans',
      title: 'pixelify-sans',
      numeric: 'geist-pixel',
    },
    tokens: {
      '--gt-root-bg': 'rgba(255, 247, 232, 0.16)',
      '--gt-text': '#3a2238',
      '--gt-text-muted': '#7d5b5b',
      '--gt-window-bg': 'rgba(255, 247, 232, 0.84)',
      '--gt-window-border': '#4c324a',
      '--gt-panel-bg': 'rgba(246, 232, 207, 0.72)',
      '--gt-panel-border': '#c9a68a',
      '--gt-panel-selected-bg': 'rgba(255, 214, 222, 0.85)',
      '--gt-well-bg': 'rgba(230, 201, 168, 0.48)',
      '--gt-well-border': '#9b7466',
      '--gt-btn-bg': 'rgba(255, 236, 208, 0.88)',
      '--gt-btn-text': '#3a2238',
      '--gt-btn-border': '#5f3b4f',
      '--gt-btn-gold-bg': '#ff8da1',
      '--gt-btn-gold-text': '#fffdf7',
      '--gt-btn-active-bg': '#ff7b93',
      '--gt-btn-active-text': '#fffdf7',
      '--gt-accent': '#ff7b93',
      '--gt-danger': '#e11d48',
      '--gt-success': '#15803d',
      '--gt-warning': '#d97706',
      '--gt-modal-scrim': 'rgba(58, 34, 56, 0.36)',
      '--gt-bar-track': 'rgba(76, 50, 74, 0.18)',
      '--gt-bar-hp': '#ff5d7d',
      '--gt-bar-mp': '#38bdf8',
      '--gt-bar-xp': '#f59e0b',
      '--gt-tooltip-bg': 'rgba(255, 247, 232, 0.94)',
      '--gt-radius-window': '14px',
      '--gt-radius-panel': '10px',
      '--gt-radius-btn': '999px',
      '--gt-radius-well': '10px',
      '--gt-border-w-window': '2px',
      '--gt-border-w-panel': '1px',
      '--gt-border-w-btn': '2px',
      '--gt-shadow-window': '0 10px 28px rgba(58, 34, 56, 0.18), 0 4px 0 rgba(76, 50, 74, 0.25)',
      '--gt-shadow-btn': '0 2px 0 rgba(95, 59, 79, 0.32)',
      '--gt-blur': '10px',
      '--gt-padding-window': '16px',
      '--gt-font-size-base': '12px',
      '--gt-line-height': '1.45',
      '--gt-letter-spacing': '0px',
    },
  },
};

export const THEME_PRESET_LIST: ThemePresetDefinition[] = [
  THEME_PRESETS.solid,
  THEME_PRESETS.wood,
  THEME_PRESETS.light,
];

export const THEME_ELEMENT_TARGETS: ThemeElementTarget[] = [
  {
    id: 'root',
    label: 'Root Scope',
    selector: '',
    description: 'Global typography, accent, and base tokens for the active game UI.',
    suggestedProps: [
      { prop: 'color', label: 'Text Color', kind: 'color', tokenKey: '--gt-text' },
      { prop: 'font-size', label: 'Base Size', kind: 'length', tokenKey: '--gt-font-size-base', min: 8, max: 20, step: 1, unit: 'px' },
      { prop: 'line-height', label: 'Line Height', kind: 'number', tokenKey: '--gt-line-height', min: 1, max: 2.2, step: 0.05 },
      { prop: 'letter-spacing', label: 'Tracking', kind: 'length', tokenKey: '--gt-letter-spacing', min: -2, max: 6, step: 0.2, unit: 'px' },
    ],
  },
  {
    id: 'window',
    label: 'Window',
    selector: '.rpg-window',
    description: 'Top-level game dialog, pause frame, and drawer shell.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color', tokenKey: '--gt-window-bg' },
      { prop: 'border-color', label: 'Border Color', kind: 'color', tokenKey: '--gt-window-border' },
      { prop: 'border-width', label: 'Border Width', kind: 'length', tokenKey: '--gt-border-w-window', min: 0, max: 12, step: 1, unit: 'px' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', tokenKey: '--gt-radius-window', min: 0, max: 28, step: 1, unit: 'px' },
      { prop: 'padding', label: 'Padding', kind: 'length', tokenKey: '--gt-padding-window', min: 4, max: 32, step: 2, unit: 'px' },
      { prop: 'backdrop-filter', label: 'Backdrop Blur', kind: 'text', placeholder: 'blur(10px)' },
      { prop: 'box-shadow', label: 'Shadow', kind: 'shadow', tokenKey: '--gt-shadow-window' },
    ],
  },
  {
    id: 'panel',
    label: 'Panel',
    selector: '.rpg-panel',
    description: 'Secondary card surface for stats, settings, and inventory groups.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color', tokenKey: '--gt-panel-bg' },
      { prop: 'border-color', label: 'Border Color', kind: 'color', tokenKey: '--gt-panel-border' },
      { prop: 'border-width', label: 'Border Width', kind: 'length', tokenKey: '--gt-border-w-panel', min: 0, max: 8, step: 1, unit: 'px' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', tokenKey: '--gt-radius-panel', min: 0, max: 24, step: 1, unit: 'px' },
      { prop: 'padding', label: 'Padding', kind: 'length', min: 2, max: 24, step: 2, unit: 'px' },
    ],
  },
  {
    id: 'well',
    label: 'Well',
    selector: '.rpg-well',
    description: 'Recessed inset slot for numeric readouts, status strips, and previews.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color', tokenKey: '--gt-well-bg' },
      { prop: 'border-color', label: 'Border Color', kind: 'color', tokenKey: '--gt-well-border' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', tokenKey: '--gt-radius-well', min: 0, max: 20, step: 1, unit: 'px' },
      { prop: 'color', label: 'Text Color', kind: 'color', tokenKey: '--gt-text' },
    ],
  },
  {
    id: 'header',
    label: 'Menu Header',
    selector: '.theme-menu-header',
    description: 'Sticky top title bar inside menus and modal dialogs.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color' },
      { prop: 'border-bottom-color', label: 'Divider Color', kind: 'color' },
      { prop: 'color', label: 'Title Color', kind: 'color' },
      { prop: 'padding', label: 'Padding', kind: 'length', min: 4, max: 24, step: 2, unit: 'px' },
    ],
  },
  {
    id: 'button',
    label: 'Button',
    selector: '.rpg-btn',
    description: 'Standard clickable button across menus, drawers, and HUD.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color', tokenKey: '--gt-btn-bg' },
      { prop: 'color', label: 'Text Color', kind: 'color', tokenKey: '--gt-btn-text' },
      { prop: 'border-color', label: 'Border Color', kind: 'color', tokenKey: '--gt-btn-border' },
      { prop: 'border-width', label: 'Border Width', kind: 'length', tokenKey: '--gt-border-w-btn', min: 0, max: 6, step: 1, unit: 'px' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', tokenKey: '--gt-radius-btn', min: 0, max: 999, step: 2, unit: 'px' },
      { prop: 'box-shadow', label: 'Shadow', kind: 'shadow', tokenKey: '--gt-shadow-btn' },
      { prop: 'padding', label: 'Padding', kind: 'text', placeholder: '6px 12px' },
    ],
  },
  {
    id: 'buttonPrimary',
    label: 'Primary Button',
    selector: '.rpg-btn-gold',
    description: 'High-emphasis action button (Confirm, Play, Save).',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color', tokenKey: '--gt-btn-gold-bg' },
      { prop: 'color', label: 'Text Color', kind: 'color', tokenKey: '--gt-btn-gold-text' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', min: 0, max: 999, step: 2, unit: 'px' },
      { prop: 'box-shadow', label: 'Shadow', kind: 'shadow' },
    ],
  },
  {
    id: 'buttonActive',
    label: 'Active Button',
    selector: '.rpg-btn-active',
    description: 'Selected tab, toggled control, or pressed state.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color', tokenKey: '--gt-btn-active-bg' },
      { prop: 'color', label: 'Text Color', kind: 'color', tokenKey: '--gt-btn-active-text' },
      { prop: 'border-color', label: 'Border Color', kind: 'color' },
    ],
  },
  {
    id: 'modal',
    label: 'Modal Overlay',
    selector: '.theme-modal-card',
    description: 'Confirmation dialog, pause menu, and end-of-match overlay card.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color' },
      { prop: 'border-color', label: 'Border Color', kind: 'color' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', min: 0, max: 28, step: 1, unit: 'px' },
      { prop: 'box-shadow', label: 'Shadow', kind: 'shadow' },
    ],
  },
  {
    id: 'hudBar',
    label: 'HUD Cluster',
    selector: '.theme-hud-cluster',
    description: 'In-game top/bottom status frame holding health, score, and actions.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color' },
      { prop: 'border-color', label: 'Border Color', kind: 'color' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', min: 0, max: 24, step: 1, unit: 'px' },
      { prop: 'opacity', label: 'Opacity', kind: 'number', min: 0.2, max: 1, step: 0.05 },
    ],
  },
  {
    id: 'barTrack',
    label: 'Progress Bar Track',
    selector: '.rpg-bar-track',
    description: 'Background channel behind HP, MP, stamina, and XP gauges.',
    suggestedProps: [
      { prop: 'background', label: 'Track Color', kind: 'color', tokenKey: '--gt-bar-track' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', min: 0, max: 999, step: 1, unit: 'px' },
      { prop: 'height', label: 'Bar Height', kind: 'length', min: 6, max: 26, step: 1, unit: 'px' },
    ],
  },
  {
    id: 'input',
    label: 'Text Input',
    selector: '.theme-input',
    description: 'Text boxes, selects, and search fields inside game menus.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color' },
      { prop: 'color', label: 'Text Color', kind: 'color' },
      { prop: 'border-color', label: 'Border Color', kind: 'color' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', min: 0, max: 20, step: 1, unit: 'px' },
    ],
  },
  {
    id: 'slider',
    label: 'Range Slider',
    selector: '.theme-slider',
    description: 'Volume, sensitivity, and gameplay tuning range inputs.',
    suggestedProps: [
      { prop: 'accent-color', label: 'Accent Color', kind: 'color', tokenKey: '--gt-accent' },
      { prop: 'opacity', label: 'Opacity', kind: 'number', min: 0.3, max: 1, step: 0.05 },
    ],
  },
  {
    id: 'tooltip',
    label: 'Tooltip',
    selector: '.theme-tooltip',
    description: 'Hover/focus callout box for items, abilities, and clues.',
    suggestedProps: [
      { prop: 'background', label: 'Background', kind: 'color', tokenKey: '--gt-tooltip-bg' },
      { prop: 'color', label: 'Text Color', kind: 'color' },
      { prop: 'border-color', label: 'Border Color', kind: 'color' },
      { prop: 'border-radius', label: 'Corner Radius', kind: 'length', min: 0, max: 20, step: 1, unit: 'px' },
    ],
  },
  {
    id: 'title',
    label: 'Title Text',
    selector: '.font-rpg-title',
    description: 'Heading, modal title, and banner display typography.',
    suggestedProps: [
      { prop: 'color', label: 'Color', kind: 'color' },
      { prop: 'font-size', label: 'Size', kind: 'length', min: 10, max: 40, step: 1, unit: 'px' },
      { prop: 'letter-spacing', label: 'Tracking', kind: 'length', min: -2, max: 8, step: 0.2, unit: 'px' },
      { prop: 'text-shadow', label: 'Text Shadow', kind: 'text', placeholder: '0 2px 0 rgba(0,0,0,0.4)' },
    ],
  },
  {
    id: 'numeric',
    label: 'Numeric Readout',
    selector: '.font-rpg-num',
    description: 'Scores, timers, currency, HP counters, and cooldown digits.',
    suggestedProps: [
      { prop: 'color', label: 'Color', kind: 'color' },
      { prop: 'letter-spacing', label: 'Tracking', kind: 'length', min: -2, max: 6, step: 0.2, unit: 'px' },
      { prop: 'font-weight', label: 'Weight', kind: 'fontWeight' },
    ],
  },
];

export const THEME_ELEMENT_BY_ID: Record<string, ThemeElementTarget> = Object.fromEntries(
  THEME_ELEMENT_TARGETS.map((el) => [el.id, el])
);

export function createDefaultThemeConfig(preset: ThemePresetId = 'solid'): GameThemeConfig {
  const def = THEME_PRESETS[preset] ?? THEME_PRESETS.solid;
  return {
    preset: def.id,
    fonts: {
      body: { familyId: def.defaultFonts.body },
      title: { familyId: def.defaultFonts.title },
      numeric: { familyId: def.defaultFonts.numeric },
      syncRoles: false,
    },
    tokens: {},
    elementRules: {},
    customCss: '',
  };
}

export function cloneGameThemeConfig(config?: GameThemeConfig): GameThemeConfig {
  if (!config) return createDefaultThemeConfig('solid');
  const safePreset: ThemePresetId =
    config.preset === 'wood' || config.preset === 'light' || config.preset === 'solid'
      ? config.preset
      : 'solid';
  const cloneRole = (role: GameThemeFontRoleConfig | undefined, fallback: PixelFontId): GameThemeFontRoleConfig => {
    const familyId =
      role?.familyId && PIXEL_FONT_BY_ID[role.familyId] ? role.familyId : fallback;
    const out: GameThemeFontRoleConfig = { familyId };
    if (typeof role?.weight === 'number' && Number.isFinite(role.weight)) {
      out.weight = role.weight;
    }
    if (role?.axes && typeof role.axes === 'object') {
      out.axes = { ...role.axes };
    }
    return out;
  };
  const presetDef = THEME_PRESETS[safePreset];
  const clonedRules: GameThemeConfig['elementRules'] = {};
  if (config.elementRules && typeof config.elementRules === 'object') {
    for (const [elId, props] of Object.entries(config.elementRules)) {
      if (!props || typeof props !== 'object') continue;
      const cleanProps: Record<string, GameThemeDeclarationOverride> = {};
      for (const [prop, decl] of Object.entries(props)) {
        if (!decl || typeof decl.value !== 'string') continue;
        cleanProps[prop] = { value: decl.value, enabled: Boolean(decl.enabled) };
      }
      if (Object.keys(cleanProps).length > 0) {
        clonedRules[elId] = cleanProps;
      }
    }
  }
  return {
    preset: safePreset,
    fonts: {
      body: cloneRole(config.fonts?.body, presetDef.defaultFonts.body),
      title: cloneRole(config.fonts?.title, presetDef.defaultFonts.title),
      numeric: cloneRole(config.fonts?.numeric, presetDef.defaultFonts.numeric),
      syncRoles: Boolean(config.fonts?.syncRoles),
    },
    tokens: config.tokens && typeof config.tokens === 'object' ? { ...config.tokens } : {},
    elementRules: clonedRules,
    customCss: typeof config.customCss === 'string' ? config.customCss : '',
  };
}

export function resolveFontFamilyStack(familyId: PixelFontId): string {
  const entry = PIXEL_FONT_BY_ID[familyId] ?? PIXEL_FONT_BY_ID.silkscreen;
  return `${entry.cssFamily}, ${entry.fallback}`;
}

export function formatFontVariationSettings(role: GameThemeFontRoleConfig): string {
  const entry = PIXEL_FONT_BY_ID[role.familyId];
  if (!entry || !entry.isVariable || entry.axes.length === 0) return 'normal';
  const parts: string[] = [];
  for (const axis of entry.axes) {
    const raw = role.axes?.[axis.tag];
    const value =
      typeof raw === 'number' && Number.isFinite(raw)
        ? Math.max(axis.min, Math.min(axis.max, raw))
        : axis.default;
    parts.push(`"${axis.tag}" ${value}`);
  }
  return parts.length > 0 ? parts.join(', ') : 'normal';
}

export function resolveThemeToken(config: GameThemeConfig, tokenKey: string): string {
  if (config.tokens && Object.prototype.hasOwnProperty.call(config.tokens, tokenKey)) {
    return config.tokens[tokenKey];
  }
  return THEME_PRESETS[config.preset]?.tokens[tokenKey] ?? THEME_PRESETS.solid.tokens[tokenKey] ?? '';
}

function prefixSingleSelector(rawSelector: string, scopeSelector: string): string {
  const sel = rawSelector.trim();
  if (!sel) return '';
  if (sel === ':root' || sel === 'html' || sel === 'body' || sel === '&') {
    return scopeSelector;
  }
  if (sel.startsWith(scopeSelector)) {
    return sel;
  }
  if (sel.startsWith(':scope')) {
    return sel.replace(/^:scope/, scopeSelector);
  }
  return `${scopeSelector} ${sel}`;
}

/**
 * Safely scopes user-authored raw CSS under `[<scopeAttr>]` so custom rules
 * affect only the active game UI / Theme Studio showcase and never leak into
 * the Editor shell or Start Menu.
 */
export function scopeCustomCss(rawCss: string, scopeSelector: string): string {
  const cleaned = rawCss.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  if (!cleaned) return '';
  const normalizedScope =
    scopeSelector.startsWith('[') || scopeSelector.startsWith('.') || scopeSelector.startsWith('#')
      ? scopeSelector
      : `[${scopeSelector}]`;

  const out: string[] = [];
  let i = 0;

  const parseBlock = (endIdx: number): string => {
    const result: string[] = [];
    let pos = i;
    while (pos < endIdx) {
      while (pos < endIdx && /\s/.test(cleaned[pos])) pos++;
      if (pos >= endIdx) break;
      const braceOpen = cleaned.indexOf('{', pos);
      const semi = cleaned.indexOf(';', pos);
      if (braceOpen === -1 || (semi !== -1 && semi < braceOpen)) {
        // Loose declarations directly inside scope (drop global @import / @charset / @namespace)
        const nextSemi = semi === -1 ? endIdx : semi + 1;
        const decl = cleaned.slice(pos, nextSemi).trim().replace(/;$/, '');
        if (decl && !decl.startsWith('@') && decl.includes(':')) {
          result.push(`${normalizedScope} { ${decl}; }`);
        }
        pos = nextSemi;
        continue;
      }
      const header = cleaned.slice(pos, braceOpen).trim();
      let depth = 1;
      let cursor = braceOpen + 1;
      while (cursor < endIdx && depth > 0) {
        if (cleaned[cursor] === '{') depth++;
        else if (cleaned[cursor] === '}') depth--;
        cursor++;
      }
      const innerStart = braceOpen + 1;
      const innerEnd = Math.max(innerStart, cursor - 1);
      const innerRaw = cleaned.slice(innerStart, innerEnd).trim();

      if (header.startsWith('@keyframes') || header.startsWith('@-webkit-keyframes')) {
        result.push(`${header} { ${innerRaw} }`);
      } else if (header.startsWith('@media') || header.startsWith('@supports') || header.startsWith('@container')) {
        const prevI = i;
        i = innerStart;
        const nested = parseBlock(innerEnd);
        i = prevI;
        if (nested) result.push(`${header} {\n${nested}\n}`);
      } else if (header.startsWith('@')) {
        // Drop @import / @font-face / global at-rules for single-file safety
      } else {
        const prefixed = header
          .split(',')
          .map((part) => prefixSingleSelector(part, normalizedScope))
          .filter(Boolean)
          .join(', ');
        if (prefixed && innerRaw) {
          result.push(`${prefixed} { ${innerRaw} }`);
        }
      }
      pos = cursor;
    }
    return result.join('\n');
  };

  out.push(parseBlock(cleaned.length));
  return out.filter(Boolean).join('\n');
}

export function compileScopedThemeCss(
  config: GameThemeConfig,
  scopeAttr = 'data-game-theme-scope'
): string {
  const scope = `[${scopeAttr}]`;
  const presetDef = THEME_PRESETS[config.preset] ?? THEME_PRESETS.solid;
  const mergedTokens: Record<string, string> = {
    ...presetDef.tokens,
    ...config.tokens,
  };

  const bodyFont = resolveFontFamilyStack(config.fonts.body.familyId);
  const titleFont = resolveFontFamilyStack(config.fonts.title.familyId);
  const numFont = resolveFontFamilyStack(config.fonts.numeric.familyId);
  const bodyFvs = formatFontVariationSettings(config.fonts.body);
  const titleFvs = formatFontVariationSettings(config.fonts.title);
  const numFvs = formatFontVariationSettings(config.fonts.numeric);
  const bodyWeight = config.fonts.body.weight ?? 400;
  const titleWeight = config.fonts.title.weight ?? 400;
  const numWeight = config.fonts.numeric.weight ?? 400;

  const tokenLines = Object.entries(mergedTokens).map(([k, v]) => `  ${k}: ${v};`);
  // Bridge engine CSS vars inside the scoped container so existing GameHud / modal classes inherit seamlessly
  tokenLines.push(
    `  --ui-root-bg: var(--gt-root-bg);`,
    `  --ui-root-text: var(--gt-text);`,
    `  --ui-window-bg: var(--gt-window-bg);`,
    `  --ui-window-border: var(--gt-window-border);`,
    `  --ui-panel-bg: var(--gt-panel-bg);`,
    `  --ui-panel-selected-bg: var(--gt-panel-selected-bg);`,
    `  --ui-well-bg: var(--gt-well-bg);`,
    `  --ui-sticky-bg: var(--gt-panel-bg);`,
    `  --ui-btn-bg: var(--gt-btn-bg);`,
    `  --ui-btn-text: var(--gt-btn-text);`,
    `  --ui-btn-gold-bg: var(--gt-btn-gold-bg);`,
    `  --ui-btn-gold-text: var(--gt-btn-gold-text);`,
    `  --ui-modal-scrim: var(--gt-modal-scrim);`,
    `  --gt-font-body: ${bodyFont};`,
    `  --gt-font-title: ${titleFont};`,
    `  --gt-font-numeric: ${numFont};`,
    `  --gt-fvs-body: ${bodyFvs};`,
    `  --gt-fvs-title: ${titleFvs};`,
    `  --gt-fvs-numeric: ${numFvs};`,
    `  --gt-fw-body: ${bodyWeight};`,
    `  --gt-fw-title: ${titleWeight};`,
    `  --gt-fw-numeric: ${numWeight};`
  );

  const isWood = config.preset === 'wood';
  const isLight = config.preset === 'light';

  const lightModeTokenOverrides: Record<string, string> = isWood
    ? {
        '--gt-root-bg': '#efe3c8',
        '--gt-text': '#2e1d10',
        '--gt-text-muted': '#6a4c30',
        '--gt-window-bg': '#f4e8ce',
        '--gt-window-border': '#8a6035',
        '--gt-panel-bg': '#ebdac0',
        '--gt-panel-border': '#a37748',
        '--gt-panel-selected-bg': '#f7e0ad',
        '--gt-well-bg': '#e2cfa9',
        '--gt-well-border': '#8f6940',
        '--gt-btn-bg': '#ead4ae',
        '--gt-btn-text': '#2e1d10',
        '--gt-btn-border': '#8a6035',
        '--gt-btn-gold-bg': '#c98a2c',
        '--gt-btn-gold-text': '#fffaf0',
        '--gt-btn-active-bg': '#dba34a',
        '--gt-btn-active-text': '#1f130a',
        '--gt-accent': '#b87618',
        '--gt-modal-scrim': 'rgba(46, 29, 16, 0.42)',
        '--gt-bar-track': '#d6c096',
        '--gt-tooltip-bg': '#f7ecd6',
        '--gt-shadow-window': '0 14px 32px rgba(46, 29, 16, 0.24), inset 0 1px 0 rgba(255, 250, 238, 0.72)',
        '--gt-shadow-btn': '0 2px 0 rgba(105, 68, 32, 0.35), inset 0 1px 0 rgba(255, 250, 238, 0.6)',
      }
    : isLight
      ? {}
      : {
          '--gt-root-bg': '#e9dcc3',
          '--gt-text': '#2a1b10',
          '--gt-text-muted': '#5c4632',
          '--gt-window-bg': '#f6ebd4',
          '--gt-window-border': '#6d4c2c',
          '--gt-panel-bg': '#efe0c2',
          '--gt-panel-border': '#8c6943',
          '--gt-panel-selected-bg': '#f9e3ad',
          '--gt-well-bg': '#e4d2ae',
          '--gt-well-border': '#9c7a52',
          '--gt-btn-bg': '#ead6b1',
          '--gt-btn-text': '#2a1b10',
          '--gt-btn-border': '#785634',
          '--gt-btn-gold-bg': '#dba33c',
          '--gt-btn-gold-text': '#1a1218',
          '--gt-btn-active-bg': '#d29d3f',
          '--gt-btn-active-text': '#1a1218',
          '--gt-accent': '#9a5b13',
          '--gt-modal-scrim': 'rgba(34, 22, 12, 0.46)',
          '--gt-bar-track': '#c9b38c',
          '--gt-tooltip-bg': '#f6ebd4',
          '--gt-shadow-window': '0 12px 28px rgba(42, 27, 15, 0.24)',
          '--gt-shadow-btn': '0 2px 0 rgba(92, 66, 40, 0.28)',
        };

  const darkModeTokenOverrides: Record<string, string> = isLight
    ? {
        '--gt-root-bg': 'rgba(26, 20, 38, 0.28)',
        '--gt-text': '#f6e8d5',
        '--gt-text-muted': '#cab2c4',
        '--gt-window-bg': 'rgba(38, 28, 52, 0.88)',
        '--gt-window-border': '#9d7aa6',
        '--gt-panel-bg': 'rgba(52, 38, 70, 0.78)',
        '--gt-panel-border': '#7c5d88',
        '--gt-panel-selected-bg': 'rgba(130, 74, 108, 0.65)',
        '--gt-well-bg': 'rgba(26, 18, 36, 0.68)',
        '--gt-well-border': '#72557d',
        '--gt-btn-bg': 'rgba(64, 46, 82, 0.88)',
        '--gt-btn-text': '#f6e8d5',
        '--gt-btn-border': '#9a78a4',
        '--gt-btn-gold-bg': '#e57b93',
        '--gt-btn-gold-text': '#1f1320',
        '--gt-btn-active-bg': '#ff8fa3',
        '--gt-btn-active-text': '#1f1320',
        '--gt-accent': '#ff9cb0',
        '--gt-danger': '#fb7185',
        '--gt-success': '#4ade80',
        '--gt-warning': '#fbbf24',
        '--gt-modal-scrim': 'rgba(16, 10, 26, 0.56)',
        '--gt-bar-track': 'rgba(246, 232, 213, 0.16)',
        '--gt-tooltip-bg': 'rgba(36, 26, 48, 0.96)',
        '--gt-shadow-window': '0 14px 32px rgba(8, 5, 16, 0.52), 0 3px 0 rgba(157, 122, 166, 0.28)',
        '--gt-shadow-btn': '0 2px 0 rgba(12, 7, 20, 0.55)',
      }
    : {};

  const presetSpecificRules: string[] = [
    `${scope} {\n${tokenLines.join('\n')}\n  color: var(--gt-text);\n  font-family: var(--gt-font-body);\n  font-weight: var(--gt-fw-body);\n  font-variation-settings: var(--gt-fvs-body);\n  font-size: var(--gt-font-size-base);\n  line-height: var(--gt-line-height);\n  letter-spacing: var(--gt-letter-spacing);\n}`,
    ...(Object.keys(lightModeTokenOverrides).length > 0
      ? [
          `:root[data-ui-theme="light"] ${scope} {\n${Object.entries(lightModeTokenOverrides)
            .map(([k, v]) => `  ${k}: ${v};`)
            .join('\n')}\n}`,
        ]
      : []),
    ...(Object.keys(darkModeTokenOverrides).length > 0
      ? [
          `:root[data-ui-theme="dark"] ${scope} {\n${Object.entries(darkModeTokenOverrides)
            .map(([k, v]) => `  ${k}: ${v};`)
            .join('\n')}\n}`,
        ]
      : []),
    `${scope} .font-rpg-title {\n  font-family: var(--gt-font-title);\n  font-weight: var(--gt-fw-title);\n  font-variation-settings: var(--gt-fvs-title);\n}`,
    `${scope} .font-rpg-num {\n  font-family: var(--gt-font-numeric);\n  font-weight: var(--gt-fw-numeric);\n  font-variation-settings: var(--gt-fvs-numeric);\n  font-variant-numeric: tabular-nums;\n}`,
    `${scope} .rpg-window {\n  background: ${
      isWood
        ? 'repeating-linear-gradient(92deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 9px), linear-gradient(180deg, #3c2719 0%, var(--gt-window-bg) 52%, #22140c 100%)'
        : 'var(--gt-window-bg)'
    };\n  color: var(--gt-text);\n  border-style: solid;\n  border-width: var(--gt-border-w-window);\n  border-color: var(--gt-window-border);\n  border-radius: var(--gt-radius-window);\n  border-image-source: ${isWood || isLight ? 'none' : 'var(--ui-window-frame)'};\n  backdrop-filter: ${isLight ? 'blur(var(--gt-blur)) saturate(1.2)' : 'none'};\n  -webkit-backdrop-filter: ${isLight ? 'blur(var(--gt-blur)) saturate(1.2)' : 'none'};\n  box-shadow: var(--gt-shadow-window);\n}`,
    `${scope} .rpg-panel {\n  background: ${
      isWood
        ? 'linear-gradient(180deg, #4b3425 0%, var(--gt-panel-bg) 100%)'
        : 'var(--gt-panel-bg)'
    };\n  color: var(--gt-text);\n  border-style: solid;\n  border-width: var(--gt-border-w-panel);\n  border-color: var(--gt-panel-border);\n  border-radius: var(--gt-radius-panel);\n  border-image-source: ${isWood || isLight ? 'none' : 'var(--ui-panel-frame)'};\n  backdrop-filter: ${isLight ? 'blur(calc(var(--gt-blur) * 0.7))' : 'none'};\n  -webkit-backdrop-filter: ${isLight ? 'blur(calc(var(--gt-blur) * 0.7))' : 'none'};\n}`,
    `${scope} .rpg-well {\n  background: var(--gt-well-bg);\n  color: var(--gt-text);\n  border-style: solid;\n  border-width: 2px;\n  border-color: var(--gt-well-border);\n  border-radius: var(--gt-radius-well);\n  border-image-source: ${isWood || isLight ? 'none' : 'var(--ui-well-frame)'};\n}`,
    `${scope} .rpg-btn {\n  font-family: var(--gt-font-body);\n  font-weight: var(--gt-fw-body);\n  font-variation-settings: var(--gt-fvs-body);\n  background: ${
      isWood
        ? 'linear-gradient(180deg, #523826 0%, var(--gt-btn-bg) 100%)'
        : 'var(--gt-btn-bg)'
    };\n  color: var(--gt-btn-text);\n  border-style: solid;\n  border-width: var(--gt-border-w-btn);\n  border-color: var(--gt-btn-border);\n  border-radius: var(--gt-radius-btn);\n  border-image-source: ${isWood || isLight ? 'none' : 'var(--ui-btn-normal)'};\n  box-shadow: var(--gt-shadow-btn);\n}`,
    `${scope} .rpg-btn-gold {\n  background: ${
      isWood
        ? 'linear-gradient(180deg, #e8c882 0%, var(--gt-btn-gold-bg) 100%)'
        : isLight
          ? 'linear-gradient(180deg, #ffa0b1 0%, var(--gt-btn-gold-bg) 100%)'
          : 'var(--gt-btn-gold-bg)'
    };\n  color: var(--gt-btn-gold-text);\n  border-color: ${isWood ? '#6e4c2e' : isLight ? '#5f2238' : '#1a1218'};\n  border-image-source: ${isWood || isLight ? 'none' : 'var(--ui-btn-gold)'};\n}`,
    `${scope} .rpg-btn-active {\n  background: var(--gt-btn-active-bg);\n  color: var(--gt-btn-active-text);\n  border-color: ${isWood ? '#f3d89a' : isLight ? '#5f2238' : 'var(--gt-accent)'};\n  border-image-source: ${isWood || isLight ? 'none' : 'var(--ui-btn-active)'};\n}`,
    // Light-mode frame & surface overrides for solid and wood presets
    ...(isWood
      ? [
          `:root[data-ui-theme="light"] ${scope} .rpg-window {\n  background: repeating-linear-gradient(92deg, rgba(138,96,53,0.04) 0px, rgba(138,96,53,0.04) 2px, transparent 2px, transparent 9px), linear-gradient(180deg, #faf1de 0%, var(--gt-window-bg) 52%, #e6d4b0 100%);\n}`,
          `:root[data-ui-theme="light"] ${scope} .rpg-panel {\n  background: linear-gradient(180deg, #f3e6cb 0%, var(--gt-panel-bg) 100%);\n}`,
          `:root[data-ui-theme="light"] ${scope} .rpg-btn {\n  background: linear-gradient(180deg, #f7ecd6 0%, var(--gt-btn-bg) 100%);\n}`,
          `:root[data-ui-theme="light"] ${scope} .rpg-btn-gold {\n  background: linear-gradient(180deg, #e0a64b 0%, var(--gt-btn-gold-bg) 100%);\n  border-color: #8a5a18;\n  color: #fffaf0;\n}`,
          `:root[data-ui-theme="light"] ${scope} .rpg-btn-active {\n  background: linear-gradient(180deg, #ecc06c 0%, var(--gt-btn-active-bg) 100%);\n  border-color: #8a5a18;\n  color: #1f130a;\n}`,
        ]
      : !isLight
        ? [
            `:root[data-ui-theme="light"] ${scope} .rpg-window {\n  border-image-source: var(--ui-window-frame-light);\n  border-image-slice: 8;\n  border-image-repeat: stretch;\n}`,
            `:root[data-ui-theme="light"] ${scope} .rpg-panel {\n  border-image-source: var(--ui-panel-frame-light);\n  border-image-slice: 4;\n  border-image-repeat: stretch;\n}`,
            `:root[data-ui-theme="light"] ${scope} .rpg-well {\n  border-image-source: none;\n}`,
            `:root[data-ui-theme="light"] ${scope} .rpg-btn {\n  border-image-source: var(--ui-btn-normal-light);\n  border-image-slice: 3;\n  border-image-repeat: stretch;\n}`,
            `:root[data-ui-theme="light"] ${scope} .rpg-btn-gold,\n:root[data-ui-theme="light"] ${scope} .rpg-btn-active {\n  border-image-source: var(--ui-btn-gold);\n  border-image-slice: 4 fill;\n  border-image-repeat: stretch;\n  color: #1a1218;\n}`,
          ]
        : [
            `:root[data-ui-theme="dark"] ${scope} .rpg-btn-gold {\n  background: linear-gradient(180deg, #f095a9 0%, var(--gt-btn-gold-bg) 100%);\n  border-color: #c2809b;\n  color: #1f1320;\n}`,
            `:root[data-ui-theme="dark"] ${scope} .rpg-btn-active {\n  border-color: #ffb2c3;\n  color: #1f1320;\n}`,
          ]),
    `${scope} .rpg-bar-track {\n  background: var(--gt-bar-track);\n  border-radius: ${isLight ? '999px' : isWood ? '3px' : '0px'};\n}`,
    `${scope} .hud-bar-hp {\n  background-color: var(--gt-bar-hp);\n  background-image: ${isLight || isWood ? 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.18) 100%)' : 'var(--ui-bar-hp)'};\n  background-size: 100% 100%;\n  image-rendering: pixelated;\n  border-radius: ${isLight ? '999px' : isWood ? '2px' : '0px'};\n}`,
    `${scope} .hud-bar-mp {\n  background-color: var(--gt-bar-mp);\n  background-image: ${isLight || isWood ? 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.18) 100%)' : 'var(--ui-bar-mp)'};\n  background-size: 100% 100%;\n  image-rendering: pixelated;\n  border-radius: ${isLight ? '999px' : isWood ? '2px' : '0px'};\n}`,
    `${scope} .theme-bar-xp {\n  background-color: var(--gt-bar-xp);\n  background-image: linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.06) 45%, rgba(0,0,0,0.22) 100%);\n  border-radius: ${isLight ? '999px' : isWood ? '2px' : '0px'};\n}`,
    `${scope} .theme-menu-header {\n  border-bottom: 1px solid var(--gt-panel-border);\n}`,
    `${scope} .theme-modal-card {\n  background: var(--gt-window-bg);\n  border: var(--gt-border-w-window) solid var(--gt-window-border);\n  border-radius: var(--gt-radius-window);\n  box-shadow: var(--gt-shadow-window);\n  backdrop-filter: ${isLight ? 'blur(var(--gt-blur)) saturate(1.2)' : 'none'};\n}`,
    `${scope} .theme-hud-cluster {\n  background: var(--gt-window-bg);\n  border: var(--gt-border-w-panel) solid var(--gt-window-border);\n  border-radius: var(--gt-radius-panel);\n  backdrop-filter: ${isLight ? 'blur(var(--gt-blur))' : 'none'};\n}`,
    `${scope} .theme-input {\n  background: var(--gt-well-bg);\n  color: var(--gt-text);\n  border: 2px solid var(--gt-well-border);\n  border-radius: var(--gt-radius-well);\n  font-family: var(--gt-font-body);\n}`,
    `${scope} .theme-slider {\n  accent-color: var(--gt-accent);\n}`,
    `${scope} .theme-tooltip {\n  background: var(--gt-tooltip-bg);\n  color: var(--gt-text);\n  border: 2px solid var(--gt-panel-border);\n  border-radius: var(--gt-radius-panel);\n}`,
  ];

  // Emit DevTools element-level overrides
  const overrideRules: string[] = [];
  for (const [elId, props] of Object.entries(config.elementRules ?? {})) {
    const target = THEME_ELEMENT_BY_ID[elId];
    if (!target) continue;
    const decls = Object.entries(props)
      .filter(([, decl]) => decl && decl.enabled && decl.value.trim().length > 0)
      .map(([prop, decl]) => `  ${prop}: ${decl.value.trim()};`);
    if (decls.length === 0) continue;
    const fullSel = target.selector ? `${scope} ${target.selector}` : scope;
    overrideRules.push(`${fullSel} {\n${decls.join('\n')}\n}`);
  }

  // Emit safely prefixed raw CSS
  const scopedRaw = scopeCustomCss(config.customCss ?? '', scope);

  return [
    ...presetSpecificRules,
    ...overrideRules,
    scopedRaw,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function exportThemeCssString(config: GameThemeConfig): string {
  return compileScopedThemeCss(config, 'data-game-theme-scope');
}

export function countThemeOverrides(config: GameThemeConfig): number {
  let count = Object.keys(config.tokens ?? {}).length;
  for (const props of Object.values(config.elementRules ?? {})) {
    for (const decl of Object.values(props)) {
      if (decl?.enabled && decl.value.trim().length > 0) count++;
    }
  }
  if (config.customCss && config.customCss.trim().length > 0) count++;
  return count;
}
