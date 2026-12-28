import {
  extractSpriteSheetEntries,
  normalizeSpriteCategory,
  type SpriteCollectionManifest,
  type SpriteSheetEntry,
} from '../../app/atlas';
import {
  CELL_SIZE,
  cloneGameData,
  DEFAULT_GAME_DATA,
  encodeCustomLayerTilesToAscii,
  encodeGameProps,
  getCreepBaseTemplate,
  getGameObstacles,
  getGamePaths,
  getMinionBaseTemplate,
  HERO_CONFIGS,
  GAME_DATA,
  AudioSample,
  ControlBindings,
  CustomUnitDef,
  GameData,
  EditorLayerSettings,
  FrameAnimationLibrary,
  MirrorAxis,
  Path,
  GameSoundtrack,
  TerrainTileLayerSettings,
  UnitOverride,
  UnitStats,
  resolveHeroConfigsFromGameData,
  syncClosedRegionFlags,
} from '../../app/constants';
import { cloneFrameAnimationLibrary } from '../../app/frameAnimations';
import { cloneGameActionRules, ActionRule } from '../../app/gameActions';
import { cloneGameScripts, packScriptsZipDataUrlSync } from '../../app/gameScriptsZip';
import { cloneParticleEmitter, type ParticleEmitterConfig } from '../../app/particles';
import { HeroId, Obstacle, ShopItem } from '../../app/types';
import { extractGameUiFlow, UiFlowGraph } from '../../app/uiFlow';
import { exportSpriteCollectionSheetSync } from './paint/utils';

export type EditorToolId =
  | 'select'
  | 'brush'
  | 'fill'
  | 'eyedropper'
  | 'eraser'
  | 'addPoint'
  | 'erasePath'
  | 'erasePoint'
  | 'add'
  | 'spawn';
export type UnitTab = 'props' | 'items' | 'buildings' | 'neutrals' | 'heroes' | 'minions';
export type PaletteKind = 'terrain' | 'prop' | 'item' | 'building' | 'neutral' | 'hero' | 'minion';
export type LayerKey = 'terrain' | 'terrainLane' | 'lane' | 'obstacles' | 'buildings' | 'camps';
export type ObjectLayerKey = 'props' | 'items' | 'heroes' | 'minions' | 'neutrals' | 'buildings';
export type EditorLayerMode = 'tiles' | 'path' | 'objects';
export type EditorMode =
  | 'image'
  | 'atlas'
  | 'frame'
  | 'tiles'
  | 'paths'
  | 'objects'
  | 'actions'
  | 'sample'
  | 'midi'
  | 'ui'
  | 'script';
export type EditorPanel = 'openGame' | 'saveGame' | 'gameSettings' | null;

export type ActionPickTarget =
  | {
      ruleId: string;
      scope: 'trigger' | 'condition' | 'action';
      itemId: string;
      kind: 'pathPoint' | 'unit' | 'closedPath';
    }
  | null;

export function mirrorWorldPoint(
  x: number,
  y: number,
  worldWidth: number,
  worldHeight: number,
  axis: MirrorAxis = 'diagonal_point'
): { x: number; y: number } {
  const safeW = Math.max(1, worldWidth);
  const safeH = Math.max(1, worldHeight);
  let mx = x;
  let my = y;
  if (axis === 'vertical') {
    mx = safeW - x;
    my = y;
  } else if (axis === 'horizontal') {
    mx = x;
    my = safeH - y;
  } else if (axis === 'diagonal_tl_br') {
    mx = (y / safeH) * safeW;
    my = (x / safeW) * safeH;
  } else if (axis === 'diagonal_tr_bl') {
    mx = ((safeH - y) / safeH) * safeW;
    my = ((safeW - x) / safeW) * safeH;
  } else {
    mx = safeW - x;
    my = safeH - y;
  }
  return {
    x: Math.max(0, Math.min(safeW, Math.round(mx))),
    y: Math.max(0, Math.min(safeH, Math.round(my))),
  };
}

export function mirrorGridCell(
  col: number,
  row: number,
  cols: number,
  rows: number,
  axis: MirrorAxis = 'diagonal_point'
): { col: number; row: number } {
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  let mc = col;
  let mr = row;
  if (axis === 'vertical') {
    mc = safeCols - 1 - col;
    mr = row;
  } else if (axis === 'horizontal') {
    mc = col;
    mr = safeRows - 1 - row;
  } else if (axis === 'diagonal_tl_br') {
    if (safeCols === safeRows) {
      mc = row;
      mr = col;
    } else {
      mc = Math.floor(((row + 0.5) / safeRows) * safeCols);
      mr = Math.floor(((col + 0.5) / safeCols) * safeRows);
    }
  } else if (axis === 'diagonal_tr_bl') {
    if (safeCols === safeRows) {
      mc = safeRows - 1 - row;
      mr = safeCols - 1 - col;
    } else {
      mc = Math.floor(((safeRows - 0.5 - row) / safeRows) * safeCols);
      mr = Math.floor(((safeCols - 0.5 - col) / safeCols) * safeRows);
    }
  } else {
    mc = safeCols - 1 - col;
    mr = safeRows - 1 - row;
  }
  return {
    col: Math.max(0, Math.min(safeCols - 1, mc)),
    row: Math.max(0, Math.min(safeRows - 1, mr)),
  };
}

export function getMirrorGuideLines(
  width: number,
  height: number,
  axis: MirrorAxis = 'diagonal_point'
): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  if (axis === 'vertical') {
    return [{ x1: width / 2, y1: 0, x2: width / 2, y2: height }];
  }
  if (axis === 'horizontal') {
    return [{ x1: 0, y1: height / 2, x2: width, y2: height / 2 }];
  }
  if (axis === 'diagonal_tl_br') {
    return [{ x1: 0, y1: 0, x2: width, y2: height }];
  }
  if (axis === 'diagonal_tr_bl') {
    return [{ x1: width, y1: 0, x2: 0, y2: height }];
  }
  return [
    { x1: 0, y1: 0, x2: width, y2: height },
    { x1: width, y1: 0, x2: 0, y2: height },
  ];
}

export function getMirrorAxisLabel(axis: MirrorAxis = 'diagonal_point'): string {
  switch (axis) {
    case 'vertical':
      return 'Vertical mirror';
    case 'horizontal':
      return 'Horizontal mirror';
    case 'diagonal_tl_br':
      return 'Diagonal (\\) mirror';
    case 'diagonal_tr_bl':
      return 'Diagonal (/) mirror';
    default:
      return 'Diagonal 180° mirror';
  }
}

export interface ImageSpriteLayer {
  id: string;
  name?: string;
  spriteKey: string;
  visible: boolean;
  opacity: number;
}

export const DEFAULT_OBJECT_LAYERS_VISIBLE: Record<ObjectLayerKey, boolean> = {
  props: true,
  items: true,
  heroes: true,
  minions: true,
  neutrals: true,
  buildings: true,
};

export interface PaletteItem {
  id: string;
  label: string;
  spriteKey: string;
  group?: 'grass' | 'stone';
  paletteKind: PaletteKind;
  unitTab?: UnitTab;
  kindHint: string;
  defaultRadius: number;
  drawSize: number;
  defaultSize?: number;
  defaultBlocksPathfinding?: boolean;
  isShopItem?: boolean;
  previewColor: string;
  team?: 'blue' | 'red';
}

export interface PlacedMapItem {
  id: string;
  itemId: string;
  label: string;
  kindHint: string;
  paletteKind: Exclude<PaletteKind, 'terrain'>;
  spriteKey: string;
  x: number;
  y: number;
  radius: number;
  drawSize: number;
  color: string;
  team?: 'blue' | 'red';
  blocksPathfinding: boolean;
  particleEmitter?: ParticleEmitterConfig;
}

export interface SelectedEntity {
  id?: string;
  itemId?: string;
  source?:
    | 'placed'
    | 'obstacle'
    | 'building'
    | 'camp'
    | 'structure'
    | 'tile'
    | 'palette'
    | 'path'
    | 'pathPoint'
    | 'none';
  title: string;
  kind: string;
  behavior: string;
  x: number;
  y: number;
  radius: number;
  team?: string;
  blocksPathfinding?: boolean;
  spriteKey?: string;
}

export interface SelectionDrag {
  x: number;
  y: number;
  col: number;
  row: number;
}

export interface EditorSnapshot {
  paintedTiles: Record<string, string>;
  customLayerTiles: Record<string, string[]>;
  placedItems: PlacedMapItem[];
  removedObstacleIndices: number[];
  removedBuildingIndices: number[];
  removedStructureIds: string[];
  removedCampIds: string[];
}

export interface ObjectOverride {
  label: string;
  radius: number;
  drawSize: number;
  spriteKey?: string;
  stats?: UnitStats;
  particleEmitter?: ParticleEmitterConfig;
}

export const EDITOR_MAP_STORAGE_KEY = 'cartridge_editor_map_v1';

export const TERRAIN_ITEMS: PaletteItem[] = [
  { id: 'grass0', label: 'Meadow', spriteKey: 'grass0', group: 'grass', paletteKind: 'terrain', kindHint: 'Grass Tile', defaultRadius: 24, drawSize: CELL_SIZE, previewColor: '#567e2c' },
  { id: 'grass1', label: 'Clover', spriteKey: 'grass1', group: 'grass', paletteKind: 'terrain', kindHint: 'Grass Tile', defaultRadius: 24, drawSize: CELL_SIZE, previewColor: '#4c7325' },
  { id: 'grass2', label: 'Wild', spriteKey: 'grass2', group: 'grass', paletteKind: 'terrain', kindHint: 'Grass Tile', defaultRadius: 24, drawSize: CELL_SIZE, previewColor: '#618b33' },

  { id: 'stone0', label: 'Stone A', spriteKey: 'stone0', group: 'stone', paletteKind: 'terrain', kindHint: 'Stone Tile', defaultRadius: 24, drawSize: CELL_SIZE, previewColor: '#8d7d63' },
  { id: 'stone1', label: 'Stone B', spriteKey: 'stone1', group: 'stone', paletteKind: 'terrain', kindHint: 'Stone Tile', defaultRadius: 24, drawSize: CELL_SIZE, previewColor: '#78694c' },
];

export const GROUND_PROP_IDS = new Set(['debrisLeaves', 'debrisFlowers', 'debrisStones']);

export const PROP_ITEMS: PaletteItem[] = [
  { id: 'roTree', label: 'Oak Tree', spriteKey: 'roTree', paletteKind: 'prop', unitTab: 'props', kindHint: 'Forest Prop', defaultRadius: 24, drawSize: 72, defaultBlocksPathfinding: true, previewColor: '#315d29' },
  { id: 'roCypress', label: 'Cypress', spriteKey: 'roCypress', paletteKind: 'prop', unitTab: 'props', kindHint: 'Forest Prop', defaultRadius: 22, drawSize: 76, defaultBlocksPathfinding: true, previewColor: '#294c24' },
  { id: 'roPine', label: 'Alpine Pine', spriteKey: 'roPine', paletteKind: 'prop', unitTab: 'props', kindHint: 'Forest Prop', defaultRadius: 24, drawSize: 72, defaultBlocksPathfinding: true, previewColor: '#254328' },
  { id: 'roBoulder', label: 'Boulder', spriteKey: 'roBoulder', paletteKind: 'prop', unitTab: 'props', kindHint: 'Rock Prop', defaultRadius: 22, drawSize: 56, defaultBlocksPathfinding: true, previewColor: '#828791' },
  { id: 'roRuin', label: 'Temple Ruin', spriteKey: 'roRuin', paletteKind: 'prop', unitTab: 'props', kindHint: 'Ruin Prop', defaultRadius: 26, drawSize: 66, defaultBlocksPathfinding: true, previewColor: '#a69a87' },
  { id: 'roBrokenPillar', label: 'Pillar', spriteKey: 'roBrokenPillar', paletteKind: 'prop', unitTab: 'props', kindHint: 'Ruin Prop', defaultRadius: 22, drawSize: 54, defaultBlocksPathfinding: true, previewColor: '#b7ab98' },
  { id: 'roStump', label: 'Stump', spriteKey: 'roStump', paletteKind: 'prop', unitTab: 'props', kindHint: 'Forest Prop', defaultRadius: 17, drawSize: 46, defaultBlocksPathfinding: true, previewColor: '#7a5738' },
  { id: 'roBush', label: 'Bush', spriteKey: 'roBush', paletteKind: 'prop', unitTab: 'props', kindHint: 'Foliage Prop', defaultRadius: 17, drawSize: 48, defaultBlocksPathfinding: true, previewColor: '#48742f' },
  { id: 'debrisLeaves', label: 'Leaves', spriteKey: 'debrisLeaves', paletteKind: 'prop', unitTab: 'props', kindHint: 'Ground Prop', defaultRadius: 14, drawSize: 28, defaultSize: 19, defaultBlocksPathfinding: false, previewColor: '#6f8e3b' },
  { id: 'debrisFlowers', label: 'Flowers', spriteKey: 'debrisFlowers', paletteKind: 'prop', unitTab: 'props', kindHint: 'Ground Prop', defaultRadius: 14, drawSize: 28, defaultSize: 20, defaultBlocksPathfinding: false, previewColor: '#e6c86b' },
  { id: 'debrisStones', label: 'Pebbles', spriteKey: 'debrisStones', paletteKind: 'prop', unitTab: 'props', kindHint: 'Ground Prop', defaultRadius: 14, drawSize: 28, defaultSize: 22, defaultBlocksPathfinding: false, previewColor: '#9f9482' },
];

export const UNIT_ITEMS: PaletteItem[] = [
  // Buildings
  { id: 'fountainblue', label: 'Blue Base', spriteKey: 'fountainblue', paletteKind: 'building', unitTab: 'buildings', team: 'blue', kindHint: 'Citadel Fountain', defaultRadius: 150, drawSize: 168, previewColor: '#4b88c9' },
  { id: 'fountainred', label: 'Red Base', spriteKey: 'fountainred', paletteKind: 'building', unitTab: 'buildings', team: 'red', kindHint: 'Citadel Fountain', defaultRadius: 150, drawSize: 168, previewColor: '#c94b4b' },
  { id: 'towerblue', label: 'Blue Tower', spriteKey: 'towerblue', paletteKind: 'building', unitTab: 'buildings', team: 'blue', kindHint: 'Lane Tower', defaultRadius: 32, drawSize: 120, previewColor: '#60a5fa' },
  { id: 'towerred', label: 'Red Tower', spriteKey: 'towerred', paletteKind: 'building', unitTab: 'buildings', team: 'red', kindHint: 'Lane Tower', defaultRadius: 32, drawSize: 120, previewColor: '#f87171' },
  { id: 'forgeblue', label: 'Blue Forge', spriteKey: 'forgeblue', paletteKind: 'building', unitTab: 'buildings', team: 'blue', kindHint: 'Item Forge', defaultRadius: 34, drawSize: 88, previewColor: '#93c5fd' },
  { id: 'forgered', label: 'Red Forge', spriteKey: 'forgered', paletteKind: 'building', unitTab: 'buildings', team: 'red', kindHint: 'Item Forge', defaultRadius: 34, drawSize: 88, previewColor: '#fca5a5' },
  { id: 'goldMine', label: 'Gold Mine', spriteKey: 'goldMine', paletteKind: 'building', unitTab: 'buildings', kindHint: 'Neutral Objective', defaultRadius: 36, drawSize: 102, previewColor: '#fbbf24' },
  { id: 'buildingWatchtower', label: 'Watchtower', spriteKey: 'buildingWatchtower', paletteKind: 'building', unitTab: 'buildings', kindHint: 'Landmark Building', defaultRadius: 28, drawSize: 96, previewColor: '#b8945e' },

  // Neutrals
  { id: 'creep_wolf', label: 'Forest Wolf', spriteKey: 'creep_wolf', paletteKind: 'neutral', unitTab: 'neutrals', kindHint: 'Neutral Camp', defaultRadius: 22, drawSize: 64, previewColor: '#a3b478' },
  { id: 'creep_snake', label: 'Grove Viper', spriteKey: 'creep_snake', paletteKind: 'neutral', unitTab: 'neutrals', kindHint: 'Neutral Camp', defaultRadius: 22, drawSize: 60, previewColor: '#84cc16' },
  { id: 'creep_lion', label: 'Nemean Lion', spriteKey: 'creep_lion', paletteKind: 'neutral', unitTab: 'neutrals', kindHint: 'Neutral Boss', defaultRadius: 32, drawSize: 86, previewColor: '#f59e0b' },

  // Heroes
  { id: 'hero_heracles_blue_1', label: 'Heracles B', spriteKey: 'hero_heracles_blue_1', paletteKind: 'hero', unitTab: 'heroes', team: 'blue', kindHint: 'Blue Hero Spawn', defaultRadius: 24, drawSize: 86, previewColor: '#3b82f6' },
  { id: 'hero_artemis_blue_1', label: 'Artemis B', spriteKey: 'hero_artemis_blue_1', paletteKind: 'hero', unitTab: 'heroes', team: 'blue', kindHint: 'Blue Hero Spawn', defaultRadius: 24, drawSize: 86, previewColor: '#3b82f6' },
  { id: 'hero_hades_blue_1', label: 'Hades B', spriteKey: 'hero_hades_blue_1', paletteKind: 'hero', unitTab: 'heroes', team: 'blue', kindHint: 'Blue Hero Spawn', defaultRadius: 24, drawSize: 86, previewColor: '#3b82f6' },
  { id: 'hero_dionysus_blue_1', label: 'Dionysus B', spriteKey: 'hero_dionysus_blue_1', paletteKind: 'hero', unitTab: 'heroes', team: 'blue', kindHint: 'Blue Hero Spawn', defaultRadius: 24, drawSize: 86, previewColor: '#3b82f6' },
  { id: 'hero_heracles_red_1', label: 'Heracles R', spriteKey: 'hero_heracles_red_1', paletteKind: 'hero', unitTab: 'heroes', team: 'red', kindHint: 'Red Hero Spawn', defaultRadius: 24, drawSize: 86, previewColor: '#ef4444' },
  { id: 'hero_artemis_red_1', label: 'Artemis R', spriteKey: 'hero_artemis_red_1', paletteKind: 'hero', unitTab: 'heroes', team: 'red', kindHint: 'Red Hero Spawn', defaultRadius: 24, drawSize: 86, previewColor: '#ef4444' },
  { id: 'hero_hades_red_1', label: 'Hades R', spriteKey: 'hero_hades_red_1', paletteKind: 'hero', unitTab: 'heroes', team: 'red', kindHint: 'Red Hero Spawn', defaultRadius: 24, drawSize: 86, previewColor: '#ef4444' },
  { id: 'hero_dionysus_red_1', label: 'Dionysus R', spriteKey: 'hero_dionysus_red_1', paletteKind: 'hero', unitTab: 'heroes', team: 'red', kindHint: 'Red Hero Spawn', defaultRadius: 24, drawSize: 86, previewColor: '#ef4444' },

  // Minions
  { id: 'minion_melee_blue', label: 'Blue Melee', spriteKey: 'minion_melee_blue', paletteKind: 'minion', unitTab: 'minions', team: 'blue', kindHint: 'Blue Lane Minion', defaultRadius: 16, drawSize: 54, previewColor: '#60a5fa' },
  { id: 'minion_ranged_blue', label: 'Blue Ranged', spriteKey: 'minion_ranged_blue', paletteKind: 'minion', unitTab: 'minions', team: 'blue', kindHint: 'Blue Lane Minion', defaultRadius: 16, drawSize: 54, previewColor: '#60a5fa' },
  { id: 'minion_melee_red', label: 'Red Melee', spriteKey: 'minion_melee_red', paletteKind: 'minion', unitTab: 'minions', team: 'red', kindHint: 'Red Lane Minion', defaultRadius: 16, drawSize: 54, previewColor: '#f87171' },
  { id: 'minion_ranged_red', label: 'Red Ranged', spriteKey: 'minion_ranged_red', paletteKind: 'minion', unitTab: 'minions', team: 'red', kindHint: 'Red Lane Minion', defaultRadius: 16, drawSize: 54, previewColor: '#f87171' },
];

export const ALL_PALETTE_ITEMS: PaletteItem[] = [...TERRAIN_ITEMS, ...PROP_ITEMS, ...UNIT_ITEMS];
export const TILE_MODE_ITEMS = TERRAIN_ITEMS
  .filter((item) => item.id === 'grass0' || item.id === 'stone0')
  .map((item) => ({ ...item, label: item.id === 'stone0' ? 'Lane' : 'Grass' }));
export const TERRAIN_SPRITE_IDS = new Set(
  TERRAIN_ITEMS.filter((item) => item.paletteKind === 'terrain').map((item) => item.id)
);

export function shopItemToPaletteItem(item: ShopItem): PaletteItem {
  return {
    id: item.id,
    label: item.name,
    spriteKey: item.icon || item.id,
    paletteKind: 'item',
    unitTab: 'items',
    kindHint: 'World Item',
    defaultRadius: 16,
    drawSize: 32,
    defaultBlocksPathfinding: false,
    isShopItem: true,
    previewColor: '#e6b85f',
  };
}

export function customUnitDefToPaletteItem(def: CustomUnitDef): PaletteItem {
  return {
    id: def.id,
    label: def.label,
    spriteKey: def.spriteKey,
    paletteKind: def.paletteKind,
    unitTab: def.unitTab,
    kindHint: def.kindHint,
    defaultRadius: def.defaultRadius,
    drawSize: def.drawSize,
    defaultBlocksPathfinding: def.paletteKind === 'item' ? false : undefined,
    previewColor: def.previewColor,
    team: def.team,
  };
}

export function getDefaultUnitStats(item: PaletteItem): UnitStats {
  if (item.paletteKind === 'hero') {
    const heroMatch = /^hero_(heracles|artemis|hades|dionysus)_/.exec(item.id);
    const heroId: HeroId = (heroMatch?.[1] as HeroId | undefined) ?? 'heracles';
    const cfg = HERO_CONFIGS[heroId];
    return {
      hp: cfg.baseHp,
      mana: cfg.baseMana,
      manaPerLevel: cfg.manaPerLevel,
      ad: cfg.baseAd,
      adPerLevel: cfg.adPerLevel,
      armor: cfg.armor,
      attackRange: cfg.attackRange,
      sightRange: cfg.sightRange,
      attackSpeed: cfg.attackSpeed,
      moveSpeed: cfg.moveSpeed,
      turnRate: cfg.turnRate,
      rangeType: cfg.rangeType,
      startingLevel: cfg.startingLevel ?? 1,
      maxItems: cfg.maxItems ?? 4,
      respawnTimeScale: cfg.respawnTimeScale ?? 1,
      team: item.team ?? 'blue',
    };
  }
  if (item.paletteKind === 'minion') {
    const isRanged = item.id.includes('ranged');
    const tpl = getMinionBaseTemplate(isRanged ? 'ranged' : 'melee', GAME_DATA);
    return {
      hp: tpl.hp,
      ad: tpl.ad,
      armor: tpl.armor,
      attackRange: tpl.attackRange,
      sightRange: tpl.sightRange,
      attackSpeed: tpl.attackSpeed,
      moveSpeed: tpl.moveSpeed,
      turnRate: tpl.turnRate,
      rangeType: isRanged ? 'Ranged' : 'Melee',
      team: item.team ?? 'blue',
    };
  }
  if (item.paletteKind === 'neutral') {
    const kind =
      item.id === 'creep_snake' ? 'snake' : item.id === 'creep_lion' ? 'lion' : 'wolf';
    const tpl = getCreepBaseTemplate(kind, GAME_DATA);
    return {
      hp: tpl.hp,
      ad: tpl.ad,
      armor: tpl.armor,
      attackRange: tpl.attackRange,
      sightRange: tpl.sightRange,
      attackSpeed: tpl.attackSpeed,
      moveSpeed: tpl.moveSpeed,
      turnRate: tpl.turnRate,
      rangeType: 'Melee',
      team: 'neutral',
      respawnDuration: tpl.respawnDuration,
      goldReward: tpl.goldReward,
      xpReward: tpl.xpReward,
    };
  }
  if (item.paletteKind === 'building') {
    if (item.id.startsWith('tower')) {
      return {
        hp: 2200,
        ad: 250,
        armor: 20,
        attackRange: 318,
        sightRange: 420,
        attackSpeed: 0.9,
        team: item.team ?? 'neutral',
        blocksPathfinding: true,
      };
    }
    if (item.id.startsWith('fountain')) {
      return {
        healingMultiplier: 2,
        healRadius: 150,
        shopInteractRange: 320,
        sightRange: 420,
        team: item.team ?? 'blue',
        blocksPathfinding: true,
      };
    }
    if (item.id.startsWith('forge')) {
      return {
        hp: 1500,
        ad: 0,
        armor: 15,
        attackRange: 0,
        sightRange: 300,
        attackSpeed: 0,
        shopInteractRange: 320,
        team: item.team ?? 'neutral',
        blocksPathfinding: true,
      };
    }
    return {
      hp: 1500,
      ad: 0,
      armor: 15,
      attackRange: 0,
      sightRange: item.id === 'buildingWatchtower' ? 520 : 300,
      attackSpeed: 0,
      team: item.team ?? 'neutral',
      blocksPathfinding: true,
    };
  }
  if (item.paletteKind === 'prop') {
    return { blocksPathfinding: item.defaultBlocksPathfinding !== false };
  }
  return { blocksPathfinding: false };
}

export function hydrateObjectOverridesFromGame(
  gameData: GameData | null | undefined,
  paletteItems: PaletteItem[]
): Record<string, ObjectOverride> {
  const result: Record<string, ObjectOverride> = {};
  if (!gameData?.unitOverrides) return result;
  for (const [itemId, raw] of Object.entries(gameData.unitOverrides)) {
    const item = paletteItems.find((candidate) => candidate.id === itemId);
    const { label, spriteKey, drawSize, particleEmitter, ...stats } = raw;
    result[itemId] = {
      label: label ?? item?.label ?? itemId,
      radius: item?.defaultRadius ?? 24,
      drawSize: drawSize ?? item?.drawSize ?? 64,
      spriteKey: spriteKey ?? item?.spriteKey,
      stats: Object.keys(stats).length > 0 ? { ...stats } : undefined,
      ...(particleEmitter ? { particleEmitter: cloneParticleEmitter(particleEmitter) } : {}),
    };
  }
  if (gameData?.buildings) {
    const hydrateBuilding = (itemId: string, stats: UnitStats) => {
      const cleaned = Object.fromEntries(
        Object.entries(stats).filter(([, v]) => v !== undefined)
      ) as UnitStats;
      if (Object.keys(cleaned).length === 0) return;
      const item = paletteItems.find((candidate) => candidate.id === itemId);
      const existing = result[itemId];
      result[itemId] = {
        label: existing?.label ?? item?.label ?? itemId,
        radius: existing?.radius ?? item?.defaultRadius ?? 32,
        drawSize: existing?.drawSize ?? item?.drawSize ?? 96,
        spriteKey: existing?.spriteKey ?? item?.spriteKey,
        stats: { ...cleaned, ...(existing?.stats ?? {}) },
      };
    };
    const bt = gameData.buildings.towers.blue;
    hydrateBuilding('towerblue', {
      hp: bt.hp,
      ad: bt.ad,
      armor: bt.armor,
      attackRange: bt.attackRange,
      attackSpeed: bt.attackSpeed,
      sightRange: bt.sightRange,
    });
    const rt = gameData.buildings.towers.red;
    hydrateBuilding('towerred', {
      hp: rt.hp,
      ad: rt.ad,
      armor: rt.armor,
      attackRange: rt.attackRange,
      attackSpeed: rt.attackSpeed,
      sightRange: rt.sightRange,
    });
    hydrateBuilding('fountainblue', {
      healingMultiplier: gameData.buildings.fountains.blue.healingMultiplier,
      shopInteractRange: gameData.buildings.fountains.blue.shopInteractRange,
    });
    hydrateBuilding('fountainred', {
      healingMultiplier: gameData.buildings.fountains.red.healingMultiplier,
      shopInteractRange: gameData.buildings.fountains.red.shopInteractRange,
    });
    hydrateBuilding('forgeblue', {
      shopInteractRange: gameData.buildings.forges.blue.shopInteractRange,
    });
    hydrateBuilding('forgered', {
      shopInteractRange: gameData.buildings.forges.red.shopInteractRange,
    });
  }
  return result;
}

export const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4, 5];

export const DEFAULT_LAYER_SETTINGS: EditorLayerSettings = {
  tiles: {
    procedural: true,
    sprites: TERRAIN_ITEMS.map((item) => item.id),
    pattern: 'random',
    grass: {
      procedural: true,
      sprites: ['grass0', 'grass1', 'grass2'],
      pattern: 'random',
      autotileSetId: 'grass_auto',
    },
    lane: {
      procedural: true,
      sprites: ['stone0', 'stone1'],
      pattern: 'chess',
      autotileSetId: 'stone_auto',
    },
  },
  path: {
    width: DEFAULT_GAME_DATA.lane.halfWidth * 2,
    procedural: true,
    sprites: TERRAIN_ITEMS.filter((item) => item.paletteKind === 'terrain').map((item) => item.id),
    pattern: 'chess',
    autotileSetId: 'stone_auto',
  },
  objects: {
    procedural: false,
    spreadCount: 12,
    unitTypes: UNIT_ITEMS.filter((item) => item.paletteKind !== 'building').map((item) => item.id),
    pattern: 'random',
  },
};

export const EMPTY_SNAPSHOT: EditorSnapshot = {
  paintedTiles: {},
  customLayerTiles: {},
  placedItems: [],
  removedObstacleIndices: [],
  removedBuildingIndices: [],
  removedStructureIds: [],
  removedCampIds: [],
};

export function cloneSnapshot(s: EditorSnapshot): EditorSnapshot {
  const customLayerTiles: Record<string, string[]> = {};
  for (const [layerId, tiles] of Object.entries(s.customLayerTiles ?? {})) {
    customLayerTiles[layerId] = [...tiles];
  }
  return {
    paintedTiles: { ...s.paintedTiles },
    customLayerTiles,
    placedItems: s.placedItems.map((p) => ({
      ...p,
      ...(p.particleEmitter ? { particleEmitter: cloneParticleEmitter(p.particleEmitter) } : {}),
    })),
    removedObstacleIndices: [...(s.removedObstacleIndices ?? [])],
    removedBuildingIndices: [...(s.removedBuildingIndices ?? [])],
    removedStructureIds: [...(s.removedStructureIds ?? [])],
    removedCampIds: [...(s.removedCampIds ?? [])],
  };
}

export function getLayerSettings(gameData?: GameData | null): EditorLayerSettings {
  const getTerrainSettings = (
    kind: 'grass' | 'lane',
    defaults: TerrainTileLayerSettings
  ): TerrainTileLayerSettings => {
    const saved = gameData?.editorLayers?.tiles?.[kind];
    if (saved) return { ...saved, sprites: [...saved.sprites] };
    const legacy = gameData?.editorLayers?.tiles;
    if (legacy) {
      const groupIds = kind === 'grass' ? ['grass0', 'grass1', 'grass2'] : ['stone0', 'stone1'];
      return {
        ...defaults,
        procedural: legacy.procedural,
        sprites: legacy.sprites.filter((id) => groupIds.includes(id)),
        pattern: legacy.pattern,
      };
    }
    const character = kind === 'grass' ? 'g' : 'l';
    const legend = gameData?.terrainLegend.find((entry) => entry.character === character);
    if (legend) {
      return {
        procedural: legend.variants.length > 0 || legend.pattern === 'autotile',
        sprites: [legend.id, ...legend.variants],
        pattern: legend.pattern,
        autotileSetId: legend.autotileSetId ?? defaults.autotileSetId,
      };
    }
    return { ...defaults, sprites: [...defaults.sprites] };
  };
  return {
    tiles: {
      ...DEFAULT_LAYER_SETTINGS.tiles,
      ...gameData?.editorLayers?.tiles,
      sprites: [...(gameData?.editorLayers?.tiles.sprites ?? DEFAULT_LAYER_SETTINGS.tiles.sprites)],
      grass: getTerrainSettings('grass', DEFAULT_LAYER_SETTINGS.tiles.grass),
      lane: getTerrainSettings('lane', DEFAULT_LAYER_SETTINGS.tiles.lane),
      customLayers: (gameData?.editorLayers?.tiles?.customLayers ?? []).map((layer) => ({
        ...layer,
        sprites: [...layer.sprites],
        tiles: [...layer.tiles],
      })),
    },
    path: {
      ...DEFAULT_LAYER_SETTINGS.path,
      width: gameData?.lane.halfWidth
        ? gameData.lane.halfWidth * 2
        : DEFAULT_LAYER_SETTINGS.path.width,
      ...gameData?.editorLayers?.path,
      sprites: [...(gameData?.editorLayers?.path.sprites ?? DEFAULT_LAYER_SETTINGS.path.sprites)],
    },
    objects: {
      ...DEFAULT_LAYER_SETTINGS.objects,
      ...gameData?.editorLayers?.objects,
      unitTypes: [...(gameData?.editorLayers?.objects?.unitTypes ?? DEFAULT_LAYER_SETTINGS.objects.unitTypes)],
    },
  };
}

export function syncLaneFromPaths(gameData: GameData, paths: Path[]): GameData {
  gameData.paths = paths;
  if (paths.length > 0 && paths[0].points.length > 0) {
    const first = paths[0].points[0];
    const last = paths[0].points[paths[0].points.length - 1];
    gameData.lane.start = { x: first.x, y: first.y };
    gameData.lane.end = { x: last.x, y: last.y };
  }
  return gameData;
}

export function hydrateEditorGameData(gameData: GameData): GameData {
  const cloned = cloneGameData(gameData);
  cloned.obstacles = getGameObstacles(cloned);
  cloned.paths = getGamePaths(cloned);
  delete cloned.props;
  delete cloned.propsLegend;
  if (cloned.atlasLayout) {
    cloned.atlasLayout = {
      ...cloned.atlasLayout,
      sprites: extractSpriteSheetEntries(
        cloned.atlasLayout.sprites as SpriteSheetEntry[] | Record<string, SpriteSheetEntry> | undefined
      ).map((sprite) => ({
        ...sprite,
        category: normalizeSpriteCategory(sprite.category, sprite.key, sprite.autotileSlot),
      })),
    };
  }
  return cloned;
}

export function hydratePlacedItemsFromGameData(
  gameData: GameData,
  customUnits?: CustomUnitDef[]
): PlacedMapItem[] {
  const objects = gameData.proceduralObjects ?? [];
  if (objects.length === 0) return [];
  const paletteItems: PaletteItem[] = [
    ...ALL_PALETTE_ITEMS,
    ...(gameData.shopItems ?? []).map(shopItemToPaletteItem),
    ...(customUnits ?? gameData.customUnits ?? []).map(customUnitDefToPaletteItem),
  ];
  const byId = new Map(paletteItems.map((item) => [item.id, item] as const));
  const result: PlacedMapItem[] = [];
  for (const obj of objects) {
    if (!obj || typeof obj.id !== 'string' || obj.id.startsWith('procedural-')) continue;
    const item = byId.get(obj.itemId);
    if (
      !item ||
      (item.paletteKind !== 'hero' &&
        item.paletteKind !== 'minion' &&
        item.paletteKind !== 'item')
    ) {
      continue;
    }
    result.push({
      id: obj.id,
      itemId: item.id,
      paletteKind: item.paletteKind,
      label: item.label,
      kindHint: item.kindHint,
      spriteKey: item.spriteKey,
      drawSize: item.drawSize,
      radius: item.defaultRadius,
      team: item.team,
      color: item.previewColor,
      blocksPathfinding: Boolean(obj.blocksPathfinding),
      ...(obj.particleEmitter ? { particleEmitter: cloneParticleEmitter(obj.particleEmitter) } : {}),
      x: obj.x,
      y: obj.y,
    });
  }
  return result;
}

export function serializeEditedGameData(params: {
  baseData: GameData;
  customSprites: Record<string, string>;
  colorPalette?: string[];
  atlasManifest?: SpriteCollectionManifest;
  atlasImageDataUrl?: string;
  layerSettings: EditorLayerSettings;
  objectOverrides: Record<string, ObjectOverride>;
  customUnits?: CustomUnitDef[];
  removedPaletteUnitIds?: string[];
  actions?: ActionRule[];
  audioSamples?: AudioSample[];
  soundtrack?: GameSoundtrack;
  frameAnimations?: FrameAnimationLibrary;
  scripts?: Record<string, string>;
  scriptsZip?: string;
  uiFlow?: UiFlowGraph;
  controlBindings?: ControlBindings;
  snapshot: EditorSnapshot;
  getProceduralObjects: (gameData: GameData, settings: EditorLayerSettings) => GameData['proceduralObjects'];
}): GameData {
  const {
    baseData,
    customSprites,
    colorPalette,
    atlasManifest,
    atlasImageDataUrl,
    layerSettings,
    objectOverrides,
    customUnits,
    removedPaletteUnitIds,
    actions,
    audioSamples,
    soundtrack,
    frameAnimations,
    scripts,
    scriptsZip,
    uiFlow,
    controlBindings,
    snapshot,
    getProceduralObjects,
  } = params;
  const out = cloneGameData(baseData);
  const hasHeroOverride = Object.keys(objectOverrides).some((id) =>
    /^hero_(heracles|artemis|hades|dionysus)_/.test(id)
  );
  if (baseData.playerConfigs !== undefined || baseData.heroConfigs !== undefined || hasHeroOverride) {
    out.playerConfigs = resolveHeroConfigsFromGameData(baseData);
    delete out.heroConfigs;
  }
  if (actions !== undefined) {
    out.actions = cloneGameActionRules(actions);
  } else if (baseData.actions) {
    out.actions = cloneGameActionRules(baseData.actions);
  }
  if (audioSamples !== undefined) {
    out.audioSamples =
      audioSamples.length > 0
        ? (JSON.parse(JSON.stringify(audioSamples)) as AudioSample[])
        : undefined;
  } else if (baseData.audioSamples?.length) {
    out.audioSamples = JSON.parse(JSON.stringify(baseData.audioSamples)) as AudioSample[];
  }
  if (soundtrack !== undefined) {
    out.soundtrack =
      soundtrack.songs.length > 0
        ? (JSON.parse(JSON.stringify(soundtrack)) as GameSoundtrack)
        : undefined;
  } else if (baseData.soundtrack?.songs?.length) {
    out.soundtrack = JSON.parse(JSON.stringify(baseData.soundtrack)) as GameSoundtrack;
  }
  if (frameAnimations !== undefined) {
    out.frameAnimations =
      frameAnimations.animations.length > 0
        ? cloneFrameAnimationLibrary(frameAnimations)
        : undefined;
  } else if (baseData.frameAnimations?.animations?.length) {
    out.frameAnimations = cloneFrameAnimationLibrary(baseData.frameAnimations);
  }
  if (scripts !== undefined) {
    const clonedScripts = cloneGameScripts(scripts);
    if (clonedScripts && Object.keys(clonedScripts).length > 0) {
      out.scriptsZip = scriptsZip || packScriptsZipDataUrlSync(clonedScripts);
    } else {
      delete out.scriptsZip;
    }
  } else if (baseData.scriptsZip) {
    out.scriptsZip = baseData.scriptsZip;
  } else {
    const legacyScripts = cloneGameScripts(baseData.scripts);
    if (legacyScripts && Object.keys(legacyScripts).length > 0) {
      out.scriptsZip = packScriptsZipDataUrlSync(legacyScripts);
    } else {
      delete out.scriptsZip;
    }
  }
  delete out.scripts;
  if (uiFlow !== undefined) {
    out.uiFlow = extractGameUiFlow(uiFlow);
  } else if (baseData.uiFlow) {
    out.uiFlow = extractGameUiFlow(baseData.uiFlow);
  }
  if (controlBindings !== undefined) {
    out.controlBindings = JSON.parse(JSON.stringify(controlBindings)) as ControlBindings;
  } else if (baseData.controlBindings) {
    out.controlBindings = JSON.parse(
      JSON.stringify(baseData.controlBindings)
    ) as ControlBindings;
  }
  if (baseData.data !== undefined) {
    out.data = JSON.parse(JSON.stringify(baseData.data)) as Record<string, unknown>;
  }
  out.customSprites = Object.keys(customSprites).length ? { ...customSprites } : undefined;
  out.colorPalette = colorPalette && colorPalette.length > 0 ? [...colorPalette] : undefined;
  const resolvedAtlasManifest = atlasManifest
    ? (JSON.parse(JSON.stringify(atlasManifest)) as SpriteCollectionManifest)
    : out.atlasLayout;
  out.atlasLayout = resolvedAtlasManifest;
  if (atlasImageDataUrl && atlasImageDataUrl.startsWith('data:image/png;base64,')) {
    out.atlasImageDataUrl = atlasImageDataUrl;
  } else if (!out.atlasImageDataUrl && resolvedAtlasManifest) {
    const bundled = exportSpriteCollectionSheetSync({
      manifest: resolvedAtlasManifest,
      drawGuides: false,
    });
    if (bundled.ok) {
      out.atlasImageDataUrl = bundled.dataUrl;
    }
  }
  out.customUnits =
    customUnits && customUnits.length > 0 ? customUnits.map((unit) => ({ ...unit })) : undefined;
  out.removedPaletteUnitIds =
    removedPaletteUnitIds && removedPaletteUnitIds.length > 0
      ? [...removedPaletteUnitIds]
      : undefined;
  const defaultObjectsJson = JSON.stringify(DEFAULT_LAYER_SETTINGS.objects);
  const shouldKeepEditorObjects =
    baseData.editorLayers?.objects !== undefined ||
    JSON.stringify(layerSettings.objects) !== defaultObjectsJson;
  out.editorLayers = {
    tiles: {
      ...layerSettings.tiles,
      procedural: layerSettings.tiles.grass.procedural,
      pattern: layerSettings.tiles.grass.pattern,
      sprites: [
        ...new Set([
          ...layerSettings.tiles.sprites.filter((id) => !TERRAIN_SPRITE_IDS.has(id)),
          ...layerSettings.tiles.grass.sprites,
          ...layerSettings.tiles.lane.sprites,
        ]),
      ],
      grass: {
        ...layerSettings.tiles.grass,
        sprites: [...layerSettings.tiles.grass.sprites],
      },
      lane: {
        ...layerSettings.tiles.lane,
        sprites: [...layerSettings.tiles.lane.sprites],
      },
      ...(layerSettings.tiles.laneDeleted ? { laneDeleted: true } : {}),
      customLayers: (layerSettings.tiles.customLayers ?? []).map((layer) => ({
        ...layer,
        sprites: [...layer.sprites],
        tiles: encodeCustomLayerTilesToAscii(
          snapshot.customLayerTiles[layer.id] ?? layer.tiles,
          out.world.tilesX,
          out.world.tilesY
        ),
      })),
    },
    path: { ...layerSettings.path, sprites: [...layerSettings.path.sprites] },
    ...(shouldKeepEditorObjects
      ? {
          objects: {
            ...layerSettings.objects,
            unitTypes: [...layerSettings.objects.unitTypes],
            ...(layerSettings.objects.layerLabels
              ? { layerLabels: { ...layerSettings.objects.layerLabels } }
              : {}),
          },
        }
      : {}),
  } as EditorLayerSettings;
  syncLaneFromPaths(out, getGamePaths(baseData));
  out.lane.halfWidth = layerSettings.path.width / 2;
  out.proceduralObjects = (getProceduralObjects(out, layerSettings) ?? []).map((obj) => ({
    ...obj,
    ...(objectOverrides[obj.itemId]?.stats?.blocksPathfinding !== undefined
      ? { blocksPathfinding: objectOverrides[obj.itemId]?.stats?.blocksPathfinding }
      : {}),
  }));

  const serializedOverrides: Record<string, UnitOverride> = {};
  for (const [itemId, override] of Object.entries(objectOverrides)) {
    out.propDrawSizes[itemId] = { width: override.drawSize, height: override.drawSize };
    const entry: UnitOverride = {
      ...(override.stats ?? {}),
      label: override.label,
      drawSize: override.drawSize,
    };
    if (override.spriteKey) entry.spriteKey = override.spriteKey;
    if (override.particleEmitter) {
      entry.particleEmitter = cloneParticleEmitter(override.particleEmitter);
    }
    serializedOverrides[itemId] = entry;
  }
  out.unitOverrides = Object.keys(serializedOverrides).length > 0 ? serializedOverrides : undefined;
  if (objectOverrides.fountainblue?.stats?.healingMultiplier !== undefined) {
    out.buildings.fountains.blue.healingMultiplier =
      objectOverrides.fountainblue.stats.healingMultiplier;
  }
  if (objectOverrides.fountainred?.stats?.healingMultiplier !== undefined) {
    out.buildings.fountains.red.healingMultiplier =
      objectOverrides.fountainred.stats.healingMultiplier;
  }
  if (objectOverrides.fountainblue?.stats?.shopInteractRange !== undefined) {
    out.buildings.fountains.blue.shopInteractRange =
      objectOverrides.fountainblue.stats.shopInteractRange;
  }
  if (objectOverrides.fountainred?.stats?.shopInteractRange !== undefined) {
    out.buildings.fountains.red.shopInteractRange =
      objectOverrides.fountainred.stats.shopInteractRange;
  }
  if (objectOverrides.forgeblue?.stats?.shopInteractRange !== undefined) {
    out.buildings.forges.blue.shopInteractRange =
      objectOverrides.forgeblue.stats.shopInteractRange;
  }
  if (objectOverrides.forgered?.stats?.shopInteractRange !== undefined) {
    out.buildings.forges.red.shopInteractRange =
      objectOverrides.forgered.stats.shopInteractRange;
  }
  for (const team of ['blue', 'red'] as const) {
    const towerStats = objectOverrides[`tower${team}`]?.stats;
    if (!towerStats) continue;
    const dst = out.buildings.towers[team];
    if (towerStats.hp !== undefined) dst.hp = towerStats.hp;
    if (towerStats.ad !== undefined) dst.ad = towerStats.ad;
    if (towerStats.armor !== undefined) dst.armor = towerStats.armor;
    if (towerStats.attackRange !== undefined) dst.attackRange = towerStats.attackRange;
    if (towerStats.attackSpeed !== undefined) dst.attackSpeed = towerStats.attackSpeed;
    if (towerStats.sightRange !== undefined) dst.sightRange = towerStats.sightRange;
  }
  if (out.playerConfigs) {
    for (const [itemId, ov] of Object.entries(objectOverrides)) {
      const m = /^hero_(heracles|artemis|hades|dionysus)_/.exec(itemId);
      if (!m || !ov.stats) continue;
      const heroId = m[1] as HeroId;
      const cfg = out.playerConfigs[heroId];
      if (!cfg) continue;
      if (ov.stats.startingLevel !== undefined) cfg.startingLevel = ov.stats.startingLevel;
      if (ov.stats.maxItems !== undefined) cfg.maxItems = ov.stats.maxItems;
      if (ov.stats.respawnTimeScale !== undefined) cfg.respawnTimeScale = ov.stats.respawnTimeScale;
    }
  }

  out.terrainLegend = out.terrainLegend.map((entry) => {
    if (entry.character !== 'g' && entry.character !== 'l') {
      return { ...entry, variants: [...entry.variants] };
    }
    const terrainSettings =
      entry.character === 'l' ? layerSettings.tiles.lane : layerSettings.tiles.grass;
    const group = entry.character === 'l' ? 'stone' : 'grass';
    const fallbackSprite = TERRAIN_ITEMS.find((item) => item.group === group)?.id ?? entry.id;
    const variants = terrainSettings.sprites.filter((sprite) => Boolean(sprite));
    const enabledSprites = variants.length > 0 ? variants : [fallbackSprite];
    return {
      ...entry,
      id: enabledSprites[0],
      variants: terrainSettings.procedural ? enabledSprites.slice(1) : [],
      pattern: terrainSettings.pattern,
      autotileSetId: terrainSettings.autotileSetId ?? entry.autotileSetId,
      blocksPathfinding: Boolean(terrainSettings.blocksPathfinding),
    };
  });

  // 1) Merge painted terrain tiles back into GAME_DATA.terrain ('g' vs 'l')
  const terrainChars = out.terrain.map((row) => row.split(''));
  for (const [key, itemId] of Object.entries(snapshot.paintedTiles)) {
    const [colStr, rowStr] = key.split(',');
    const c = Number(colStr);
    const r = Number(rowStr);
    if (terrainChars[r] && c >= 0 && c < terrainChars[r].length) {
      terrainChars[r][c] = itemId.startsWith('stone') ? 'l' : 'g';
    }
  }
  out.terrain = terrainChars.map((chars) => chars.join(''));

  // 2) Merge obstacles (minus erased, plus placed props & non-core buildings)
  const removedObsSet = new Set(snapshot.removedObstacleIndices);
  const mergedObstacles = (out.obstacles ?? []).filter((_, idx) => !removedObsSet.has(idx));
  const removedBuildingsSet = new Set(snapshot.removedBuildingIndices);
  out.buildings.landmarks = out.buildings.landmarks.filter(
    (_, idx) => !removedBuildingsSet.has(idx)
  );

  for (const structId of snapshot.removedStructureIds ?? []) {
    const [part, team] = structId.split('-');
    if (team !== 'blue' && team !== 'red') continue;
    if (part === 'fountain') out.buildings.fountains[team].deleted = true;
    else if (part === 'forge') out.buildings.forges[team].deleted = true;
    else if (part === 'tower') out.buildings.towers[team].deleted = true;
  }

  for (const placed of snapshot.placedItems) {
    if (placed.itemId === 'fountainblue' || placed.itemId === 'fountainred') {
      const team = placed.itemId === 'fountainblue' ? 'blue' : 'red';
      out.buildings.fountains[team].x = placed.x;
      out.buildings.fountains[team].y = placed.y;
      delete out.buildings.fountains[team].deleted;
    } else if (placed.itemId === 'towerblue' || placed.itemId === 'towerred') {
      const team = placed.itemId === 'towerblue' ? 'blue' : 'red';
      out.buildings.towers[team].x = placed.x;
      out.buildings.towers[team].y = placed.y;
      delete out.buildings.towers[team].deleted;
    } else if (placed.itemId === 'forgeblue' || placed.itemId === 'forgered') {
      const team = placed.itemId === 'forgeblue' ? 'blue' : 'red';
      out.buildings.forges[team].x = placed.x;
      out.buildings.forges[team].y = placed.y;
      delete out.buildings.forges[team].deleted;
    } else if (placed.paletteKind === 'prop' && placed.itemId !== 'spawn_marker') {
      const propDef = PROP_ITEMS.find((p) => p.id === placed.itemId);
      const overrideSize = objectOverrides[placed.itemId]?.drawSize;
      mergedObstacles.push({
        kind: placed.itemId as Obstacle['kind'],
        x: placed.x,
        y: placed.y,
        radius: placed.radius,
        ...(GROUND_PROP_IDS.has(placed.itemId)
          ? { size: overrideSize ?? propDef?.defaultSize ?? 20 }
          : {}),
        blocksPathfinding: placed.blocksPathfinding,
      });
    } else if (placed.paletteKind === 'building' && placed.itemId !== 'spawn_marker') {
      out.buildings.landmarks.push({
        kind: placed.itemId as Obstacle['kind'],
        x: placed.x,
        y: placed.y,
        radius: placed.radius,
        blocksPathfinding: placed.blocksPathfinding,
      });
    } else if (placed.paletteKind === 'neutral') {
      const rawKind = placed.itemId.replace('creep_', '');
      const kind: 'wolf' | 'snake' | 'lion' =
        rawKind === 'wolf' || rawKind === 'snake' || rawKind === 'lion' ? rawKind : 'wolf';
      out.camps.push({
        id: placed.id,
        kind,
        name: placed.label,
        x: placed.x,
        y: placed.y,
        count: kind === 'lion' ? 1 : 2,
        ...(placed.blocksPathfinding ? { blocksPathfinding: true } : {}),
      } as GameData['camps'][number]);
    }
  }
  const placedItemIds = new Set(snapshot.placedItems.map((placed) => placed.id));
  const preservedNonPaletteObjects = (baseData.proceduralObjects ?? []).filter(
    (obj) =>
      obj &&
      typeof obj.id === 'string' &&
      !obj.id.startsWith('procedural-') &&
      !placedItemIds.has(obj.id) &&
      !snapshot.placedItems.some((p) => p.id === obj.id) &&
      (() => {
        const knownPalette = ALL_PALETTE_ITEMS.find((p) => p.id === obj.itemId);
        if (knownPalette && (knownPalette.paletteKind === 'hero' || knownPalette.paletteKind === 'minion')) {
          return false;
        }
        const customPalette = (customUnits ?? baseData.customUnits ?? []).find(
          (u) => u.id === obj.itemId
        );
        if (customPalette) return false;
        const shopPalette = (baseData.shopItems ?? []).find((item) => item.id === obj.itemId);
        if (shopPalette) return false;
        return true;
      })()
  );
  out.proceduralObjects.push(
    ...preservedNonPaletteObjects.map((obj) => ({ ...obj })),
    ...snapshot.placedItems
      .filter(
        (placed) =>
          placed.paletteKind === 'hero' ||
          placed.paletteKind === 'minion' ||
          placed.paletteKind === 'item'
      )
      .map(({ id, itemId, x, y, blocksPathfinding, particleEmitter }) => ({
        id,
        itemId,
        x,
        y,
        ...(blocksPathfinding !== undefined ? { blocksPathfinding } : {}),
        ...(particleEmitter ? { particleEmitter: cloneParticleEmitter(particleEmitter) } : {}),
      }))
  );

  const encodedProps = encodeGameProps(
    mergedObstacles.map((obs) => {
      if (!GROUND_PROP_IDS.has(obs.kind)) return obs;
      const overrideSize = objectOverrides[obs.kind]?.drawSize;
      return overrideSize ? { ...obs, size: overrideSize } : obs;
    }),
    out.world,
    out.propsLegend
  );
  out.props = encodedProps.props;
  out.propsLegend = encodedProps.propsLegend;
  delete out.obstacles;

  // 3) Remove deleted camps
  const removedCampSet = new Set(snapshot.removedCampIds);
  out.camps = out.camps.filter((c) => !removedCampSet.has(c.id));

  // 5) Synchronize ASCII fog array when fogOfWar is active
  if (out.settings?.fogOfWar) {
    const safeCols = Math.max(1, out.world.tilesX);
    const safeRows = Math.max(1, out.world.tilesY);
    const sourceFog = Array.isArray(out.fog) ? out.fog : [];
    const nextFog: string[] = [];
    for (let r = 0; r < safeRows; r++) {
      const existing = typeof sourceFog[r] === 'string' ? sourceFog[r] : '';
      nextFog.push(
        existing.length >= safeCols
          ? existing.slice(0, safeCols)
          : existing + 'F'.repeat(safeCols - existing.length)
      );
    }
    out.fog = nextFog;
  } else {
    delete out.fog;
  }

  syncClosedRegionFlags(out);
  return out;
}
