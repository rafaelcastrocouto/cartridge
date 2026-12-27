import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getGameObstacles,
  GameData,
  resolveHeroConfigsFromGameData,
  WORLD_TILES_X,
  WORLD_TILES_Y,
} from '../app/constants';
import type { Engine } from '../app/engine';
import {
  createGameStorage,
  type ScriptScreenContext,
  type ScriptVChild,
  type ScriptVNode,
} from '../app/engine/scripts';
import { formatKeyShort } from '../app/keybindings';
import { getGameSheetSpriteDataUrl, getSpriteDataUrl, hasGameSheetSprite } from '../app/sprites';
import type { KeyBindings } from '../app/types';
import { resolveUiElementOverride } from '../app/uiDomRuntime';
import { type UiScreenNodeDef, uiSignalBus } from '../app/uiFlow';
import { CustomUiElements } from './CustomUiElements';
import { isBuiltInGameId, GamePreview } from './GamePreview';

const ATLAS_THUMB_CACHE = new Map<string, string>();

const SAFE_TAGS = new Set([
  'div',
  'section',
  'header',
  'aside',
  'main',
  'nav',
  'h1',
  'h2',
  'h3',
  'h4',
  'p',
  'span',
  'button',
  'img',
  'strong',
  'em',
  'small',
  'label',
  'ul',
  'li',
  'svg',
  'path',
  'circle',
  'rect',
  'g',
  'br',
  'hr',
]);

const SAFE_PROPS = new Set([
  'key',
  'className',
  'id',
  'role',
  'title',
  'type',
  'disabled',
  'src',
  'alt',
  'width',
  'height',
  'viewBox',
  'd',
  'cx',
  'cy',
  'r',
  'x',
  'y',
  'fill',
  'stroke',
  'strokeWidth',
  'transform',
  'referrerPolicy',
  'tabIndex',
  'aria-label',
  'aria-pressed',
  'aria-hidden',
  'aria-selected',
  'aria-expanded',
  'aria-controls',
  'data-gamepad-scope',
  'data-gamepad-default',
  'data-gamepad-back',
  'data-gamepad-start',
  'style',
  'onClick',
  'onKeyDown',
  'onMouseEnter',
  'onMouseLeave',
]);

const VOID_TAGS = new Set(['img', 'br', 'hr']);

function isSafeImageSrc(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  );
}

function sanitizeProps(
  tag: string,
  rawProps?: Record<string, unknown> | null
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!rawProps || typeof rawProps !== 'object') return out;
  for (const [k, v] of Object.entries(rawProps)) {
    if (v === undefined) continue;
    if (!SAFE_PROPS.has(k)) continue;
    if (k === 'src' && tag === 'img' && !isSafeImageSrc(v)) continue;
    if (k === 'style') {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        out.style = v;
      }
      continue;
    }
    if ((k === 'onClick' || k === 'onKeyDown' || k === 'onMouseEnter' || k === 'onMouseLeave') && typeof v !== 'function') {
      continue;
    }
    out[k] = v;
  }
  return out;
}

function createVNode(
  tag: string,
  props?: Record<string, unknown> | null,
  ...children: ScriptVChild[]
): ScriptVNode {
  return { tag, props: props ?? null, children };
}

function renderVChild(
  child: ScriptVChild,
  gameData: GameData,
  screenNode: UiScreenNodeDef | undefined,
  pathKey: string
): React.ReactNode {
  if (child === null || child === undefined || typeof child === 'boolean') return null;
  if (typeof child === 'string' || typeof child === 'number') return child;
  if (Array.isArray(child)) {
    return child.map((item, idx) =>
      renderVChild(item, gameData, screenNode, `${pathKey}.${idx}`)
    );
  }
  if (typeof child !== 'object' || typeof child.tag !== 'string') return null;

  const { tag, props, children } = child;
  const reactKey =
    props && (typeof props.key === 'string' || typeof props.key === 'number')
      ? String(props.key)
      : pathKey;

  if (tag === '__map_preview__') {
    const className = typeof props?.className === 'string' ? props.className : '';
    return <GamePreview key={reactKey} gameData={gameData} className={className} />;
  }
  if (tag === '__custom_ui__') {
    return <CustomUiElements key={reactKey} screen={screenNode} />;
  }
  if (!SAFE_TAGS.has(tag)) return null;

  const safeProps = sanitizeProps(tag, props);
  safeProps.key = reactKey;

  if (VOID_TAGS.has(tag)) {
    return React.createElement(tag, safeProps);
  }
  const renderedChildren = (children ?? []).map((c, idx) =>
    renderVChild(c, gameData, screenNode, `${reactKey}.${idx}`)
  );
  return React.createElement(tag, safeProps, ...renderedChildren);
}

interface ScriptScreenHostProps {
  engine: Engine;
  screenId: string;
  screenNode?: UiScreenNodeDef;
  gameData: GameData;
  isEditorTest: boolean;
  controlledState?: Record<string, unknown>;
  keyBindings: KeyBindings;
  isFullscreen: boolean;
  fullscreenError: string;
  onToggleFullscreen: () => void;
  onEmitSignal?: (signal: string, payload?: unknown) => void;
}

export const ScriptScreenHost: React.FC<ScriptScreenHostProps> = ({
  engine,
  screenId,
  screenNode,
  gameData,
  isEditorTest,
  controlledState,
  keyBindings,
  isFullscreen,
  fullscreenError,
  onToggleFullscreen,
  onEmitSignal,
}) => {
  const [localState, setLocalState] = useState<Record<string, unknown>>({});
  const localStateRef = useRef<Record<string, unknown>>({});
  localStateRef.current = localState;

  const controlledRef = useRef<Record<string, unknown>>({});
  controlledRef.current = controlledState ?? {};

  const thumbKey = gameData.thumbSprite?.trim() ?? '';
  const hasCustomOverride = Boolean(thumbKey && gameData.customSprites?.[thumbKey]);
  const useGlobalSheetThumb = Boolean(
    thumbKey && !hasCustomOverride && isBuiltInGameId(gameData.id) && hasGameSheetSprite(thumbKey)
  );
  const directThumbSrc = thumbKey
    ? hasCustomOverride
      ? gameData.customSprites![thumbKey]
      : useGlobalSheetThumb
        ? getGameSheetSpriteDataUrl(thumbKey)
        : getSpriteDataUrl(thumbKey)
    : '';
  const atlasCacheKey =
    !directThumbSrc && !useGlobalSheetThumb && thumbKey && gameData.atlasImageDataUrl
      ? `${gameData.id}:${thumbKey}:${gameData.atlasImageDataUrl.length}`
      : '';
  const [atlasThumbSrc, setAtlasThumbSrc] = useState<string>(() =>
    atlasCacheKey ? ATLAS_THUMB_CACHE.get(atlasCacheKey) ?? '' : ''
  );

  useEffect(() => {
    if (!atlasCacheKey || !thumbKey || !gameData.atlasImageDataUrl) {
      setAtlasThumbSrc('');
      return;
    }
    const cached = ATLAS_THUMB_CACHE.get(atlasCacheKey);
    if (cached) {
      setAtlasThumbSrc(cached);
      return;
    }
    const entry = gameData.atlasLayout?.sprites?.find((s) => s.key === thumbKey);
    if (!entry || typeof Image === 'undefined' || typeof document === 'undefined') {
      setAtlasThumbSrc('');
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const cv = document.createElement('canvas');
      cv.width = entry.w;
      cv.height = entry.h;
      const cx = cv.getContext('2d');
      if (!cx) return;
      cx.imageSmoothingEnabled = false;
      cx.drawImage(img, entry.x, entry.y, entry.w, entry.h, 0, 0, entry.w, entry.h);
      const url = cv.toDataURL();
      ATLAS_THUMB_CACHE.set(atlasCacheKey, url);
      setAtlasThumbSrc(url);
    };
    img.src = gameData.atlasImageDataUrl;
    return () => {
      cancelled = true;
    };
  }, [atlasCacheKey, thumbKey, gameData.atlasImageDataUrl, gameData.atlasLayout]);

  const thumbSrc = directThumbSrc || atlasThumbSrc;

  const storage = useMemo(() => createGameStorage(gameData.id), [gameData.id]);
  const playerConfigs = useMemo(
    () => resolveHeroConfigsFromGameData(gameData) as unknown as Record<string, unknown>,
    [gameData]
  );
  const obstacles = useMemo(() => getGameObstacles(gameData), [gameData]);
  const worldTilesX = gameData.world?.tilesX || gameData.terrain[0]?.length || WORLD_TILES_X;
  const worldTilesY = gameData.world?.tilesY || gameData.terrain.length || WORLD_TILES_Y;
  const isBuiltInGame = isBuiltInGameId(gameData.id);

  const setState = useCallback(
    (
      patch:
        | Record<string, unknown>
        | ((prev: Record<string, unknown>) => Record<string, unknown>)
    ) => {
      setLocalState((prev) => {
        const nextPatch = typeof patch === 'function' ? patch({ ...prev, ...controlledRef.current }) : patch;
        const next = { ...prev, ...nextPatch };
        localStateRef.current = next;
        return next;
      });
    },
    []
  );

  const emit = useCallback(
    (signal: string, payload?: unknown) => {
      if (onEmitSignal) {
        onEmitSignal(signal, payload);
      } else {
        uiSignalBus.emit(screenId, signal, payload);
      }
    },
    [onEmitSignal, screenId]
  );

  const getSprite = useCallback(
    (key: string): string => {
      if (!key) return '';
      return gameData.customSprites?.[key] ?? getSpriteDataUrl(key) ?? '';
    },
    [gameData.customSprites]
  );

  const resolveEl = useCallback(
    (
      elementId: string,
      defaults: {
        className: string;
        text?: string;
        spriteKey?: string;
        signal?: string;
        defaultAction?: () => void;
      }
    ) => resolveUiElementOverride(screenNode, elementId, defaults),
    [screenNode]
  );

  const buildContext = useCallback(
    (stateSnapshot: Record<string, unknown>): ScriptScreenContext => ({
      h: createVNode,
      screenId,
      screenNode,
      gameData,
      data: (gameData.data ?? {}) as Record<string, unknown>,
      isEditorTest,
      isBuiltInGame,
      state: stateSnapshot,
      setState,
      keyBindings: keyBindings as unknown as Record<string, string>,
      isFullscreen,
      fullscreenError,
      toggleFullscreen: onToggleFullscreen,
      getSprite,
      getThumb: () => thumbSrc,
      formatKeyShort,
      resolveEl,
      emit,
      storage,
      playerConfigs,
      heroConfigs: playerConfigs,
      worldTilesX,
      worldTilesY,
      obstacles,
    }),
    [
      screenId,
      screenNode,
      gameData,
      isEditorTest,
      isBuiltInGame,
      setState,
      keyBindings,
      isFullscreen,
      fullscreenError,
      onToggleFullscreen,
      getSprite,
      thumbSrc,
      resolveEl,
      emit,
      storage,
      playerConfigs,
      worldTilesX,
      worldTilesY,
      obstacles,
    ]
  );

  useEffect(() => {
    const initCtx = buildContext({ ...controlledRef.current });
    const initResult = engine.initScriptUiScreen(screenId, initCtx) ?? {};
    localStateRef.current = initResult;
    setLocalState(initResult);
    // Re-run only when game or screen identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, gameData.id, screenId]);

  const ctxRef = useRef<ScriptScreenContext | null>(null);
  const mergedState = { ...localState, ...(controlledState ?? {}) };
  const ctx = buildContext(mergedState);
  ctxRef.current = ctx;

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (!ctxRef.current) return;
      engine.handleScriptUiScreenKeyDown(screenId, ev, ctxRef.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, screenId]);

  const vnode = engine.renderScriptUiScreen(screenId, ctx);
  if (!vnode) return null;
  return <>{renderVChild(vnode, gameData, screenNode, screenId)}</>;
};
