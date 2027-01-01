import type { SpriteCollectionManifest } from '../atlas';
import type { ActionRule } from '../gameActions';
import type { ParticleEmitterConfig } from '../particles';
import type {
  BindableAction,
  CreepKind,
  GameHudBadgesConfig,
  GamepadAction,
  HeroConfig,
  HeroId,
  Obstacle,
  Point,
  ShopItem,
} from '../types';
import type { UiFlowGraph } from '../uiFlow';
import type { GameThemeConfig } from '../gameTheme';
import type { CharacterCreatorConfig } from '../characterCreator';
import type { StoryLibrary } from '../storyScenes';

export type KeyBindingGroup = 'Character Movement' | 'Combat & Abilities' | 'Interface';
export type GamepadBindingGroup =
  | 'Combat & Abilities'
  | 'Interface & Utility'
  | 'Navigation & D-Pad';

export type KeyboardControlPresetId = 'arrows_qwer' | 'wasd_mouse';

export interface KeyBindingDef {
  action: BindableAction;
  label: string;
  group: KeyBindingGroup;
  defaultKey: string;
}

export interface GamepadBindingDef {
  action: GamepadAction;
  label: string;
  group: GamepadBindingGroup;
  defaultButton: number;
}

export interface ControlBindings {
  keyboard: KeyBindingDef[];
  gamepad: GamepadBindingDef[];
  keyboardPresets?: Partial<Record<KeyboardControlPresetId, Partial<Record<BindableAction, string>>>>;
}

export interface JungleCampDef {
  id: string;
  kind: 'wolf' | 'snake' | 'lion';
  name: string;
  x: number;
  y: number;
  count: number;
}

export type MapPattern = 'random' | 'chess' | 'autotile';

export type TileMapProjection = 'orthogonal' | 'isometric_2_1' | 'dimetric_3_4';

export interface GameTileMap {
  id: string;
  name: string;
  projection: TileMapProjection;
  cellSize: number;
  tilesX: number;
  tilesY: number;
  wallRows?: number;
  terrain: string[];
  terrainLegend: GameData['terrainLegend'];
  props?: string[];
  paintedTiles?: Record<string, string>;
  customLayerTiles?: Record<string, string[]>;
  backgroundColor?: string;
}

export interface TerrainTileLayerSettings {
  procedural: boolean;
  sprites: string[];
  pattern: MapPattern;
  autotileSetId?: string;
  blocksPathfinding?: boolean;
  label?: string;
}

export interface CustomTileLayerDef {
  id: string;
  name: string;
  visible?: boolean;
  procedural: boolean;
  sprites: string[];
  pattern: MapPattern;
  autotileSetId?: string;
  blocksPathfinding?: boolean;
  tiles: string[];
}

export type CameraMode = 'moba' | 'follow' | 'side_scroller';
export type MirrorAxis =
  | 'diagonal_point'
  | 'diagonal_tl_br'
  | 'diagonal_tr_bl'
  | 'horizontal'
  | 'vertical';

export interface GameSettings {
  gameSpeedMultiplier: number;
  initialMatchTime: number;
  initialWaveTimer: number;
  initialHeroGold: number;
  passiveGoldAmount: number;
  passiveGoldInterval: number;
  recallDuration: number;
  goldMineCaptureTime: number;
  goldMineCooldown: number;
  goldMineBonusGold: number;
  goldMineBonusXp: number;
  cameraMode: CameraMode;
  cameraZoom: number;
  mirrorAxis: MirrorAxis;
  allowMouseMove: boolean;
  allowWasdMove: boolean;
  physicsEnabled: boolean;
  gravityEnabled: boolean;
  gravityStrength: number;
  jumpImpulse: number;
  fogOfWar: boolean;
  fogAutotileSetId?: string;
  editGame?: boolean;
}

export interface EditorLayerSettings {
  tiles: {
    procedural: boolean;
    sprites: string[];
    pattern: MapPattern;
    grass: TerrainTileLayerSettings;
    lane: TerrainTileLayerSettings;
    laneDeleted?: boolean;
    customLayers?: CustomTileLayerDef[];
  };
  path: {
    width: number;
    procedural: boolean;
    sprites: string[];
    pattern: MapPattern;
    autotileSetId?: string;
  };
  objects: {
    procedural: boolean;
    spreadCount: number;
    unitTypes: string[];
    pattern: MapPattern;
    layerLabels?: Partial<
      Record<'props' | 'items' | 'heroes' | 'minions' | 'neutrals' | 'buildings', string>
    >;
  };
}

export interface GameBuildings {
  fountains: {
    blue: Point & {
      radius: number;
      pathfindingRadius: number;
      healingMultiplier: number;
      shopInteractRange?: number;
      deleted?: boolean;
    };
    red: Point & {
      radius: number;
      pathfindingRadius: number;
      healingMultiplier: number;
      shopInteractRange?: number;
      deleted?: boolean;
    };
  };
  forges: {
    blue: Point & { radius: number; shopInteractRange?: number; deleted?: boolean };
    red: Point & { radius: number; shopInteractRange?: number; deleted?: boolean };
  };
  towers: {
    blue: Point & {
      radius: number;
      hp?: number;
      ad?: number;
      armor?: number;
      attackRange?: number;
      attackSpeed?: number;
      sightRange?: number;
      deleted?: boolean;
    };
    red: Point & {
      radius: number;
      hp?: number;
      ad?: number;
      armor?: number;
      attackRange?: number;
      attackSpeed?: number;
      sightRange?: number;
      deleted?: boolean;
    };
  };
  landmarks: (Obstacle & { blocksPathfinding: boolean })[];
}

export interface ProceduralObject {
  id: string;
  itemId: string;
  x: number;
  y: number;
  blocksPathfinding?: boolean;
  particleEmitter?: ParticleEmitterConfig;
}

export interface PropsLegendEntry {
  character: string;
  id: Obstacle['kind'];
  radius: number;
  size?: number;
  blocksPathfinding: boolean;
}

export interface PathScatterSettings {
  procedural: boolean;
  spreadCount: number;
  unitTypes: string[];
  pattern: MapPattern;
  areaMode?: 'region' | 'border';
  seed?: number;
  alignToGrid?: boolean;
}

export interface Path {
  id: string;
  name: string;
  points: Point[];
  closed?: boolean;
  visible?: boolean;
  scatter?: PathScatterSettings;
  particleEmitter?: ParticleEmitterConfig;
  pointEmitters?: Record<string, ParticleEmitterConfig>;
}

export interface UnitStats {
  hp?: number;
  mana?: number;
  manaPerLevel?: number;
  ad?: number;
  adPerLevel?: number;
  armor?: number;
  attackRange?: number;
  sightRange?: number;
  attackSpeed?: number;
  moveSpeed?: number;
  turnRate?: number;
  rangeType?: 'Melee' | 'Mid-Ranged' | 'Ranged';
  team?: 'blue' | 'red' | 'neutral';
  respawnDuration?: number;
  goldReward?: number;
  xpReward?: number;
  healingMultiplier?: number;
  healRadius?: number;
  shopInteractRange?: number;
  startingLevel?: number;
  maxItems?: number;
  respawnTimeScale?: number;
  blocksPathfinding?: boolean;
}

export interface UnitOverride extends UnitStats {
  label?: string;
  spriteKey?: string;
  drawSize?: number;
  particleEmitter?: ParticleEmitterConfig;
}

export interface CustomUnitDef {
  id: string;
  label: string;
  spriteKey: string;
  paletteKind: 'item' | 'building' | 'neutral' | 'hero' | 'minion';
  unitTab: 'items' | 'buildings' | 'neutrals' | 'heroes' | 'minions';
  kindHint: string;
  defaultRadius: number;
  drawSize: number;
  previewColor: string;
  team?: 'blue' | 'red';
}

export interface CreepTemplate {
  hp: number;
  ad: number;
  armor: number;
  attackSpeed: number;
  attackRange: number;
  sightRange: number;
  moveSpeed: number;
  turnRate: number;
  radius: number;
  respawnDuration: number;
  goldReward: number;
  xpReward: number;
}

export interface MinionTemplate {
  hp: number;
  ad: number;
  armor: number;
  attackSpeed: number;
  attackRange: number;
  sightRange: number;
  moveSpeed: number;
  turnRate: number;
  radius: number;
}

export type SampleOscillatorWaveform = 'sine' | 'square' | 'sawtooth' | 'triangle';
export type SampleFilterType = 'lowpass' | 'highpass' | 'bandpass' | 'notch';

export interface AudioSampleOscillator {
  id: string;
  enabled: boolean;
  waveform: SampleOscillatorWaveform;
  frequency: number;
  detune: number;
  gain: number;
  pitchEndRatio: number;
}

export interface AudioSampleSynthParams {
  duration: number;
  masterGain: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  filterType: SampleFilterType;
  filterFreq: number;
  filterQ: number;
  noiseMix: number;
  playbackRate: number;
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  normalize: boolean;
  reverse: boolean;
  oscillators: AudioSampleOscillator[];
}

export interface AudioSample {
  id: string;
  name: string;
  source: 'synth' | 'recorded';
  audioWebmBase64?: string;
  durationSec?: number;
  iconSpriteKey?: string;
  baseMidiNote?: number;
  synth?: AudioSampleSynthParams;
}

export type MidiQuantizeGrid = 'off' | '1/4' | '1/8' | '1/16' | '1/32' | '1/8T' | '1/16T';

export interface MidiInstrument {
  id: string;
  name: string;
  sampleId: string;
  spriteKey: string;
  baseMidiNote?: number;
  volume?: number;
  transpose?: number;
  muted?: boolean;
  solo?: boolean;
}

export interface MidiNote {
  id: string;
  instrumentId: string;
  midi: number;
  step: number;
  durationSteps?: number;
  velocity?: number;
}

export interface MidiSong {
  id: string;
  name: string;
  bpm: number;
  stepsPerBar: number;
  totalBars: number;
  quantize: MidiQuantizeGrid;
  loop: boolean;
  instruments: MidiInstrument[];
  notes: MidiNote[];
}

export interface GameSoundtrack {
  activeSongId?: string;
  autoPlayInGame?: boolean;
  songs: MidiSong[];
}

export type FrameTrackProperty =
  | 'sprite'
  | 'offsetX'
  | 'offsetY'
  | 'scaleX'
  | 'scaleY'
  | 'rotation'
  | 'opacity'
  | 'audio';

export type FrameUpdateMode = 'continuous' | 'discrete' | 'capture';
export type FrameLoopMode = 'none' | 'linear' | 'pingpong';

export interface FrameKeyframe {
  id: string;
  time: number;
  value: number | string;
  /** Godot-compatible transition exponent: 1=linear, >1=ease in, 0..1=ease out, <0=in-out/out-in, 0=step */
  transition: number;
}

export interface FrameAnimationTrack {
  id: string;
  name: string;
  property: FrameTrackProperty;
  updateMode: FrameUpdateMode;
  enabled: boolean;
  muted?: boolean;
  locked?: boolean;
  keyframes: FrameKeyframe[];
}

export interface FrameAnimation {
  id: string;
  name: string;
  unitId?: string;
  duration: number;
  step: number;
  fps: number;
  loopMode: FrameLoopMode;
  autoplay?: boolean;
  tracks: FrameAnimationTrack[];
}

export interface FrameAnimationLibrary {
  activeAnimationId?: string;
  animations: FrameAnimation[];
}

export interface GameData {
  version: number;
  id: string;
  name: string;
  description: string;
  thumbSprite?: string;
  world: {
    cellSize: number;
    tilesX: number;
    tilesY: number;
    projection?: TileMapProjection;
    wallRows?: number;
  };
  maps?: GameTileMap[];
  activeMapId?: string;
  pathfinding: {
    cellSize: number;
    laneBoundaryDistance: number;
    heroClearance: number;
    enforceLaneBoundary?: boolean;
  };
  goldMine: { captureRadius: number; ringRadius: number };
  terrain: string[];
  fog?: string[];
  lane: { start: Point; end: Point; halfWidth: number };
  paths?: Path[];
  closedRegions?: boolean;
  closedRegionsCheck?: boolean;
  buildings: GameBuildings;
  structures?: Omit<GameBuildings, 'landmarks'> & { landmarks?: GameBuildings['landmarks'] };
  camps: JungleCampDef[];
  terrainLegend: {
    character: string;
    id: string;
    pattern: MapPattern;
    variants: string[];
    autotileSetId?: string;
    blocksPathfinding?: boolean;
  }[];
  props?: string[];
  propsLegend?: PropsLegendEntry[];
  obstacles?: (Obstacle & { blocksPathfinding: boolean })[];
  propDrawSizes: Record<string, { width: number; height: number }>;
  editorLayers?: EditorLayerSettings;
  proceduralObjects?: ProceduralObject[];
  customSprites?: Record<string, string>;
  atlasLayout?: SpriteCollectionManifest;
  atlasImageDataUrl?: string;
  colorPalette?: string[];
  unitOverrides?: Record<string, UnitOverride>;
  customUnits?: CustomUnitDef[];
  removedPaletteUnitIds?: string[];
  actions?: ActionRule[];
  audioSamples?: AudioSample[];
  soundtrack?: GameSoundtrack;
  frameAnimations?: FrameAnimationLibrary;
  characterCreator?: CharacterCreatorConfig;
  storyScenes?: StoryLibrary;
  hudBadges?: GameHudBadgesConfig;
  theme?: GameThemeConfig;
  scriptsZip?: string;
  scripts?: Record<string, string>;
  uiFlow?: UiFlowGraph;
  controlBindings?: ControlBindings;
  data?: Record<string, unknown>;
  playerConfigs?: Partial<Record<HeroId, HeroConfig>>;
  /** @deprecated Legacy alias migrated to `playerConfigs`. */
  heroConfigs?: Partial<Record<HeroId, HeroConfig>>;
  shopItems?: ShopItem[];
  unitsTemplate?: {
    creeps?: Partial<Record<CreepKind, CreepTemplate>>;
    minions?: Partial<Record<'melee' | 'ranged', MinionTemplate>>;
  };
  /** @deprecated Legacy alias migrated to `unitsTemplate.creeps`. */
  creepTemplates?: Partial<Record<CreepKind, CreepTemplate>>;
  /** @deprecated Legacy alias migrated to `unitsTemplate.minions`. */
  minionTemplates?: Partial<Record<'melee' | 'ranged', MinionTemplate>>;
  settings?: Partial<GameSettings>;
}
