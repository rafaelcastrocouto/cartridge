/**
 * Layered character customization schema, defaults, palette tinting,
 * and offscreen canvas compositor shared between Char Mode (editor)
 * and player-facing Character Creator / runtime gameplay rendering.
 *
 * All config & saved appearance structures are strictly JSON-serializable.
 * Offscreen canvases live strictly in transient module caches.
 */

export type CharLayerCategory =
  | 'body'
  | 'eyes'
  | 'mouth'
  | 'hair_back'
  | 'hair_front'
  | 'outfit'
  | 'hat'
  | 'glasses'
  | 'accessory';

export type CharTintMode = 'outline_safe' | 'multiply';

export interface CharPaletteDef {
  id: string;
  label: string;
  colors: string[];
}

export interface CharPartOption {
  id: string;
  label: string;
  spriteKey: string;
  backSpriteKey?: string;
  expressionSprites?: Record<string, string>;
  tintableOverride?: boolean;
  offsetX?: number;
  offsetY?: number;
}

export interface CharLayerSlot {
  id: string;
  label: string;
  category: CharLayerCategory;
  zIndex: number;
  required: boolean;
  visible: boolean;
  locked: boolean;
  tintable: boolean;
  tintMode: CharTintMode;
  paletteId?: string;
  defaultOptionId?: string;
  defaultTint?: string;
  offsetX: number;
  offsetY: number;
  randomize: boolean;
  options: CharPartOption[];
}

export interface CharPreset {
  id: string;
  name: string;
  selections: Record<string, string>;
  tints: Record<string, string>;
}

export interface CharacterRigDef {
  id: string;
  name: string;
  baseWidth: number;
  baseHeight: number;
  defaultExpressions: string[];
  slots: CharLayerSlot[];
  presets: CharPreset[];
}

export interface CharacterCreatorConfig {
  version: 1;
  enabled: boolean;
  defaultRigId: string;
  screenTitle: string;
  screenSubtitle?: string;
  confirmLabel: string;
  allowNameInput: boolean;
  defaultName: string;
  maxNameLength: number;
  showRandomize: boolean;
  palettes: CharPaletteDef[];
  rigs: CharacterRigDef[];
}

export interface SavedCharacterAppearance {
  rigId: string;
  name: string;
  selections: Record<string, string>;
  tints: Record<string, string>;
}

export const CHAR_LAYER_CATEGORY_META: Record<
  CharLayerCategory,
  { label: string; defaultZ: number; shortLabel: string }
> = {
  hair_back: { label: 'Hair Back', shortLabel: 'Back', defaultZ: 10 },
  body: { label: 'Body & Skin', shortLabel: 'Body', defaultZ: 20 },
  eyes: { label: 'Eyes', shortLabel: 'Eyes', defaultZ: 30 },
  mouth: { label: 'Mouth', shortLabel: 'Mouth', defaultZ: 35 },
  outfit: { label: 'Outfit', shortLabel: 'Outfit', defaultZ: 40 },
  hair_front: { label: 'Hair Front', shortLabel: 'Hair', defaultZ: 50 },
  glasses: { label: 'Glasses', shortLabel: 'Glasses', defaultZ: 60 },
  hat: { label: 'Hat', shortLabel: 'Hat', defaultZ: 70 },
  accessory: { label: 'Accessory', shortLabel: 'Acc', defaultZ: 80 },
};

export const CHAR_LAYER_CATEGORIES: CharLayerCategory[] = [
  'body',
  'eyes',
  'mouth',
  'hair_front',
  'hair_back',
  'outfit',
  'glasses',
  'hat',
  'accessory',
];

export const DEFAULT_CHAR_PALETTES: CharPaletteDef[] = [
  {
    id: 'skin',
    label: 'Skin Tones',
    colors: ['#ffe7d1', '#ffd3b0', '#f0b88f', '#d69368', '#b06d46', '#824b31', '#f7dce8', '#d9f0df'],
  },
  {
    id: 'hair',
    label: 'Hair Colors',
    colors: [
      '#4a3228',
      '#7a4b32',
      '#c98247',
      '#f2c96b',
      '#e05a6d',
      '#f5a3be',
      '#4a90d9',
      '#68c7b8',
      '#8f6bd9',
      '#f0eef2',
      '#32384a',
      '#6ab04c',
    ],
  },
  {
    id: 'eyes',
    label: 'Eye Colors',
    colors: ['#2f2438', '#5c3c28', '#2f6ea8', '#3c8f6e', '#9c5ac4', '#c94f6d', '#c98e2b', '#4d6580'],
  },
  {
    id: 'accent',
    label: 'Accent Colors',
    colors: ['#ff8da1', '#ffd859', '#6ed4c2', '#7db8f5', '#c19bf5', '#ffa96e', '#fff7e8', '#4c324a'],
  },
];

export function cloneCharacterCreatorConfig(
  config: CharacterCreatorConfig
): CharacterCreatorConfig {
  return JSON.parse(JSON.stringify(config)) as CharacterCreatorConfig;
}

export function createDefaultCharacterCreatorConfig(): CharacterCreatorConfig {
  return {
    version: 1,
    enabled: true,
    defaultRigId: 'rig_hero',
    screenTitle: 'Create Character',
    screenSubtitle: 'Pick your look and step into the world.',
    confirmLabel: 'Start',
    allowNameInput: true,
    defaultName: 'Player',
    maxNameLength: 14,
    showRandomize: true,
    palettes: DEFAULT_CHAR_PALETTES.map((p) => ({ ...p, colors: [...p.colors] })),
    rigs: [
      {
        id: 'rig_hero',
        name: 'Starter Character',
        baseWidth: 48,
        baseHeight: 64,
        defaultExpressions: ['neutral', 'blink', 'happy', 'surprised', 'sleepy'],
        slots: [
          {
            id: 'slot_body',
            label: 'Body',
            category: 'body',
            zIndex: 20,
            required: true,
            visible: true,
            locked: false,
            tintable: true,
            tintMode: 'outline_safe',
            paletteId: 'skin',
            defaultTint: '#ffd3b0',
            offsetX: 0,
            offsetY: 0,
            randomize: true,
            options: [],
          },
          {
            id: 'slot_eyes',
            label: 'Eyes',
            category: 'eyes',
            zIndex: 30,
            required: false,
            visible: true,
            locked: false,
            tintable: true,
            tintMode: 'outline_safe',
            paletteId: 'eyes',
            defaultTint: '#2f2438',
            offsetX: 0,
            offsetY: 0,
            randomize: true,
            options: [],
          },
          {
            id: 'slot_mouth',
            label: 'Mouth',
            category: 'mouth',
            zIndex: 35,
            required: false,
            visible: true,
            locked: false,
            tintable: false,
            tintMode: 'outline_safe',
            offsetX: 0,
            offsetY: 0,
            randomize: true,
            options: [],
          },
          {
            id: 'slot_hair',
            label: 'Hair',
            category: 'hair_front',
            zIndex: 50,
            required: false,
            visible: true,
            locked: false,
            tintable: true,
            tintMode: 'outline_safe',
            paletteId: 'hair',
            defaultTint: '#c98247',
            offsetX: 0,
            offsetY: 0,
            randomize: true,
            options: [],
          },
          {
            id: 'slot_glasses',
            label: 'Glasses',
            category: 'glasses',
            zIndex: 60,
            required: false,
            visible: true,
            locked: false,
            tintable: false,
            tintMode: 'outline_safe',
            offsetX: 0,
            offsetY: 0,
            randomize: false,
            options: [],
          },
          {
            id: 'slot_hat',
            label: 'Hat',
            category: 'hat',
            zIndex: 70,
            required: false,
            visible: true,
            locked: false,
            tintable: false,
            tintMode: 'outline_safe',
            offsetX: 0,
            offsetY: 0,
            randomize: false,
            options: [],
          },
          {
            id: 'slot_acc',
            label: 'Accessory',
            category: 'accessory',
            zIndex: 80,
            required: false,
            visible: true,
            locked: false,
            tintable: false,
            tintMode: 'outline_safe',
            offsetX: 0,
            offsetY: 0,
            randomize: false,
            options: [],
          },
        ],
        presets: [],
      },
    ],
  };
}

export function normalizeCharacterCreatorConfig(
  raw: CharacterCreatorConfig | undefined | null
): CharacterCreatorConfig {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.rigs) || raw.rigs.length === 0) {
    return createDefaultCharacterCreatorConfig();
  }
  const cloned = cloneCharacterCreatorConfig(raw);
  if (!Array.isArray(cloned.palettes) || cloned.palettes.length === 0) {
    cloned.palettes = DEFAULT_CHAR_PALETTES.map((p) => ({ ...p, colors: [...p.colors] }));
  }
  if (!cloned.defaultRigId || !cloned.rigs.some((r) => r.id === cloned.defaultRigId)) {
    cloned.defaultRigId = cloned.rigs[0].id;
  }
  cloned.version = 1;
  cloned.enabled = cloned.enabled !== false;
  cloned.screenTitle = cloned.screenTitle?.trim() || 'Create Character';
  cloned.confirmLabel = cloned.confirmLabel?.trim() || 'Start';
  cloned.defaultName = cloned.defaultName?.trim() || 'Player';
  cloned.maxNameLength = Math.max(4, Math.min(28, Number(cloned.maxNameLength) || 14));
  cloned.allowNameInput = cloned.allowNameInput !== false;
  cloned.showRandomize = cloned.showRandomize !== false;
  for (const rig of cloned.rigs) {
    rig.baseWidth = Math.max(16, Math.min(256, Number(rig.baseWidth) || 48));
    rig.baseHeight = Math.max(16, Math.min(256, Number(rig.baseHeight) || 64));
    rig.slots = Array.isArray(rig.slots) ? rig.slots : [];
    rig.presets = Array.isArray(rig.presets) ? rig.presets : [];
    rig.defaultExpressions = Array.isArray(rig.defaultExpressions) && rig.defaultExpressions.length > 0
      ? rig.defaultExpressions
      : ['neutral', 'blink', 'happy'];
  }
  return cloned;
}

export function getRigById(
  config: CharacterCreatorConfig | undefined | null,
  rigId?: string
): CharacterRigDef | null {
  if (!config?.rigs?.length) return null;
  if (rigId) {
    const found = config.rigs.find((r) => r.id === rigId);
    if (found) return found;
  }
  return config.rigs.find((r) => r.id === config.defaultRigId) ?? config.rigs[0];
}

export function createDefaultAppearance(
  config: CharacterCreatorConfig,
  rigId?: string
): SavedCharacterAppearance {
  const rig = getRigById(config, rigId);
  if (!rig) {
    return { rigId: '', name: config.defaultName || 'Player', selections: {}, tints: {} };
  }
  const selections: Record<string, string> = {};
  const tints: Record<string, string> = {};
  for (const slot of rig.slots) {
    const defOpt =
      slot.options.find((o) => o.id === slot.defaultOptionId) ??
      (slot.required ? slot.options[0] : undefined);
    if (defOpt) {
      selections[slot.id] = defOpt.id;
    }
    const palette = config.palettes.find((p) => p.id === slot.paletteId);
    if (slot.tintable) {
      tints[slot.id] = slot.defaultTint || palette?.colors[0] || '#ffffff';
    }
  }
  return {
    rigId: rig.id,
    name: config.defaultName || 'Player',
    selections,
    tints,
  };
}

export function randomizeAppearance(
  config: CharacterCreatorConfig,
  current: SavedCharacterAppearance
): SavedCharacterAppearance {
  const rig = getRigById(config, current.rigId);
  if (!rig) return current;
  const selections: Record<string, string> = { ...current.selections };
  const tints: Record<string, string> = { ...current.tints };

  for (const slot of rig.slots) {
    if (!slot.randomize || slot.locked || slot.options.length === 0) continue;
    const pickNoneChance = slot.required ? 0 : 0.35;
    if (Math.random() < pickNoneChance) {
      delete selections[slot.id];
    } else {
      const idx = Math.floor(Math.random() * slot.options.length);
      selections[slot.id] = slot.options[idx].id;
    }
    if (slot.tintable && slot.paletteId) {
      const palette = config.palettes.find((p) => p.id === slot.paletteId);
      if (palette && palette.colors.length > 0) {
        const cIdx = Math.floor(Math.random() * palette.colors.length);
        tints[slot.id] = palette.colors[cIdx];
      }
    }
  }

  return {
    ...current,
    rigId: rig.id,
    selections,
    tints,
  };
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const cleaned = hex.trim().replace('#', '');
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16),
      parseInt(cleaned[1] + cleaned[1], 16),
      parseInt(cleaned[2] + cleaned[2], 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    return [
      parseInt(cleaned.slice(0, 2), 16),
      parseInt(cleaned.slice(2, 4), 16),
      parseInt(cleaned.slice(4, 6), 16),
    ];
  }
  return null;
}

/**
 * Applies tinting to a sprite onto a scratch canvas while preserving dark pixel
 * outlines (`outline_safe`) and eye-white highlights so 16-bit sprites stay crisp.
 */
function tintSpriteToCanvas(
  img: CanvasImageSource,
  w: number,
  h: number,
  hexColor: string,
  mode: CharTintMode
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const rgb = parseHexRgb(hexColor);
  if (!rgb) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const [tr, tg, tb] = rgb;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    if (mode === 'multiply') {
      d[i] = Math.round((r * tr) / 255);
      d[i + 1] = Math.round((g * tg) / 255);
      d[i + 2] = Math.round((b * tb) / 255);
      continue;
    }

    // outline_safe: keep dark outlines intact and preserve neutral high-value whites/highlights
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Preserve dark pixel outlines
    if (lum <= 0.24) continue;
    // Preserve pure/near-pure eye whites & specular glints (very bright, near-zero saturation)
    if (lum >= 0.94 && sat <= 0.08) continue;

    // Smooth luminance-preserving ramp centered around neutral bright base (~0.84)
    const shade = Math.min(1.18, Math.max(0.32, lum / 0.84));
    d[i] = Math.min(255, Math.max(0, Math.round(tr * shade)));
    d[i + 1] = Math.min(255, Math.max(0, Math.round(tg * shade)));
    d[i + 2] = Math.min(255, Math.max(0, Math.round(tb * shade)));
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export interface SpriteLookupFn {
  (key: string): HTMLCanvasElement | HTMLImageElement | null | undefined;
}

const MAX_CACHE_ENTRIES = 120;
const COMPOSITE_CANVAS_CACHE = new Map<string, HTMLCanvasElement>();
const COMPOSITE_DATAURL_CACHE = new Map<string, string>();

export function clearCharacterCompositorCache(): void {
  COMPOSITE_CANVAS_CACHE.clear();
  COMPOSITE_DATAURL_CACHE.clear();
}

export function getAppearanceCacheKey(
  rig: CharacterRigDef,
  appearance: SavedCharacterAppearance,
  expression?: string,
  spriteRevision = 0
): string {
  const sortedSlots = [...rig.slots].sort((a, b) => a.zIndex - b.zIndex);
  const parts = sortedSlots
    .filter((s) => s.visible)
    .map((s) => `${s.id}:${appearance.selections[s.id] ?? ''}:${appearance.tints[s.id] ?? ''}:${s.offsetX},${s.offsetY}:${s.tintMode}`)
    .join('|');
  return `${rig.id}#${rig.baseWidth}x${rig.baseHeight}#${expression ?? 'neutral'}#r${spriteRevision}#${parts}`;
}

/**
 * Composites all visible character layers (with optional back-hair behind body
 * and outline-safe palette tinting) onto a cached offscreen canvas.
 */
export function compositeCharacterCanvas(
  config: CharacterCreatorConfig,
  appearance: SavedCharacterAppearance,
  lookupSprite: SpriteLookupFn,
  options?: { expression?: string; spriteRevision?: number; forceFresh?: boolean }
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const rig = getRigById(config, appearance.rigId);
  if (!rig) return null;

  const key = getAppearanceCacheKey(rig, appearance, options?.expression, options?.spriteRevision ?? 0);
  if (!options?.forceFresh) {
    const cached = COMPOSITE_CANVAS_CACHE.get(key);
    if (cached) return cached;
  }

  const w = Math.max(16, rig.baseWidth);
  const h = Math.max(16, rig.baseHeight);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  const visibleSlots = [...rig.slots]
    .filter((s) => s.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const drawLayer = (
    spriteKey: string | undefined,
    slot: CharLayerSlot,
    part: CharPartOption
  ) => {
    if (!spriteKey) return;
    const rawSprite = lookupSprite(spriteKey);
    if (!rawSprite) return;
    const sw =
      rawSprite instanceof HTMLCanvasElement
        ? rawSprite.width
        : rawSprite.naturalWidth || rawSprite.width || w;
    const sh =
      rawSprite instanceof HTMLCanvasElement
        ? rawSprite.height
        : rawSprite.naturalHeight || rawSprite.height || h;
    if (sw <= 0 || sh <= 0) return;

    const dx = Math.round((w - sw) / 2 + (slot.offsetX || 0) + (part.offsetX || 0));
    const dy = Math.round(h - sh + (slot.offsetY || 0) + (part.offsetY || 0));

    const shouldTint = part.tintableOverride !== undefined ? part.tintableOverride : slot.tintable;
    const tintHex = appearance.tints[slot.id] || slot.defaultTint || '';
    if (shouldTint && tintHex && tintHex.toLowerCase() !== '#ffffff') {
      const tinted = tintSpriteToCanvas(rawSprite, sw, sh, tintHex, slot.tintMode || 'outline_safe');
      if (tinted) {
        ctx.drawImage(tinted, dx, dy);
        return;
      }
    }
    ctx.drawImage(rawSprite, dx, dy, sw, sh);
  };

  // First pass: draw any `backSpriteKey` belonging to front-layer options (e.g. twin-tails / long hair back)
  for (const slot of visibleSlots) {
    const optId = appearance.selections[slot.id] ?? slot.defaultOptionId;
    if (!optId) continue;
    const part = slot.options.find((o) => o.id === optId);
    if (!part?.backSpriteKey) continue;
    drawLayer(part.backSpriteKey, slot, part);
  }

  // Second pass: draw main sprites strictly in zIndex order
  const expr = options?.expression;
  for (const slot of visibleSlots) {
    const optId = appearance.selections[slot.id] ?? slot.defaultOptionId;
    if (!optId) continue;
    const part = slot.options.find((o) => o.id === optId);
    if (!part) continue;
    const exprKey = expr && part.expressionSprites?.[expr] ? part.expressionSprites[expr] : undefined;
    drawLayer(exprKey ?? part.spriteKey, slot, part);
  }

  if (!options?.forceFresh) {
    if (COMPOSITE_CANVAS_CACHE.size >= MAX_CACHE_ENTRIES) {
      const firstKey = COMPOSITE_CANVAS_CACHE.keys().next().value;
      if (firstKey) {
        COMPOSITE_CANVAS_CACHE.delete(firstKey);
        COMPOSITE_DATAURL_CACHE.delete(firstKey);
      }
    }
    COMPOSITE_CANVAS_CACHE.set(key, canvas);
  }
  return canvas;
}

export function getCompositedCharacterDataUrl(
  config: CharacterCreatorConfig,
  appearance: SavedCharacterAppearance,
  lookupSprite: SpriteLookupFn,
  options?: { expression?: string; spriteRevision?: number; forceFresh?: boolean }
): string {
  const rig = getRigById(config, appearance.rigId);
  if (!rig) return '';
  const key = getAppearanceCacheKey(rig, appearance, options?.expression, options?.spriteRevision ?? 0);
  if (!options?.forceFresh) {
    const cachedUrl = COMPOSITE_DATAURL_CACHE.get(key);
    if (cachedUrl) return cachedUrl;
  }
  const canvas = compositeCharacterCanvas(config, appearance, lookupSprite, options);
  if (!canvas) return '';
  const url = canvas.toDataURL('image/png');
  if (!options?.forceFresh) {
    COMPOSITE_DATAURL_CACHE.set(key, url);
  }
  return url;
}
