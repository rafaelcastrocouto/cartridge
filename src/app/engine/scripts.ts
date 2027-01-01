import { screenToWorld, worldToScreen } from '../camera';
import {
  BLUE_FORGE_POS,
  BLUE_FOUNTAIN,
  BLUE_TOWER_POS,
  CELL_SIZE,
  getGameSettings,
  PLAYER_CONFIGS,
  GAME_DATA,
  RED_FORGE_POS,
  RED_FOUNTAIN,
  RED_TOWER_POS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import type { TriggerType } from '../gameActions';
import { clamp, dist } from '../pathfinding';
import { sfx } from '../sound';
import { getSpriteCanvas } from '../sprites';
import {
  compositeCharacterCanvas,
  type SavedCharacterAppearance,
} from '../characterCreator';
import { runtimeOverlays, type OpenCreatorRequest, type PlayStoryRequest } from '../runtimeOverlays';
import type { StoryFlagValue } from '../storyScenes';
import type {
  AbilityKey,
  CombatEntity,
  EffectiveStats,
  HeroDash,
  HeroEntity,
  Point,
  Projectile,
  Team,
} from '../types';
import { getTeamSpawnAnchor, respawnHeroAtFountain } from './combat';
import { isCreep, isHero, isMinion, isTower, nextId } from './math';
import type { ActionTriggerContext, EngineInternals } from './types';

export interface ScriptUpdateOutcome {
  skipDefaultUpdate: boolean;
}

export interface ScriptDeathOutcome {
  handled: boolean;
  skipDefault: boolean;
}

export interface ScriptPointerEvent {
  wx: number;
  wy: number;
  screenX: number;
  screenY: number;
  button: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  attackMove: boolean;
  fromTouch?: boolean;
  anchorScreenX?: number;
  anchorScreenY?: number;
  anchorWx?: number;
  anchorWy?: number;
}

export interface ScriptVisionCircle {
  x: number;
  y: number;
  radius: number;
}

export interface ScriptVNode {
  tag: string;
  props?: Record<string, unknown> | null;
  children?: ScriptVChild[];
}

export type ScriptVChild =
  | ScriptVNode
  | string
  | number
  | boolean
  | null
  | undefined
  | ScriptVChild[];

export interface ScriptStorageApi {
  get: <T = unknown>(key: string, fallback?: T) => T | undefined;
  set: (key: string, value: unknown) => void;
  remove: (key: string) => void;
}

export function createGameStorage(gameId: string): ScriptStorageApi {
  const safeId = gameId || 'default';
  const prefix = `cartridge_map_storage_v1:${safeId}:`;
  const legacyPrefix = `2dmoba_map_storage_v1:${safeId}:`;
  return {
    get<T = unknown>(key: string, fallback?: T): T | undefined {
      if (typeof localStorage === 'undefined' || !key) return fallback;
      try {
        const raw =
          localStorage.getItem(prefix + key) ?? localStorage.getItem(legacyPrefix + key);
        if (raw === null) return fallback;
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    set(key: string, value: unknown): void {
      if (typeof localStorage === 'undefined' || !key) return;
      try {
        localStorage.setItem(prefix + key, JSON.stringify(value));
      } catch {
        // Ignore storage quota errors
      }
    },
    remove(key: string): void {
      if (typeof localStorage === 'undefined' || !key) return;
      try {
        localStorage.removeItem(prefix + key);
      } catch {
        // Ignore storage errors
      }
    },
  };
}

export interface ScriptScreenContext {
  h: (
    tag: string,
    props?: Record<string, unknown> | null,
    ...children: ScriptVChild[]
  ) => ScriptVNode;
  screenId: string;
  screenNode?: unknown;
  gameData: typeof GAME_DATA;
  data: Record<string, unknown>;
  isEditorTest: boolean;
  isBuiltInGame: boolean;
  state: Record<string, unknown>;
  setState: (
    patch: Record<string, unknown> | ((prev: Record<string, unknown>) => Record<string, unknown>)
  ) => void;
  keyBindings: Record<string, string>;
  isFullscreen: boolean;
  fullscreenError: string;
  toggleFullscreen: () => void;
  getSprite: (key: string) => string;
  getThumb: () => string;
  formatKeyShort: (key: string) => string;
  resolveEl: (
    elementId: string,
    defaults: {
      className: string;
      text?: string;
      spriteKey?: string;
      signal?: string;
      defaultAction?: () => void;
    }
  ) => {
    visible: boolean;
    className: string;
    text: string;
    spriteKey?: string;
    onClickSignal?: string;
    onClick: () => void;
  };
  emit: (signal: string, payload?: unknown) => void;
  storage: ScriptStorageApi;
  playerConfigs: Record<string, unknown>;
  heroConfigs: Record<string, unknown>;
  worldTilesX: number;
  worldTilesY: number;
  obstacles: unknown[];
}

export interface CompiledScriptModule {
  name: string;
  onGameStart?: (api: GameScriptApi) => void;
  onRestoreMatch?: (api: GameScriptApi) => void;
  onUpdate?: (api: GameScriptApi, dt: number) => { skipDefaultUpdate?: boolean } | boolean | void;
  onAfterUpdate?: (api: GameScriptApi, dt: number) => void;
  onHeroUpdate?: (api: GameScriptApi, hero: HeroEntity, dt: number, stats: EffectiveStats) => void;
  onCreepAttack?: (api: GameScriptApi, creep: CombatEntity, target: CombatEntity) => void;
  onTowerSelectTarget?: (api: GameScriptApi, tower: CombatEntity) => CombatEntity | null | undefined;
  onTickAI?: (api: GameScriptApi, dt: number) => boolean | void;
  onPointUnsafeForAi?: (api: GameScriptApi, hero: HeroEntity, x: number, y: number) => boolean | void;
  onGetEffectiveStats?: (api: GameScriptApi, hero: HeroEntity, stats: EffectiveStats) => void;
  onAutoAttack?: (
    api: GameScriptApi,
    src: HeroEntity,
    tgt: CombatEntity | null,
    stats: EffectiveStats,
    isAttackInPlace: boolean
  ) => boolean | void;
  onProjectileHit?: (
    api: GameScriptApi,
    proj: Projectile,
    tgt: CombatEntity | null,
    srcEntity: CombatEntity | { team: Team },
    impactPoint?: Point
  ) => boolean | void;
  onCastAbility?: (
    api: GameScriptApi,
    hero: HeroEntity,
    key: AbilityKey,
    wx: number,
    wy: number,
    stats: EffectiveStats
  ) => boolean | void;
  onFinishDash?: (
    api: GameScriptApi,
    hero: HeroEntity,
    dash: HeroDash,
    stats: EffectiveStats
  ) => boolean | void;
  onTryAutoCast?: (api: GameScriptApi, hero: HeroEntity, stats: EffectiveStats) => boolean | void;
  onUnitDamaged?: (
    api: GameScriptApi,
    src: CombatEntity | { team: Team } | null,
    tgt: CombatEntity,
    amount: number,
    type: 'physical' | 'magic' | 'true',
    actualDmg: number
  ) => void;
  onModifyArmor?: (
    api: GameScriptApi,
    tgt: CombatEntity,
    armor: number,
    damageType: 'physical' | 'magic' | 'true'
  ) => number | void;
  onUnitDeath?: (
    api: GameScriptApi,
    unit: CombatEntity,
    killer: CombatEntity | { team: Team } | null
  ) => { handled?: boolean; skipDefault?: boolean } | boolean | void;
  onGetBuybackCost?: (api: GameScriptApi, hero: HeroEntity) => number | undefined;
  onBuyback?: (api: GameScriptApi, hero: HeroEntity) => boolean | undefined;
  onGroundClick?: (
    api: GameScriptApi,
    wx: number,
    wy: number,
    button: number,
    isAttackMove: boolean
  ) => boolean | void;
  onPointerDown?: (api: GameScriptApi, ev: ScriptPointerEvent) => boolean | void;
  onPointerMove?: (api: GameScriptApi, ev: ScriptPointerEvent) => void;
  onPointerUp?: (api: GameScriptApi, ev: ScriptPointerEvent) => void;
  onWheel?: (
    api: GameScriptApi,
    ev: { deltaX: number; deltaY: number; screenX: number; screenY: number; shiftKey: boolean }
  ) => boolean | void;
  onMinimapClick?: (api: GameScriptApi, wx: number, wy: number, button: number) => boolean | void;
  onHudAction?: (api: GameScriptApi, actionId: string, payload?: unknown) => boolean | void;
  onCollectFogVision?: (api: GameScriptApi, circles: ScriptVisionCircle[]) => void;
  onKeyDown?: (api: GameScriptApi, key: string, event: KeyboardEvent) => boolean | void;
  onGamepadButton?: (
    api: GameScriptApi,
    action: string,
    buttonIndex: number
  ) => boolean | void;
  onRenderWorld?: (
    api: GameScriptApi,
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number
  ) => void;
  onRenderScreen?: (
    api: GameScriptApi,
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number
  ) => void;
  onRenderMinimap?: (
    api: GameScriptApi,
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    worldWidth: number,
    worldHeight: number
  ) => void;
  onScreenInit?: (
    screenId: string,
    ctx: ScriptScreenContext
  ) => Record<string, unknown> | void;
  renderUiScreen?: (
    screenId: string,
    ctx: ScriptScreenContext
  ) => ScriptVNode | null | undefined;
  onScreenKeyDown?: (
    screenId: string,
    event: KeyboardEvent,
    ctx: ScriptScreenContext
  ) => boolean | void;
}

export interface GameScriptApi {
  engine: EngineInternals;
  map: typeof GAME_DATA;
  data: Record<string, unknown>;
  settings: ReturnType<typeof getGameSettings>;
  world: {
    width: number;
    height: number;
    cellSize: number;
    blueFountain: typeof BLUE_FOUNTAIN;
    redFountain: typeof RED_FOUNTAIN;
    blueForge: typeof BLUE_FORGE_POS;
    redForge: typeof RED_FORGE_POS;
    blueTower: typeof BLUE_TOWER_POS;
    redTower: typeof RED_TOWER_POS;
  };
  state: Record<string, unknown>;
  playerConfigs: typeof PLAYER_CONFIGS;
  heroConfigs: typeof PLAYER_CONFIGS;
  heroes: EngineInternals['heroes'];
  minions: EngineInternals['minions'];
  creeps: EngineInternals['creeps'];
  towers: EngineInternals['towers'];
  obstacles: EngineInternals['obstacles'];
  goldMines: EngineInternals['goldMines'];
  projectiles: EngineInternals['projectiles'];
  traps: EngineInternals['traps'];
  zones: EngineInternals['zones'];
  slashes: EngineInternals['slashes'];
  player: HeroEntity;
  enemy: HeroEntity;
  difficulty: EngineInternals['difficulty'];
  matchTime: number;
  dist: typeof dist;
  clamp: typeof clamp;
  nextId: typeof nextId;
  findById: (id: string) => CombatEntity | undefined;
  findNearestEnemy: EngineInternals['findNearestEnemy'];
  findLowestHpEnemy: EngineInternals['findLowestHpEnemy'];
  unitsInRadius: EngineInternals['unitsInRadius'];
  clampWalkable: EngineInternals['clampWalkable'];
  findPath: (x1: number, y1: number, x2: number, y2: number) => Point[];
  setTileWalkable: (col: number, row: number, walkable: boolean) => void;
  setCamera: (x: number, y: number) => void;
  isWorldPosVisibleToPlayer: (wx: number, wy: number) => boolean;
  isWorldPosExploredByPlayer: (wx: number, wy: number) => boolean;
  isEntityVisibleToPlayer: (e: CombatEntity) => boolean;
  getTeamSpawnAnchor: typeof getTeamSpawnAnchor;
  respawnHeroAtFountain: (h: HeroEntity) => void;
  respawnHeroAtPosition: EngineInternals['respawnHeroAtPosition'];
  getEffectiveStats: EngineInternals['getEffectiveStats'];
  setHeroPath: EngineInternals['setHeroPath'];
  dealDamage: EngineInternals['dealDamage'];
  applySlow: EngineInternals['applySlow'];
  applyRoot: EngineInternals['applyRoot'];
  applyStun: EngineInternals['applyStun'];
  knockback: EngineInternals['knockback'];
  cancelRecall: EngineInternals['cancelRecall'];
  castAbility: EngineInternals['castAbility'];
  assignMinionLanePath: EngineInternals['assignMinionLanePath'];
  resolveNearestLane: EngineInternals['resolveNearestLane'];
  spawnBurst: EngineInternals['spawnBurst'];
  spawnParticleBurst: EngineInternals['spawnParticleBurst'];
  addFloatingText: EngineInternals['addFloatingText'];
  addKillFeed: EngineInternals['addKillFeed'];
  endMatch: EngineInternals['endMatch'];
  dispatchActionTrigger: (eventType: TriggerType, ctx: ActionTriggerContext) => void;
  sfx: typeof sfx;
  worldToScreen: (wx: number, wy: number, viewW: number, viewH: number) => Point;
  screenToWorld: (sx: number, sy: number, viewW: number, viewH: number) => Point;
  getSprite: (key: string) => HTMLCanvasElement | undefined;
  drawSprite: (
    ctx: CanvasRenderingContext2D,
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    centered?: boolean
  ) => void;
  isHero: typeof isHero;
  isMinion: typeof isMinion;
  isCreep: typeof isCreep;
  isTower: typeof isTower;
  gameOptions: Record<string, string | number | boolean>;
  storage: ScriptStorageApi;
  touchMove: { dx: number; dy: number } | null;
  gamepadMove: { dx: number; dy: number } | null;
  gamepadStick: { dx: number; dy: number } | null;
  gamepadDpad: { up: boolean; down: boolean; left: boolean; right: boolean } | null;
  gamepadAim: { dx: number; dy: number } | null;
  keyboardMove: EngineInternals['keyboardMove'];
  viewW: number;
  viewH: number;
  claimGamepadMove: () => void;
  openCharacterCreator: (options?: OpenCreatorRequest) => boolean;
  getSavedCharacter: () => SavedCharacterAppearance | null;
  setSavedCharacter: (appearance: SavedCharacterAppearance | null) => void;
  drawCharacter: (
    ctx: CanvasRenderingContext2D,
    appearance: SavedCharacterAppearance | null | undefined,
    x: number,
    y: number,
    w: number,
    h: number,
    expression?: string,
    centered?: boolean
  ) => boolean;
  playStoryScene: (
    sceneId: string,
    options?: Omit<PlayStoryRequest, 'sceneId'>
  ) => boolean;
  stopStoryScene: () => void;
  isStoryPlaying: () => boolean;
  getStoryFlag: (id: string) => StoryFlagValue | undefined;
  setStoryFlag: (id: string, value: StoryFlagValue) => void;
}

function buildScriptApi(engine: EngineInternals): GameScriptApi {
  return {
    engine,
    map: GAME_DATA,
    get data() {
      return (GAME_DATA.data ?? {}) as Record<string, unknown>;
    },
    settings: getGameSettings(GAME_DATA),
    world: {
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
      cellSize: CELL_SIZE,
      blueFountain: BLUE_FOUNTAIN,
      redFountain: RED_FOUNTAIN,
      blueForge: BLUE_FORGE_POS,
      redForge: RED_FORGE_POS,
      blueTower: BLUE_TOWER_POS,
      redTower: RED_TOWER_POS,
    },
    state: engine.scriptState,
    get gameOptions() {
      return engine.gameOptions;
    },
    storage: createGameStorage(GAME_DATA.id),
    playerConfigs: PLAYER_CONFIGS,
    heroConfigs: PLAYER_CONFIGS,
    heroes: engine.heroes,
    minions: engine.minions,
    creeps: engine.creeps,
    towers: engine.towers,
    obstacles: engine.obstacles,
    goldMines: engine.goldMines,
    projectiles: engine.projectiles,
    traps: engine.traps,
    zones: engine.zones,
    slashes: engine.slashes,
    get player() {
      return engine.getPlayer();
    },
    get enemy() {
      return engine.getEnemy();
    },
    difficulty: engine.difficulty,
    matchTime: engine.matchTime,
    dist,
    clamp,
    nextId,
    findById: (id) => engine.findById(id),
    findNearestEnemy: (src, range, includeTowers, includeNeutral) =>
      engine.findNearestEnemy(src, range, includeTowers, includeNeutral),
    findLowestHpEnemy: (src, range, includeTowers, includeNeutral) =>
      engine.findLowestHpEnemy(src, range, includeTowers, includeNeutral),
    unitsInRadius: (x, y, r, friendlyTeam) => engine.unitsInRadius(x, y, r, friendlyTeam),
    clampWalkable: (wx, wy, radius) => engine.clampWalkable(wx, wy, radius),
    findPath: (x1, y1, x2, y2) => engine.findPath(x1, y1, x2, y2),
    setTileWalkable: (col, row, walkable) => engine.setTileWalkable(col, row, walkable),
    setCamera: (x, y) => engine.setCamera(x, y, engine.lastViewW, engine.lastViewH),
    isWorldPosVisibleToPlayer: (wx, wy) => engine.isWorldPosVisibleToPlayer(wx, wy),
    isWorldPosExploredByPlayer: (wx, wy) => engine.isWorldPosExploredByPlayer(wx, wy),
    isEntityVisibleToPlayer: (e) => engine.isEntityVisibleToPlayer(e),
    getTeamSpawnAnchor,
    respawnHeroAtFountain: (h) => respawnHeroAtFountain(engine, h),
    respawnHeroAtPosition: (h, x, y) => engine.respawnHeroAtPosition(h, x, y),
    getEffectiveStats: (hero) => engine.getEffectiveStats(hero),
    setHeroPath: (hero, gx, gy) => engine.setHeroPath(hero, gx, gy),
    dealDamage: (src, tgt, amount, type) => engine.dealDamage(src, tgt, amount, type),
    applySlow: (t, amt, dur) => engine.applySlow(t, amt, dur),
    applyRoot: (t, dur) => engine.applyRoot(t, dur),
    applyStun: (t, dur) => engine.applyStun(t, dur),
    knockback: (t, fx, fy, power) => engine.knockback(t, fx, fy, power),
    cancelRecall: (hero, label) => engine.cancelRecall(hero, label),
    castAbility: (hero, key, wx, wy) => engine.castAbility(hero, key, wx, wy),
    assignMinionLanePath: (m, preferredPathId, preferredPointIndex) =>
      engine.assignMinionLanePath(m, preferredPathId, preferredPointIndex),
    resolveNearestLane: (x, y) => engine.resolveNearestLane(x, y),
    spawnBurst: (x, y, color, count) => engine.spawnBurst(x, y, color, count),
    spawnParticleBurst: (x, y, overrides, count) =>
      engine.spawnParticleBurst(x, y, overrides, count),
    addFloatingText: (x, y, text, color, scale) => engine.addFloatingText(x, y, text, color, scale),
    addKillFeed: (text) => engine.addKillFeed(text),
    endMatch: (title, reason) => engine.endMatch(title, reason),
    dispatchActionTrigger: (eventType, ctx) => engine.dispatchActionTrigger(eventType, ctx),
    sfx,
    worldToScreen: (wx, wy, viewW, viewH) =>
      worldToScreen(wx, wy, engine.camX, engine.camY, viewW, viewH),
    screenToWorld: (sx, sy, viewW, viewH) =>
      screenToWorld(sx, sy, engine.camX, engine.camY, viewW, viewH),
    getSprite: (key) => getSpriteCanvas(key),
    drawSprite: (ctx, key, x, y, w, h, centered = true) => {
      const sp = getSpriteCanvas(key);
      if (!sp) return;
      ctx.imageSmoothingEnabled = false;
      if (centered) ctx.drawImage(sp, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
      else ctx.drawImage(sp, Math.round(x), Math.round(y), w, h);
    },
    isHero,
    isMinion,
    isCreep,
    isTower,
    get touchMove() {
      return engine.touchMove;
    },
    get gamepadMove() {
      return engine.gamepadMove;
    },
    get gamepadStick() {
      return engine.gamepadStickMove;
    },
    get gamepadDpad() {
      return engine.gamepadDpad;
    },
    get gamepadAim() {
      return engine.gamepadAim;
    },
    get keyboardMove() {
      return engine.keyboardMove;
    },
    get viewW() {
      return engine.lastViewW;
    },
    get viewH() {
      return engine.lastViewH;
    },
    claimGamepadMove: () => {
      engine.scriptClaimedGamepadMove = true;
    },
    openCharacterCreator: (options?: OpenCreatorRequest) => {
      const storage = createGameStorage(GAME_DATA.id);
      const current =
        (engine.scriptState.__savedCharacter as SavedCharacterAppearance | undefined) ??
        storage.get<SavedCharacterAppearance>('character_appearance') ??
        null;
      return runtimeOverlays.openCreator({
        initial: current,
        ...(options ?? {}),
        onComplete: (appearance) => {
          engine.scriptState.__savedCharacter = appearance;
          storage.set('character_appearance', appearance);
          options?.onComplete?.(appearance);
        },
      });
    },
    getSavedCharacter: () => {
      const storage = createGameStorage(GAME_DATA.id);
      return (
        (engine.scriptState.__savedCharacter as SavedCharacterAppearance | undefined) ??
        storage.get<SavedCharacterAppearance>('character_appearance') ??
        null
      );
    },
    setSavedCharacter: (appearance) => {
      const storage = createGameStorage(GAME_DATA.id);
      if (appearance) {
        engine.scriptState.__savedCharacter = appearance;
        storage.set('character_appearance', appearance);
      } else {
        delete engine.scriptState.__savedCharacter;
        storage.remove('character_appearance');
      }
    },
    drawCharacter: (ctx, appearance, x, y, w, h, expression = 'neutral', centered = true) => {
      const cfg = GAME_DATA.characterCreator;
      if (!cfg || !appearance) return false;
      const comp = compositeCharacterCanvas(cfg, appearance, getSpriteCanvas, { expression });
      if (!comp) return false;
      ctx.imageSmoothingEnabled = false;
      if (centered) ctx.drawImage(comp, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
      else ctx.drawImage(comp, Math.round(x), Math.round(y), w, h);
      return true;
    },
    playStoryScene: (sceneId, options) => {
      const flagsMap = (engine.scriptState.__storyFlags ?? {}) as Record<string, StoryFlagValue>;
      return runtimeOverlays.playStory({
        sceneId,
        flags: options?.flags ?? flagsMap,
        onTrigger: (trigger) => {
          if (trigger.kind === 'play_sfx' && trigger.target) {
            const fn = (sfx as unknown as Record<string, unknown>)[trigger.target];
            if (typeof fn === 'function') fn();
          }
          options?.onTrigger?.(trigger);
        },
        onComplete: (finalFlags, skipped) => {
          engine.scriptState.__storyFlags = { ...flagsMap, ...finalFlags };
          options?.onComplete?.(finalFlags, skipped);
        },
      });
    },
    stopStoryScene: () => {
      runtimeOverlays.stopStory();
    },
    isStoryPlaying: () => runtimeOverlays.isStoryPlaying(),
    getStoryFlag: (id) => {
      const flagsMap = (engine.scriptState.__storyFlags ?? {}) as Record<string, StoryFlagValue>;
      return flagsMap[id];
    },
    setStoryFlag: (id, value) => {
      const prev = (engine.scriptState.__storyFlags ?? {}) as Record<string, StoryFlagValue>;
      engine.scriptState.__storyFlags = { ...prev, [id]: value };
    },
  };
}

function transpileMapScriptSource(rawCode: string): string {
  const exportedNames = new Set<string>();

  let body = rawCode
    .replace(/^\s*export\s+default\s+/gm, 'exports.default = ')
    .replace(/^\s*export\s+((?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm, (_m, kw, name) => {
      exportedNames.add(name);
      return `${kw} ${name}`;
    })
    .replace(/^\s*export\s+(const|let|var)\s+([A-Za-z_$][\w$]*)/gm, (_m, decl, name) => {
      exportedNames.add(name);
      return `${decl} ${name}`;
    })
    .replace(/^\s*export\s*\{([^}]*)\}\s*;?/gm, (_m, list: string) => {
      const assignments: string[] = [];
      for (const rawPart of list.split(',')) {
        const part = rawPart.trim();
        if (!part) continue;
        const aliasMatch = /^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/.exec(part);
        if (aliasMatch) {
          assignments.push(`if (typeof ${aliasMatch[1]} !== 'undefined') exports.${aliasMatch[2]} = ${aliasMatch[1]};`);
        } else if (/^[A-Za-z_$][\w$]*$/.test(part)) {
          assignments.push(`if (typeof ${part} !== 'undefined') exports.${part} = ${part};`);
        }
      }
      return assignments.join('\n');
    });

  if (exportedNames.size > 0) {
    const trailingExports = Array.from(exportedNames)
      .map((name) => `if (typeof ${name} !== 'undefined') exports.${name} = ${name};`)
      .join('\n');
    body = `${body}\n${trailingExports}`;
  }

  return body;
}

export class ScriptRuntime {
  private modules: CompiledScriptModule[] = [];
  private failedHooks = new Set<string>();
  compileErrors: Record<string, string> = {};

  compileScripts(scripts?: Record<string, string>): void {
    this.modules = [];
    this.failedHooks.clear();
    this.compileErrors = {};
    if (!scripts) return;

    const sortedEntries = Object.entries(scripts).sort(([a], [b]) => a.localeCompare(b));
    for (const [name, source] of sortedEntries) {
      if (typeof source !== 'string' || source.trim().length === 0) continue;
      if (name.endsWith('.json') || name.endsWith('.md')) continue;
      try {
        const transformed = transpileMapScriptSource(source);
        const moduleObj: { exports: Record<string, unknown> } = { exports: {} };
        const gameData = (GAME_DATA.data ?? {}) as Record<string, unknown>;
        const factory = new Function('module', 'exports', 'gameData', transformed);
        factory(moduleObj, moduleObj.exports, gameData);

        const defaultExport =
          moduleObj.exports.default && typeof moduleObj.exports.default === 'object'
            ? (moduleObj.exports.default as Record<string, unknown>)
            : {};
        const merged = { ...defaultExport, ...moduleObj.exports };

        const compiled: CompiledScriptModule = { name };
        const hookKeys: (keyof Omit<CompiledScriptModule, 'name'>)[] = [
          'onGameStart',
          'onRestoreMatch',
          'onUpdate',
          'onAfterUpdate',
          'onHeroUpdate',
          'onCreepAttack',
          'onTowerSelectTarget',
          'onTickAI',
          'onPointUnsafeForAi',
          'onGetEffectiveStats',
          'onAutoAttack',
          'onProjectileHit',
          'onCastAbility',
          'onFinishDash',
          'onTryAutoCast',
          'onUnitDamaged',
          'onModifyArmor',
          'onUnitDeath',
          'onGetBuybackCost',
          'onBuyback',
          'onGroundClick',
          'onPointerDown',
          'onPointerMove',
          'onPointerUp',
          'onWheel',
          'onMinimapClick',
          'onHudAction',
          'onCollectFogVision',
          'onKeyDown',
          'onGamepadButton',
          'onRenderWorld',
          'onRenderScreen',
          'onRenderMinimap',
          'onScreenInit',
          'renderUiScreen',
          'onScreenKeyDown',
        ];
        for (const hook of hookKeys) {
          const candidate = merged[hook];
          if (typeof candidate === 'function') {
            (compiled as unknown as Record<string, unknown>)[hook] = candidate;
          }
        }
        this.modules.push(compiled);
      } catch (err) {
        this.compileErrors[name] = err instanceof Error ? err.message : String(err);
      }
    }
  }

  hasAnyScripts(): boolean {
    return this.modules.length > 0;
  }

  hasScreenRenderer(): boolean {
    return this.modules.some((m) => typeof m.renderUiScreen === 'function');
  }

  private callHook<K extends keyof Omit<CompiledScriptModule, 'name'>, R = unknown>(
    hook: K,
    invoker: (mod: CompiledScriptModule) => R
  ): R[] {
    const results: R[] = [];
    for (const mod of this.modules) {
      const fn = mod[hook];
      if (typeof fn !== 'function') continue;
      const failKey = `${mod.name}:${hook}`;
      if (this.failedHooks.has(failKey)) continue;
      try {
        results.push(invoker(mod));
      } catch (err) {
        this.failedHooks.add(failKey);
        this.compileErrors[failKey] = err instanceof Error ? err.message : String(err);
      }
    }
    return results;
  }

  onGameStart(engine: EngineInternals): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onGameStart', (mod) => mod.onGameStart?.(api));
  }

  onRestoreMatch(engine: EngineInternals): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onRestoreMatch', (mod) => mod.onRestoreMatch?.(api));
  }

  onUpdate(engine: EngineInternals, dt: number): ScriptUpdateOutcome {
    if (this.modules.length === 0) return { skipDefaultUpdate: false };
    const api = buildScriptApi(engine);
    let skipDefaultUpdate = false;
    const results = this.callHook('onUpdate', (mod) => mod.onUpdate?.(api, dt));
    for (const res of results) {
      if (res === true || (res && typeof res === 'object' && res.skipDefaultUpdate === true)) {
        skipDefaultUpdate = true;
      }
    }
    return { skipDefaultUpdate };
  }

  onAfterUpdate(engine: EngineInternals, dt: number): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onAfterUpdate', (mod) => mod.onAfterUpdate?.(api, dt));
  }

  onHeroUpdate(engine: EngineInternals, hero: HeroEntity, dt: number, stats: EffectiveStats): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onHeroUpdate', (mod) => mod.onHeroUpdate?.(api, hero, dt, stats));
  }

  onCreepAttack(engine: EngineInternals, creep: CombatEntity, target: CombatEntity): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onCreepAttack', (mod) => mod.onCreepAttack?.(api, creep, target));
  }

  onTowerSelectTarget(engine: EngineInternals, tower: CombatEntity): { handled: boolean; target: CombatEntity | null } {
    const api = buildScriptApi(engine);
    for (const mod of this.modules) {
      if (typeof mod.onTowerSelectTarget !== 'function') continue;
      const failKey = `${mod.name}:onTowerSelectTarget`;
      if (this.failedHooks.has(failKey)) continue;
      try {
        const res = mod.onTowerSelectTarget(api, tower);
        if (res !== undefined) {
          return { handled: true, target: res ?? null };
        }
      } catch (err) {
        this.failedHooks.add(failKey);
        this.compileErrors[failKey] = err instanceof Error ? err.message : String(err);
      }
    }
    return { handled: false, target: null };
  }

  onTickAI(engine: EngineInternals, dt: number): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onTickAI', (mod) => mod.onTickAI?.(api, dt));
    return results.some((res) => res === true);
  }

  onPointUnsafeForAi(
    engine: EngineInternals,
    hero: HeroEntity,
    x: number,
    y: number
  ): { handled: boolean; unsafe: boolean } {
    if (this.modules.length === 0) return { handled: false, unsafe: false };
    const api = buildScriptApi(engine);
    let handled = false;
    let unsafe = false;
    const results = this.callHook('onPointUnsafeForAi', (mod) => mod.onPointUnsafeForAi?.(api, hero, x, y));
    for (const res of results) {
      if (typeof res === 'boolean') {
        handled = true;
        if (res) unsafe = true;
      }
    }
    return { handled, unsafe };
  }

  onGetEffectiveStats(engine: EngineInternals, hero: HeroEntity, stats: EffectiveStats): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onGetEffectiveStats', (mod) => mod.onGetEffectiveStats?.(api, hero, stats));
  }

  onAutoAttack(
    engine: EngineInternals,
    src: HeroEntity,
    tgt: CombatEntity | null,
    stats: EffectiveStats,
    isAttackInPlace: boolean
  ): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onAutoAttack', (mod) =>
      mod.onAutoAttack?.(api, src, tgt, stats, isAttackInPlace)
    );
    return results.some((res) => res === true);
  }

  onProjectileHit(
    engine: EngineInternals,
    proj: Projectile,
    tgt: CombatEntity | null,
    srcEntity: CombatEntity | { team: Team },
    impactPoint?: Point
  ): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onProjectileHit', (mod) =>
      mod.onProjectileHit?.(api, proj, tgt, srcEntity, impactPoint)
    );
    return results.some((res) => res === true);
  }

  onCastAbility(
    engine: EngineInternals,
    hero: HeroEntity,
    key: AbilityKey,
    wx: number,
    wy: number,
    stats: EffectiveStats
  ): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onCastAbility', (mod) =>
      mod.onCastAbility?.(api, hero, key, wx, wy, stats)
    );
    return results.some((res) => res === true);
  }

  onFinishDash(
    engine: EngineInternals,
    hero: HeroEntity,
    dash: HeroDash,
    stats: EffectiveStats
  ): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onFinishDash', (mod) => mod.onFinishDash?.(api, hero, dash, stats));
    return results.some((res) => res === true);
  }

  onTryAutoCast(engine: EngineInternals, hero: HeroEntity, stats: EffectiveStats): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onTryAutoCast', (mod) => mod.onTryAutoCast?.(api, hero, stats));
    return results.some((res) => res === true);
  }

  onUnitDamaged(
    engine: EngineInternals,
    src: CombatEntity | { team: Team } | null,
    tgt: CombatEntity,
    amount: number,
    type: 'physical' | 'magic' | 'true',
    actualDmg: number
  ): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onUnitDamaged', (mod) =>
      mod.onUnitDamaged?.(api, src, tgt, amount, type, actualDmg)
    );
  }

  onModifyArmor(
    engine: EngineInternals,
    tgt: CombatEntity,
    baseArmor: number,
    damageType: 'physical' | 'magic' | 'true'
  ): number {
    if (this.modules.length === 0) return baseArmor;
    const api = buildScriptApi(engine);
    let currentArmor = baseArmor;
    for (const mod of this.modules) {
      if (typeof mod.onModifyArmor !== 'function') continue;
      const failKey = `${mod.name}:onModifyArmor`;
      if (this.failedHooks.has(failKey)) continue;
      try {
        const res = mod.onModifyArmor(api, tgt, currentArmor, damageType);
        if (typeof res === 'number' && Number.isFinite(res)) {
          currentArmor = res;
        }
      } catch (err) {
        this.failedHooks.add(failKey);
        this.compileErrors[failKey] = err instanceof Error ? err.message : String(err);
      }
    }
    return currentArmor;
  }

  onUnitDeath(
    engine: EngineInternals,
    unit: CombatEntity,
    killer: CombatEntity | { team: Team } | null
  ): ScriptDeathOutcome {
    if (this.modules.length === 0) return { handled: false, skipDefault: false };
    const api = buildScriptApi(engine);
    let handled = false;
    let skipDefault = false;
    const results = this.callHook('onUnitDeath', (mod) => mod.onUnitDeath?.(api, unit, killer));
    for (const res of results) {
      if (res === true) {
        handled = true;
      } else if (res && typeof res === 'object') {
        if (res.handled) handled = true;
        if (res.skipDefault) {
          handled = true;
          skipDefault = true;
        }
      }
    }
    return { handled, skipDefault };
  }

  onGetBuybackCost(engine: EngineInternals, hero: HeroEntity): number | null {
    if (this.modules.length === 0) return null;
    const api = buildScriptApi(engine);
    const results = this.callHook('onGetBuybackCost', (mod) => mod.onGetBuybackCost?.(api, hero));
    for (const res of results) {
      if (typeof res === 'number' && Number.isFinite(res)) return Math.max(0, Math.round(res));
    }
    return null;
  }

  onBuyback(engine: EngineInternals, hero: HeroEntity): boolean | null {
    if (this.modules.length === 0) return null;
    const api = buildScriptApi(engine);
    const results = this.callHook('onBuyback', (mod) => mod.onBuyback?.(api, hero));
    for (const res of results) {
      if (typeof res === 'boolean') return res;
    }
    return null;
  }

  onGroundClick(
    engine: EngineInternals,
    wx: number,
    wy: number,
    button: number,
    isAttackMove: boolean
  ): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onGroundClick', (mod) =>
      mod.onGroundClick?.(api, wx, wy, button, isAttackMove)
    );
    return results.some((res) => res === true);
  }

  onPointerDown(engine: EngineInternals, ev: ScriptPointerEvent): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onPointerDown', (mod) => mod.onPointerDown?.(api, ev));
    return results.some((res) => res === true);
  }

  onPointerMove(engine: EngineInternals, ev: ScriptPointerEvent): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onPointerMove', (mod) => mod.onPointerMove?.(api, ev));
  }

  onPointerUp(engine: EngineInternals, ev: ScriptPointerEvent): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onPointerUp', (mod) => mod.onPointerUp?.(api, ev));
  }

  onWheel(
    engine: EngineInternals,
    ev: { deltaX: number; deltaY: number; screenX: number; screenY: number; shiftKey: boolean }
  ): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onWheel', (mod) => mod.onWheel?.(api, ev));
    return results.some((res) => res === true);
  }

  onMinimapClick(engine: EngineInternals, wx: number, wy: number, button: number): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onMinimapClick', (mod) =>
      mod.onMinimapClick?.(api, wx, wy, button)
    );
    return results.some((res) => res === true);
  }

  onHudAction(engine: EngineInternals, actionId: string, payload?: unknown): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onHudAction', (mod) =>
      mod.onHudAction?.(api, actionId, payload)
    );
    return results.some((res) => res === true);
  }

  onCollectFogVision(engine: EngineInternals, circles: ScriptVisionCircle[]): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onCollectFogVision', (mod) => mod.onCollectFogVision?.(api, circles));
  }

  onKeyDown(engine: EngineInternals, key: string, event: KeyboardEvent): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onKeyDown', (mod) => mod.onKeyDown?.(api, key, event));
    return results.some((res) => res === true);
  }

  onGamepadButton(engine: EngineInternals, action: string, buttonIndex: number): boolean {
    if (this.modules.length === 0) return false;
    const api = buildScriptApi(engine);
    const results = this.callHook('onGamepadButton', (mod) =>
      mod.onGamepadButton?.(api, action, buttonIndex)
    );
    return results.some((res) => res === true);
  }

  onRenderWorld(
    engine: EngineInternals,
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number
  ): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onRenderWorld', (mod) => mod.onRenderWorld?.(api, ctx, viewW, viewH));
  }

  onRenderScreen(
    engine: EngineInternals,
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number
  ): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onRenderScreen', (mod) => mod.onRenderScreen?.(api, ctx, canvasW, canvasH));
  }

  onRenderMinimap(
    engine: EngineInternals,
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    worldWidth: number,
    worldHeight: number
  ): void {
    if (this.modules.length === 0) return;
    const api = buildScriptApi(engine);
    this.callHook('onRenderMinimap', (mod) =>
      mod.onRenderMinimap?.(api, ctx, width, height, worldWidth, worldHeight)
    );
  }

  callScreenInit(
    screenId: string,
    ctx: ScriptScreenContext
  ): Record<string, unknown> | undefined {
    if (this.modules.length === 0) return undefined;
    const results = this.callHook('onScreenInit', (mod) =>
      mod.onScreenInit?.(screenId, ctx)
    );
    let merged: Record<string, unknown> | undefined;
    for (const res of results) {
      if (res && typeof res === 'object') {
        merged = { ...(merged ?? {}), ...res };
      }
    }
    return merged;
  }

  renderUiScreen(screenId: string, ctx: ScriptScreenContext): ScriptVNode | null {
    if (this.modules.length === 0) return null;
    const results = this.callHook('renderUiScreen', (mod) =>
      mod.renderUiScreen?.(screenId, ctx)
    );
    for (const res of results) {
      if (res && typeof res === 'object' && typeof res.tag === 'string') {
        return res;
      }
    }
    return null;
  }

  callScreenKeyDown(
    screenId: string,
    event: KeyboardEvent,
    ctx: ScriptScreenContext
  ): boolean {
    if (this.modules.length === 0) return false;
    const results = this.callHook('onScreenKeyDown', (mod) =>
      mod.onScreenKeyDown?.(screenId, event, ctx)
    );
    return results.some((res) => res === true);
  }
}
