import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GamepadSimulatorOverlay } from './components/GamepadSimulatorOverlay';
import { GameHud, HudSnapshot } from './components/GameHud';
import { LoadMenu } from './components/LoadMenu';
import { GameEditorMenu } from './components/gameEditor/GameEditorMenu';
import { GameSelectMenu } from './components/GameSelectMenu';
import { OptionsModal } from './components/OptionsModal';
import { ScreenTransitionOverlay } from './components/ScreenTransitionOverlay';
import { ScriptScreenHost } from './components/ScriptScreenHost';
import { ScriptTrustModal } from './components/ScriptTrustModal';
import { StartMenu } from './components/StartMenu';
import { CharacterCreatorOverlay } from './components/CharacterCreatorOverlay';
import { StoryCutsceneOverlay } from './components/StoryCutsceneOverlay';
import {
  runtimeOverlays,
  type OpenCreatorRequest,
  type PlayStoryRequest,
} from './app/runtimeOverlays';
import type { SavedCharacterAppearance } from './app/characterCreator';
import { compileScopedThemeCss, createDefaultThemeConfig } from './app/gameTheme';
import { trustGameScripts } from './app/scriptTrust';
import {
  applyGameData,
  cloneGameData,
  DEFAULT_EDITOR_GAME,
  DEFAULT_GAME_DATA,
  EMPTY_GAME_DATA,
  getGameSettings,
  GAME_DATA,
  GameData,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './app/constants';
import {
  deleteCustomGame,
  getGameById,
  getGames,
  InGameEntry,
  saveCustomGame,
} from './app/gameStorage';
import { getGameScale, screenToWorld } from './app/camera';
import { Engine } from './app/engine';
import { getConnectedGamepadNames, pollGamepads } from './app/gamepadInput';
import { gamepadSimulator } from './app/gamepadSimulator';
import { gamepadUiNav } from './app/gamepadUiNav';
import {
  applyBottomHudPrefsToDocument,
  applyUiThemeToDocument,
  loadGamepadBindings,
  loadGameKeyBindings,
  loadOptionsPrefs,
  mouseButtonToKey,
  ResolvedUiTheme,
  resolveUiTheme,
  saveGamepadBindings,
  saveGameKeyBindings,
  saveOptionsPrefs,
  UiThemeMode,
  UserOptionsPrefs,
} from './app/keybindings';
import { renderGame, renderMinimap } from './app/renderer';
import {
  analyzeAndApplyImport,
  createSavedMatchRecord,
  deleteSavedMatch,
  exportSavesToFile,
  ImportConflict,
  ImportConflictResolution,
  loadSavedMatches,
  resolveImportConflict,
} from './app/saveStorage';
import {
  getDefaultGameOptionValues,
  loadGameOptionValues,
  OptionValue,
  GameOptionValues,
  saveGameOptionValues,
} from './app/gameOptionsStorage';
import gameSpriteCollectionUrl from '../assets/sprite-collection.png';
import particleSpritesUrl from '../assets/particle-sprites.png';
import spriteCollectionUrl from '../games/empty/empty-sprite-collection.png';
import { sfx } from './app/sound';
import {
  ensureSpritesInitialized,
  getSpriteDataUrl,
  subscribeSpritesUpdated,
} from './app/sprites';
import {
  cloneUiFlowGraph,
  getLiveUiFlowGraph,
  getUiScreenNode,
  mergeShellAndGameUiFlow,
  subscribeUiFlowUpdated,
  UiFlowGraph,
  uiSignalBus,
} from './app/uiFlow';
import { screenTransitionBus } from './app/screenTransition';
import { buildHudSnapshot, syncAudioPrefs } from './app/hudSnapshot';
import {
  AbilityKey,
  ChessColor,
  ChessDifficulty,
  ChessMode,
  Difficulty,
  GamepadBindings,
  GamePhase,
  HeroId,
  KeyBindings,
  RtsFactionId,
  SavedMatchRecord,
} from './app/types';

const AUTO_FULLSCREEN_MEDIA_QUERY = '(max-width: 560px), (max-height: 500px)';

ensureSpritesInitialized(spriteCollectionUrl, gameSpriteCollectionUrl, particleSpritesUrl);

export default function App() {
  const appRootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new Engine();
  }

  const mousePosRef = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const viewSizeRef = useRef({ w: window.innerWidth, h: window.innerHeight });
  const customTestGameRef = useRef<GameData | null>(null);
  const keysDownRef = useRef<Record<string, boolean>>({});
  const mouseHoldRef = useRef<{
    button: number | null;
    startX: number;
    startY: number;
    startedOnEnemy: boolean;
    dragging: boolean;
  }>({
    button: null,
    startX: 0,
    startY: 0,
    startedOnEnemy: false,
    dragging: false,
  });
  const touchPanRef = useRef<{
    id: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    id: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });
  const twoFingerSelectRef = useRef<{
    active: boolean;
    id1: number | null;
    id2: number | null;
    lastX1: number;
    lastY1: number;
    lastX2: number;
    lastY2: number;
    waitAllUp: boolean;
  }>({
    active: false,
    id1: null,
    id2: null,
    lastX1: 0,
    lastY1: 0,
    lastX2: 0,
    lastY2: 0,
    waitAllUp: false,
  });
  const lastTouchTimeRef = useRef(0);
  const middleCamPanRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
  }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const minimapDragRef = useRef<{
    active: boolean;
    rect: DOMRect | null;
  }>({
    active: false,
    rect: null,
  });

  const [phase, setPhase] = useState<GamePhase>('START_MENU');
  const [inGames, setInGames] = useState<InGameEntry[]>(() => getGames());
  const [selectedGameId, setSelectedGameId] = useState(DEFAULT_GAME_DATA.id);
  const [activeGameData, setActiveMapData] = useState<GameData>(() => cloneGameData(DEFAULT_GAME_DATA));
  const [editorMapTitle, setEditorMapTitle] = useState<string>(DEFAULT_EDITOR_GAME.name);

  const isActiveGameThemePhase =
    phase === 'HERO_SELECT' ||
    phase === 'FACTION_SELECT' ||
    phase === 'STAGE_SELECT' ||
    phase === 'CHESS_SETUP' ||
    phase === 'GAME_SETUP' ||
    phase === 'PLAYING' ||
    phase === 'PAUSED' ||
    phase === 'GAME_OVER';
  const activeGameThemeCss = useMemo(() => {
    if (!isActiveGameThemePhase) return '';
    return compileScopedThemeCss(
      activeGameData.theme ?? createDefaultThemeConfig('solid'),
      'data-game-theme-scope'
    );
  }, [isActiveGameThemePhase, activeGameData.theme]);

  const [liveUiFlow, setLiveUiFlow] = useState<UiFlowGraph>(() => getLiveUiFlowGraph());
  const effectiveUiFlow = mergeShellAndGameUiFlow(liveUiFlow, activeGameData.uiFlow);
  const startMenuNode = getUiScreenNode(effectiveUiFlow, 'start_menu');
  const chooseMapNode = getUiScreenNode(effectiveUiFlow, 'choose_game');
  const chooseHeroNode = getUiScreenNode(effectiveUiFlow, 'choose_hero');
  const chooseFactionNode = getUiScreenNode(effectiveUiFlow, 'choose_faction');
  const chooseStageNode = getUiScreenNode(effectiveUiFlow, 'choose_stage');
  const chooseChessNode = getUiScreenNode(effectiveUiFlow, 'choose_chess_mode');
  const chooseMapModeNode = getUiScreenNode(effectiveUiFlow, 'choose_game_mode');
  const loadMenuNode = getUiScreenNode(effectiveUiFlow, 'load_menu');
  const inGameNode = getUiScreenNode(effectiveUiFlow, 'in_game');
  const shopDrawerNode = getUiScreenNode(effectiveUiFlow, 'shop_drawer');
  const buybackBannerNode = getUiScreenNode(effectiveUiFlow, 'buyback_banner');
  const pauseModalNode = getUiScreenNode(effectiveUiFlow, 'pause_modal');
  const gameOverModalNode = getUiScreenNode(effectiveUiFlow, 'game_over_modal');
  const optionsModalNode = getUiScreenNode(effectiveUiFlow, 'options_modal');
  const gamepadSimulatorNode = getUiScreenNode(effectiveUiFlow, 'gamepad_simulator');

  const [selectedHero, setSelectedHero] = useState<HeroId>(() => {
    const raw = getUiScreenNode(getLiveUiFlowGraph(), 'choose_hero')?.params?.defaultHero;
    if (typeof raw === 'string' && raw.trim().length > 0) return raw as HeroId;
    return (Object.keys(GAME_DATA.playerConfigs ?? GAME_DATA.heroConfigs ?? {})[0] ?? '') as HeroId;
  });
  const [selectedFaction, setSelectedFaction] = useState<RtsFactionId>(() => {
    const raw = getUiScreenNode(getLiveUiFlowGraph(), 'choose_faction')?.params?.defaultFaction;
    return raw === 'undead' ? 'undead' : 'human';
  });
  const [selectedStage, setSelectedStage] = useState<number>(() => {
    const raw = Number(getUiScreenNode(getLiveUiFlowGraph(), 'choose_stage')?.params?.defaultStage);
    return Number.isFinite(raw) && raw >= 1 ? Math.round(raw) : 1;
  });
  const [selectedChessMode, setSelectedChessMode] = useState<ChessMode>('ai');
  const [selectedChessDifficulty, setSelectedChessDifficulty] = useState<ChessDifficulty>('club');
  const [selectedChessColor, setSelectedChessColor] = useState<ChessColor>('w');
  const [selectedMapSetupConfig, setSelectedMapSetupConfig] = useState<Record<string, unknown>>(
    {}
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>(() => {
    const raw = getUiScreenNode(getLiveUiFlowGraph(), 'choose_hero')?.params?.defaultDifficulty;
    return raw === 'acolyte' || raw === 'champion' || raw === 'titan' ? raw : 'champion';
  });
  const [shopOpen, setShopOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [savedMatches, setSavedMatches] = useState<SavedMatchRecord[]>(() => loadSavedMatches());
  const [saveNotice, setSaveNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [fullscreenError, setFullscreenError] = useState('');
  const [fps, setFps] = useState(0);
  const [keyBindings, setKeyBindings] = useState<KeyBindings>(() =>
    loadGameKeyBindings(DEFAULT_GAME_DATA.id, DEFAULT_GAME_DATA.controlBindings)
  );
  const [gamepadBindings, setGamepadBindings] = useState<GamepadBindings>(() =>
    loadGamepadBindings(DEFAULT_GAME_DATA.id, DEFAULT_GAME_DATA.controlBindings)
  );
  const [connectedGamepads, setConnectedGamepads] = useState<string[]>(() =>
    getConnectedGamepadNames()
  );
  const [optionsPrefs, setOptionsPrefs] = useState<UserOptionsPrefs>(() => {
    const initial = loadOptionsPrefs();
    syncAudioPrefs(initial);
    applyUiThemeToDocument(initial.uiTheme);
    applyBottomHudPrefsToDocument(initial);
    return initial;
  });
  const [resolvedUiTheme, setResolvedUiTheme] = useState<ResolvedUiTheme>(() =>
    resolveUiTheme(optionsPrefs.uiTheme)
  );
  const [spriteRevision, setSpriteRevision] = useState(0);
  const [hud, setHud] = useState<HudSnapshot>(() => buildHudSnapshot(engineRef.current!));
  const [activeCreatorReq, setActiveCreatorReq] = useState<OpenCreatorRequest | null>(null);
  const [activeStoryReq, setActiveStoryReq] = useState<PlayStoryRequest | null>(null);
  const [pendingScriptApproval, setPendingScriptApproval] = useState<{
    gameData: GameData;
    scriptNames: string[];
  } | null>(null);

  useEffect(() => {
    const engine = engineRef.current!;
    engine.onUntrustedScriptsBlocked = (gameData, scriptNames) => {
      setPendingScriptApproval({ gameData, scriptNames });
    };
    return () => {
      engine.onUntrustedScriptsBlocked = null;
    };
  }, []);

  useEffect(() => {
    setResolvedUiTheme(applyUiThemeToDocument(optionsPrefs.uiTheme));
    if (optionsPrefs.uiTheme !== 'system' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = () => {
      setResolvedUiTheme(applyUiThemeToDocument('system'));
    };
    mq.addEventListener('change', onSchemeChange);
    return () => mq.removeEventListener('change', onSchemeChange);
  }, [optionsPrefs.uiTheme]);

  useEffect(() => {
    return subscribeUiFlowUpdated((next) => {
      setLiveUiFlow(cloneUiFlowGraph(next));
    });
  }, []);

  useEffect(() => {
    uiSignalBus.setTransitionHandler((transition, conn, commit) => {
      screenTransitionBus.trigger(transition, commit, {
        sourceLabel: conn.sourceId,
        targetLabel: conn.targetId,
      });
    });
    return () => {
      uiSignalBus.setTransitionHandler(null);
    };
  }, []);

  useEffect(() => {
    return subscribeSpritesUpdated(() => setSpriteRevision((r) => r + 1));
  }, []);

  useEffect(() => {
    runtimeOverlays.setListener({
      onOpenCreator: (req) => setActiveCreatorReq(req),
      onCloseCreator: () => setActiveCreatorReq(null),
      onPlayStory: (req) => setActiveStoryReq(req),
      onStopStory: () => setActiveStoryReq(null),
    });
    return () => {
      runtimeOverlays.setListener(null);
      runtimeOverlays.setStoryPlaying(false);
    };
  }, []);

  const customOptionDefs = optionsModalNode?.customOptions ?? [];
  const customOptionDefsKey = JSON.stringify(customOptionDefs);
  const [customGameOptions, setCustomGameOptions] = useState<GameOptionValues>(() => {
    const initial = loadGameOptionValues(DEFAULT_GAME_DATA.id, []);
    return initial;
  });

  const controlBindingsKey = JSON.stringify(activeGameData.controlBindings ?? null);
  useEffect(() => {
    setKeyBindings(loadGameKeyBindings(activeGameData.id, activeGameData.controlBindings));
    setGamepadBindings(loadGamepadBindings(activeGameData.id, activeGameData.controlBindings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGameData.id, controlBindingsKey]);

  const syncEngineFromGameOptions = useCallback((values: GameOptionValues) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.gameOptions = { ...values };
    if (typeof values.autoCastE === 'boolean') {
      eng.autoCastThirdSkill = values.autoCastE;
    }
    if (typeof values.cameraPanEnabled === 'boolean') {
      eng.cameraPanEnabled = values.cameraPanEnabled;
    } else {
      eng.cameraPanEnabled = false;
    }
    if (typeof values.cameraPanAmount === 'number' && Number.isFinite(values.cameraPanAmount)) {
      eng.cameraPanAmount = Math.max(0.25, Math.min(2.0, values.cameraPanAmount));
    } else {
      eng.cameraPanAmount = 1.0;
    }
  }, []);

  useEffect(() => {
    const loaded = loadGameOptionValues(activeGameData.id, customOptionDefs);
    setCustomGameOptions(loaded);
    syncEngineFromGameOptions(loaded);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGameData.id, customOptionDefsKey, syncEngineFromGameOptions]);

  const handleUpdateCustomGameOption = useCallback(
    (id: string, value: OptionValue) => {
      setCustomGameOptions((prev) => {
        const next: GameOptionValues = { ...prev, [id]: value };
        saveGameOptionValues(activeGameData.id, next);
        syncEngineFromGameOptions(next);
        return next;
      });
    },
    [activeGameData.id, syncEngineFromGameOptions]
  );

  const handleResetCustomMapOptions = useCallback(() => {
    const defaults = getDefaultGameOptionValues(optionsModalNode?.customOptions ?? []);
    setCustomGameOptions(defaults);
    saveGameOptionValues(activeGameData.id, defaults);
    syncEngineFromGameOptions(defaults);
  }, [activeGameData.id, optionsModalNode?.customOptions, syncEngineFromGameOptions]);

  const effectiveTopSwapped = Boolean(customGameOptions.topSwapped);
  const effectiveBottomSwapped = Boolean(customGameOptions.bottomSwapped);
  const effectiveAutoCastE =
    typeof customGameOptions.autoCastE === 'boolean' ? customGameOptions.autoCastE : false;

  useEffect(() => {
    let title = 'CARTRIDGE';
    if (phase === 'EDITOR') {
      const name = editorMapTitle.trim();
      if (name) title = `CARTRIDGE - ${name}`;
    } else if (phase === 'PLAYING' || phase === 'PAUSED' || phase === 'GAME_OVER') {
      const name = activeGameData.name.trim();
      if (name) title = `CARTRIDGE - ${name}`;
    }
    document.title = title;
  }, [phase, activeGameData.name, editorMapTitle]);

  const keyBindingsRef = useRef<KeyBindings>(keyBindings);
  keyBindingsRef.current = keyBindings;
  const gamepadBindingsRef = useRef<GamepadBindings>(gamepadBindings);
  gamepadBindingsRef.current = gamepadBindings;
  const optionsPrefsRef = useRef<UserOptionsPrefs>(optionsPrefs);
  optionsPrefsRef.current = optionsPrefs;
  const optionsOpenRef = useRef<boolean>(optionsOpen);
  optionsOpenRef.current = optionsOpen;
  const shopOpenRef = useRef<boolean>(shopOpen);
  shopOpenRef.current = shopOpen;
  const selectedHeroRef = useRef<HeroId>(selectedHero);
  selectedHeroRef.current = selectedHero;
  const selectedFactionRef = useRef<RtsFactionId>(selectedFaction);
  selectedFactionRef.current = selectedFaction;
  const selectedStageRef = useRef<number>(selectedStage);
  selectedStageRef.current = selectedStage;
  const selectedChessModeRef = useRef<ChessMode>(selectedChessMode);
  selectedChessModeRef.current = selectedChessMode;
  const selectedChessDifficultyRef = useRef<ChessDifficulty>(selectedChessDifficulty);
  selectedChessDifficultyRef.current = selectedChessDifficulty;
  const selectedChessColorRef = useRef<ChessColor>(selectedChessColor);
  selectedChessColorRef.current = selectedChessColor;
  const selectedMapSetupConfigRef = useRef<Record<string, unknown>>(selectedMapSetupConfig);
  selectedMapSetupConfigRef.current = selectedMapSetupConfig;
  const selectedDifficultyRef = useRef<Difficulty>(selectedDifficulty);
  selectedDifficultyRef.current = selectedDifficulty;
  const hudSyncIntervalSecRef = useRef<number>(0.08);
  hudSyncIntervalSecRef.current = Math.max(
    0.016,
    (Number(inGameNode?.params?.hudSyncIntervalMs) || 80) / 1000
  );
  const autoPauseOnBlurRef = useRef<boolean>(true);
  autoPauseOnBlurRef.current = inGameNode?.params?.autoPauseOnBlur !== false;
  const prevPlayerDeadRef = useRef<boolean>(false);
  const prevPhaseRef = useRef<GamePhase>(phase);
  const prevGamepadButtonsRef = useRef<Set<number>>(new Set());
  const pendingGamepadEdgeRef = useRef<Set<number>>(new Set());
  const scriptCapturedPointerRef = useRef<boolean>(false);

  const handleUpdateKeyBindings = useCallback(
    (next: KeyBindings) => {
      setKeyBindings(next);
      saveGameKeyBindings(activeGameData.id, next);
    },
    [activeGameData.id]
  );

  const handleUpdateGamepadBindings = useCallback(
    (next: GamepadBindings) => {
      setGamepadBindings(next);
      saveGamepadBindings(activeGameData.id, next);
    },
    [activeGameData.id]
  );

  const enterFullscreen = useCallback(() => {
    if (document.fullscreenElement) return;
    if (!document.documentElement.requestFullscreen) {
      setFullscreenError('Fullscreen is not supported by this browser.');
      return;
    }
    setFullscreenError('');
    void document.documentElement.requestFullscreen().catch((error: unknown) => {
      setFullscreenError(
        error instanceof Error
          ? `Could not enter fullscreen: ${error.message}`
          : 'Could not enter fullscreen.'
      );
    });
  }, []);

  const enterFullscreenOnCompactScreen = useCallback(() => {
    if (window.matchMedia(AUTO_FULLSCREEN_MEDIA_QUERY).matches) {
      enterFullscreen();
    }
  }, [enterFullscreen]);

  const handleUpdateOptions = useCallback((next: UserOptionsPrefs) => {
    const previousFullscreen = optionsPrefsRef.current.fullscreen;
    optionsPrefsRef.current = next;
    setOptionsPrefs(next);
    saveOptionsPrefs(next);
    syncAudioPrefs(next);
    setResolvedUiTheme(applyUiThemeToDocument(next.uiTheme));
    applyBottomHudPrefsToDocument(next);
    if (next.fullscreen !== previousFullscreen) {
      setFullscreenError('');
      const updateFullscreen = async () => {
        try {
          if (next.fullscreen) {
            if (!document.documentElement.requestFullscreen) {
              throw new Error('Fullscreen is not supported by this browser.');
            }
            await document.documentElement.requestFullscreen();
          } else if (document.fullscreenElement) {
            await document.exitFullscreen();
          }
        } catch (error) {
          const actualFullscreen = Boolean(document.fullscreenElement);
          const reverted = { ...optionsPrefsRef.current, fullscreen: actualFullscreen };
          optionsPrefsRef.current = reverted;
          setOptionsPrefs(reverted);
          saveOptionsPrefs(reverted);
          setFullscreenError(
            error instanceof Error
              ? `Could not change fullscreen: ${error.message}`
              : 'Could not change fullscreen.'
          );
        }
      };
      void updateFullscreen();
    }
  }, []);

  const handleCycleUiTheme = useCallback(() => {
    const currentResolved = resolveUiTheme(optionsPrefsRef.current.uiTheme);
    const nextTheme: UiThemeMode = currentResolved === 'dark' ? 'light' : 'dark';
    handleUpdateOptions({ ...optionsPrefsRef.current, uiTheme: nextTheme });
    sfx.uiConfirm();
  }, [handleUpdateOptions]);

  const syncUiFromEngine = useCallback(() => {
    const engine = engineRef.current!;
    setPhase(engine.phase);
    setHud(buildHudSnapshot(engine));
  }, []);

  const getGameStageCount = useCallback((map: GameData): number => {
    const ss = (map.data as Record<string, unknown> | undefined)?.STAGE_SELECT as
      | { stages?: unknown[] }
      | undefined;
    return Array.isArray(ss?.stages) && ss.stages.length > 0 ? ss.stages.length : 1;
  }, []);

  const activateMap = useCallback((nextMap: GameData) => {
    const cloned = cloneGameData(nextMap);
    applyGameData(cloned);
    engineRef.current?.rebuildGame();
    engineRef.current?.compileScripts();
    setActiveMapData(cloned);
  }, []);

  const handleStartMatch = useCallback(
    (
      heroId: HeroId = selectedHero,
      diff: Difficulty = selectedDifficulty,
      customMap?: GameData,
      faction?: RtsFactionId,
      stageId?: number,
      chessConfig?: {
        chessMode?: ChessMode;
        chessDifficulty?: ChessDifficulty;
        chessPlayerColor?: ChessColor;
      },
      extraScriptInit?: Record<string, unknown>
    ) => {
      const engine = engineRef.current!;
      const fallbackMap =
        activeGameData.id === selectedGameId ? activeGameData : getGameById(selectedGameId);
      const mapToUse = customMap ?? customTestGameRef.current ?? fallbackMap;
      if (customMap) {
        customTestGameRef.current = cloneGameData(customMap);
      }
      activateMap(mapToUse);
      enterFullscreenOnCompactScreen();
      setShopOpen(false);
      setOptionsOpen(false);
      setSaveNotice(null);
      const hasFactionScreen = Boolean(
        mapToUse.uiFlow?.screens?.some((s) => s.id === 'choose_faction')
      );
      const hasStageScreen = Boolean(
        mapToUse.uiFlow?.screens?.some((s) => s.id === 'choose_stage')
      );
      const hasChessScreen = Boolean(
        mapToUse.uiFlow?.screens?.some((s) => s.id === 'choose_chess_mode')
      );
      const hasMapModeScreen = Boolean(
        mapToUse.uiFlow?.screens?.some((s) => s.id === 'choose_game_mode')
      );
      const scriptInit: Record<string, unknown> = {};
      if (faction || hasFactionScreen) {
        scriptInit.playerFaction = faction ?? selectedFactionRef.current;
      }
      if (stageId !== undefined || hasStageScreen) {
        const maxStage = getGameStageCount(mapToUse);
        const resolvedStage = Math.max(
          1,
          Math.min(maxStage, Math.round(stageId ?? selectedStageRef.current))
        );
        scriptInit.stageId = resolvedStage;
        selectedStageRef.current = resolvedStage;
        setSelectedStage(resolvedStage);
      }
      if (chessConfig || hasChessScreen) {
        const resolvedMode = chessConfig?.chessMode ?? selectedChessModeRef.current;
        const resolvedDiff = chessConfig?.chessDifficulty ?? selectedChessDifficultyRef.current;
        const resolvedColor = chessConfig?.chessPlayerColor ?? selectedChessColorRef.current;
        scriptInit.chessMode = resolvedMode;
        scriptInit.chessDifficulty = resolvedDiff;
        scriptInit.chessPlayerColor = resolvedColor;
        selectedChessModeRef.current = resolvedMode;
        selectedChessDifficultyRef.current = resolvedDiff;
        selectedChessColorRef.current = resolvedColor;
        setSelectedChessMode(resolvedMode);
        setSelectedChessDifficulty(resolvedDiff);
        setSelectedChessColor(resolvedColor);
      }
      if (hasMapModeScreen) {
        if (selectedMapSetupConfigRef.current.__mapId === mapToUse.id) {
          Object.assign(scriptInit, selectedMapSetupConfigRef.current);
        } else {
          const setupParams = getUiScreenNode(
            mergeShellAndGameUiFlow(liveUiFlow, mapToUse.uiFlow),
            'choose_game_mode'
          )?.params;
          const defaults =
            setupParams && typeof setupParams.defaults === 'object' && setupParams.defaults !== null
              ? (setupParams.defaults as Record<string, unknown>)
              : {};
          const hydratedCfg = { ...defaults, __mapId: mapToUse.id };
          selectedMapSetupConfigRef.current = hydratedCfg;
          setSelectedMapSetupConfig(hydratedCfg);
          Object.assign(scriptInit, hydratedCfg);
        }
      }
      if (extraScriptInit) {
        Object.assign(scriptInit, extraScriptInit);
        if (hasMapModeScreen) {
          const merged = { ...selectedMapSetupConfigRef.current, ...extraScriptInit, __mapId: mapToUse.id };
          selectedMapSetupConfigRef.current = merged;
          setSelectedMapSetupConfig(merged);
        }
      }
      const initialScriptState = Object.keys(scriptInit).length > 0 ? scriptInit : undefined;
      engine.startNewMatch(heroId, diff, 'PLAYING', mapToUse.id, initialScriptState);
      engine.updateCamera(0, viewSizeRef.current.w, viewSizeRef.current.h);
      syncUiFromEngine();
    },
    [
      activeGameData,
      activateMap,
      selectedHero,
      selectedDifficulty,
      selectedGameId,
      syncUiFromEngine,
      enterFullscreenOnCompactScreen,
      getGameStageCount,
      liveUiFlow,
    ]
  );

  const handleOpenLoadMenu = useCallback(() => {
    const engine = engineRef.current!;
    customTestGameRef.current = null;
    activateMap(getGameById('single-lane'));
    setSavedMatches(loadSavedMatches());
    engine.phase = 'LOAD_MENU';
    setShopOpen(false);
    setOptionsOpen(false);
    syncUiFromEngine();
  }, [activateMap, syncUiFromEngine]);

  const handleOpenMapSelect = useCallback(() => {
    const engine = engineRef.current!;
    customTestGameRef.current = null;
    const maps = getGames();
    setInGames(maps);
    const selectableGames = maps.filter((entry) => entry.gameData.id !== EMPTY_GAME_DATA.id);
    const activeId = selectableGames.some((entry) => entry.gameData.id === selectedGameId)
      ? selectedGameId
      : selectableGames.find((entry) => entry.gameData.id === DEFAULT_GAME_DATA.id)?.gameData.id ??
        selectableGames[0]?.gameData.id ??
        DEFAULT_GAME_DATA.id;
    setSelectedGameId(activeId);
    activateMap(getGameById(activeId));
    engine.phase = 'GAME_SELECT';
    setShopOpen(false);
    setOptionsOpen(false);
    syncUiFromEngine();
  }, [activateMap, selectedGameId, syncUiFromEngine]);

  const handleSelectGame = useCallback(
    (gameId: string) => {
      setSelectedGameId(gameId);
      activateMap(getGameById(gameId));
    },
    [activateMap]
  );

  const handleOpenMapEditor = useCallback(() => {
    const engine = engineRef.current!;
    engine.phase = 'EDITOR';
    setShopOpen(false);
    setOptionsOpen(false);
    syncUiFromEngine();
  }, [syncUiFromEngine]);

  const openSetupPhase = useCallback(
    (
      phase: 'HERO_SELECT' | 'FACTION_SELECT' | 'STAGE_SELECT' | 'CHESS_SETUP' | 'GAME_SETUP',
      beforeEnter?: (resolvedMap: GameData, mergedFlow: UiFlowGraph) => void
    ) => {
      const engine = engineRef.current!;
      const resolvedMap = customTestGameRef.current
        ? customTestGameRef.current
        : engine.phase === 'GAME_SELECT' || engine.phase === 'START_MENU'
          ? getGameById(selectedGameId)
          : cloneGameData(GAME_DATA);
      activateMap(resolvedMap);
      if (beforeEnter) {
        beforeEnter(resolvedMap, mergeShellAndGameUiFlow(liveUiFlow, resolvedMap.uiFlow));
      }
      engine.phase = phase;
      setShopOpen(false);
      setOptionsOpen(false);
      syncUiFromEngine();
    },
    [activateMap, liveUiFlow, selectedGameId, syncUiFromEngine]
  );

  const handleOpenHeroSelect = useCallback(() => {
    openSetupPhase('HERO_SELECT');
  }, [openSetupPhase]);

  const handleOpenFactionSelect = useCallback(() => {
    openSetupPhase('FACTION_SELECT', (_resolvedMap, mergedFlow) => {
      const defaultFactionRaw = getUiScreenNode(mergedFlow, 'choose_faction')?.params
        ?.defaultFaction;
      if (defaultFactionRaw === 'human' || defaultFactionRaw === 'undead') {
        setSelectedFaction(defaultFactionRaw);
      }
    });
  }, [openSetupPhase]);

  const handleOpenStageSelect = useCallback(() => {
    openSetupPhase('STAGE_SELECT', (resolvedMap, mergedFlow) => {
      const defaultStageRaw = Number(
        getUiScreenNode(mergedFlow, 'choose_stage')?.params?.defaultStage
      );
      if (
        Number.isFinite(defaultStageRaw) &&
        defaultStageRaw >= 1 &&
        defaultStageRaw <= getGameStageCount(resolvedMap)
      ) {
        setSelectedStage(Math.round(defaultStageRaw));
      }
    });
  }, [getGameStageCount, openSetupPhase]);

  const handleOpenChessSetup = useCallback(() => {
    openSetupPhase('CHESS_SETUP', (_resolvedMap, mergedFlow) => {
      const params = getUiScreenNode(mergedFlow, 'choose_chess_mode')?.params;
      if (params?.defaultMode === 'ai' || params?.defaultMode === 'local') {
        setSelectedChessMode(params.defaultMode);
      }
      if (
        params?.defaultDifficulty === 'novice' ||
        params?.defaultDifficulty === 'club' ||
        params?.defaultDifficulty === 'master'
      ) {
        setSelectedChessDifficulty(params.defaultDifficulty);
      }
      if (params?.defaultColor === 'w' || params?.defaultColor === 'b') {
        setSelectedChessColor(params.defaultColor);
      }
    });
  }, [openSetupPhase]);

  const handleOpenMapSetup = useCallback(() => {
    openSetupPhase('GAME_SETUP', (resolvedMap, mergedFlow) => {
      const params = getUiScreenNode(mergedFlow, 'choose_game_mode')?.params;
      const defaults =
        params && typeof params.defaults === 'object' && params.defaults !== null
          ? (params.defaults as Record<string, unknown>)
          : {};
      const nextCfg =
        Object.keys(selectedMapSetupConfigRef.current).length > 0 &&
        selectedMapSetupConfigRef.current.__mapId === resolvedMap.id
          ? selectedMapSetupConfigRef.current
          : { ...defaults, __mapId: resolvedMap.id };
      selectedMapSetupConfigRef.current = nextCfg;
      setSelectedMapSetupConfig(nextCfg);
    });
  }, [openSetupPhase]);

  const handleTestEditorMap = useCallback(
    (customMap: GameData) => {
      trustGameScripts(customMap);
      customTestGameRef.current = cloneGameData(customMap);
      activateMap(customMap);
      const mergedFlow = mergeShellAndGameUiFlow(liveUiFlow, customMap.uiFlow);
      const loadConn = mergedFlow.connections.find(
        (c) => c.enabled && c.sourceId === 'choose_game' && c.signal === 'game_load'
      );
      const targetId = loadConn?.targetId;
      if (targetId === 'choose_hero') {
        handleOpenHeroSelect();
        return;
      }
      if (targetId === 'choose_faction') {
        handleOpenFactionSelect();
        return;
      }
      if (targetId === 'choose_stage') {
        handleOpenStageSelect();
        return;
      }
      if (targetId === 'choose_chess_mode') {
        handleOpenChessSetup();
        return;
      }
      if (targetId === 'choose_game_mode') {
        handleOpenMapSetup();
        return;
      }
      handleStartMatch(selectedHero, selectedDifficulty, customMap);
    },
    [
      activateMap,
      handleOpenChessSetup,
      handleOpenFactionSelect,
      handleOpenHeroSelect,
      handleOpenMapSetup,
      handleOpenStageSelect,
      handleStartMatch,
      liveUiFlow,
      selectedHero,
      selectedDifficulty,
    ]
  );

  const handleBackToMapSelect = useCallback(() => {
    const engine = engineRef.current!;
    if (customTestGameRef.current) {
      engine.phase = 'EDITOR';
      setShopOpen(false);
      setOptionsOpen(false);
      setSaveNotice(null);
      syncUiFromEngine();
      return;
    }
    setInGames(getGames());
    engine.phase = 'GAME_SELECT';
    setShopOpen(false);
    setOptionsOpen(false);
    syncUiFromEngine();
  }, [syncUiFromEngine]);

  const handleDeleteCustomGame = useCallback(
    (gameId: string) => {
      const nextGames = deleteCustomGame(gameId);
      setInGames(nextGames);
      if (selectedGameId === gameId) {
        const selectableGames = nextGames.filter((entry) => entry.gameData.id !== EMPTY_GAME_DATA.id);
        const fallbackId =
          selectableGames.find((entry) => entry.gameData.id === DEFAULT_GAME_DATA.id)?.gameData.id ??
          selectableGames[0]?.gameData.id ??
          DEFAULT_GAME_DATA.id;
        setSelectedGameId(fallbackId);
        activateMap(getGameById(fallbackId));
      }
    },
    [activateMap, selectedGameId]
  );

  const handleBackToStart = useCallback(() => {
    const engine = engineRef.current!;
    customTestGameRef.current = null;
    setInGames(getGames());
    activateMap(getGameById(selectedGameId));
    engine.phase = 'START_MENU';
    setShopOpen(false);
    setOptionsOpen(false);
    setSaveNotice(null);
    syncUiFromEngine();
  }, [activateMap, selectedGameId, syncUiFromEngine]);

  const handleBackToEditor = useCallback(() => {
    const engine = engineRef.current!;
    engine.phase = 'EDITOR';
    setShopOpen(false);
    setOptionsOpen(false);
    setSaveNotice(null);
    syncUiFromEngine();
  }, [syncUiFromEngine]);

  const handleSavedCustomMap = useCallback(
    (savedGame: GameData) => {
      trustGameScripts(savedGame);
      setInGames(getGames());
      setSelectedGameId(savedGame.id);
      activateMap(savedGame);
    },
    [activateMap]
  );

  const handleImportGamesToList = useCallback(
    (mapsToImport: GameData[]) => {
      let importedCount = 0;
      let lastSavedMap: GameData | null = null;
      let latestMaps: InGameEntry[] | null = null;
      let lastError: string | undefined;

      for (const candidateMap of mapsToImport) {
        const res = saveCustomGame(
          candidateMap,
          candidateMap.name || 'Imported Map',
          candidateMap.id
        );
        if (!res.ok || !res.savedGame) {
          lastError = res.error || 'Could not save imported game.';
          continue;
        }
        importedCount++;
        lastSavedMap = res.savedGame;
        if (res.games) latestMaps = res.games;
      }

      if (importedCount === 0 || !lastSavedMap) {
        return { ok: false, error: lastError ?? 'Could not import any game.' };
      }

      setInGames(latestMaps ?? getGames());
      setSelectedGameId(lastSavedMap.id);
      activateMap(lastSavedMap);
      return { ok: true, importedCount, lastSavedName: lastSavedMap.name };
    },
    [activateMap]
  );

  const handleSaveGame = useCallback(() => {
    const engine = engineRef.current!;
    const res = createSavedMatchRecord(engine);
    if (res.ok && res.record && res.saves) {
      setSavedMatches(res.saves);
      sfx.uiConfirm();
      setSaveNotice({ text: `Saved match: ${res.record.name}` });
    } else {
      setSaveNotice({
        text: res.error || 'Could not save match.',
        isError: true,
      });
    }
  }, []);

  const handleLoadSavedMatch = useCallback(
    (record: SavedMatchRecord) => {
      const engine = engineRef.current!;
      enterFullscreenOnCompactScreen();
      setShopOpen(false);
      setOptionsOpen(false);
      setSaveNotice(null);
      keysDownRef.current = {};
      mouseHoldRef.current.button = null;

      customTestGameRef.current = null;
      const targetMapId = record.state.gameId || GAME_DATA.id;
      const resolvedMap = getGameById(targetMapId);
      activateMap(resolvedMap);
      engine.restoreMatchState(record.state, 'PLAYING');
      setSelectedGameId(targetMapId);
      setSelectedHero(record.meta.playerHeroId);
      setSelectedDifficulty(record.state.difficulty);

      if (Object.prototype.hasOwnProperty.call(customGameOptions, 'autoCastE')) {
        handleUpdateCustomGameOption('autoCastE', engine.autoCastThirdSkill);
      }

      engine.updateCamera(0, viewSizeRef.current.w, viewSizeRef.current.h);
      sfx.uiConfirm();
      syncUiFromEngine();
    },
    [
      activateMap,
      customGameOptions,
      enterFullscreenOnCompactScreen,
      handleUpdateCustomGameOption,
      syncUiFromEngine,
    ]
  );

  const handlePause = useCallback(() => {
    const engine = engineRef.current!;
    if (engine.phase === 'PLAYING') {
      uiSignalBus.emit('in_game', 'pause_pressed');
    } else if (engine.phase === 'PAUSED') {
      uiSignalBus.emit('pause_modal', 'resume_pressed');
    }
  }, []);

  const handlePauseRef = useRef(handlePause);
  handlePauseRef.current = handlePause;

  useEffect(() => {
    uiSignalBus.bindGraph(
      effectiveUiFlow,
      {
        start_menu: {
          open_screen: () => handleBackToStart(),
          return_to_menu: () => handleBackToStart(),
        },
        choose_game: {
          open_screen: () => {
            if (
              engineRef.current?.phase === 'HERO_SELECT' ||
              engineRef.current?.phase === 'FACTION_SELECT' ||
              engineRef.current?.phase === 'STAGE_SELECT' ||
              engineRef.current?.phase === 'CHESS_SETUP' ||
              engineRef.current?.phase === 'GAME_SETUP'
            ) {
              handleBackToMapSelect();
            } else {
              handleOpenMapSelect();
            }
          },
          refresh_games: () => setInGames(getGames()),
        },
        choose_hero: {
          open_screen: () => handleOpenHeroSelect(),
          set_difficulty: (payload) => {
            const diff = (payload as { difficulty?: Difficulty } | undefined)?.difficulty;
            if (diff === 'acolyte' || diff === 'champion' || diff === 'titan') {
              setSelectedDifficulty(diff);
            }
          },
        },
        choose_faction: {
          open_screen: () => handleOpenFactionSelect(),
          set_faction: (payload) => {
            const fac = (payload as { faction?: RtsFactionId } | undefined)?.faction;
            if (fac === 'human' || fac === 'undead') {
              setSelectedFaction(fac);
            }
          },
          set_difficulty: (payload) => {
            const diff = (payload as { difficulty?: Difficulty } | undefined)?.difficulty;
            if (diff === 'acolyte' || diff === 'champion' || diff === 'titan') {
              setSelectedDifficulty(diff);
            }
          },
        },
        choose_stage: {
          open_screen: () => handleOpenStageSelect(),
          set_stage: (payload) => {
            const raw = Number((payload as { stageId?: number } | undefined)?.stageId);
            if (Number.isFinite(raw) && raw >= 1 && raw <= getGameStageCount(activeGameData)) {
              setSelectedStage(Math.round(raw));
            }
          },
          set_difficulty: (payload) => {
            const diff = (payload as { difficulty?: Difficulty } | undefined)?.difficulty;
            if (diff === 'acolyte' || diff === 'champion' || diff === 'titan') {
              setSelectedDifficulty(diff);
            }
          },
        },
        choose_chess_mode: {
          open_screen: () => handleOpenChessSetup(),
          set_mode: (payload) => {
            const mode = (payload as { chessMode?: ChessMode } | undefined)?.chessMode;
            if (mode === 'ai' || mode === 'local') {
              setSelectedChessMode(mode);
            }
          },
          set_difficulty: (payload) => {
            const diff = (payload as { chessDifficulty?: ChessDifficulty } | undefined)
              ?.chessDifficulty;
            if (diff === 'novice' || diff === 'club' || diff === 'master') {
              setSelectedChessDifficulty(diff);
            }
          },
          set_color: (payload) => {
            const color = (payload as { chessPlayerColor?: ChessColor } | undefined)
              ?.chessPlayerColor;
            if (color === 'w' || color === 'b') {
              setSelectedChessColor(color);
            }
          },
        },
        choose_game_mode: {
          open_screen: () => handleOpenMapSetup(),
          set_config: (payload) => {
            if (payload && typeof payload === 'object') {
              const next = {
                ...selectedMapSetupConfigRef.current,
                ...(payload as Record<string, unknown>),
              };
              selectedMapSetupConfigRef.current = next;
              setSelectedMapSetupConfig(next);
            }
          },
        },
        load_menu: {
          open_screen: () => handleOpenLoadMenu(),
          refresh_saves: () => setSavedMatches(loadSavedMatches()),
        },
        in_game: {
          start_match: (payload) => {
            const p = payload as
              | {
                  heroId?: HeroId;
                  faction?: RtsFactionId;
                  stageId?: number;
                  difficulty?: Difficulty;
                  chessMode?: ChessMode;
                  chessDifficulty?: ChessDifficulty;
                  chessPlayerColor?: ChessColor;
                  mapSetupConfig?: Record<string, unknown>;
                  customMap?: GameData;
                  randomGame?: boolean;
                }
              | undefined;
            if (p?.customMap) {
              handleTestEditorMap(p.customMap);
            } else if (p?.randomGame) {
              const allGames = getGames().filter(
                (entry) => entry.gameData.id !== EMPTY_GAME_DATA.id
              );
              const pool = allGames.length > 0 ? allGames : getGames();
              const chosen = pool[Math.floor(Math.random() * pool.length)]?.gameData;
              if (chosen) {
                customTestGameRef.current = null;
                setSelectedGameId(chosen.id);
                activateMap(chosen);
                const mergedFlow = mergeShellAndGameUiFlow(liveUiFlow, chosen.uiFlow);
                const heroKeys = Object.keys(chosen.playerConfigs ?? {}) as HeroId[];
                const pickHero =
                  heroKeys.length > 0
                    ? heroKeys[Math.floor(Math.random() * heroKeys.length)]
                    : selectedHeroRef.current;
                const pickFaction: RtsFactionId | undefined = getUiScreenNode(
                  mergedFlow,
                  'choose_faction'
                )
                  ? Math.random() < 0.5
                    ? 'human'
                    : 'undead'
                  : undefined;
                const pickStage = getUiScreenNode(mergedFlow, 'choose_stage')
                  ? 1 + Math.floor(Math.random() * Math.max(1, getGameStageCount(chosen)))
                  : undefined;
                const pickChess = getUiScreenNode(mergedFlow, 'choose_chess_mode')
                  ? {
                      chessMode: 'ai' as ChessMode,
                      chessDifficulty: selectedChessDifficultyRef.current,
                      chessPlayerColor: (Math.random() < 0.5 ? 'w' : 'b') as ChessColor,
                    }
                  : undefined;
                handleStartMatch(
                  pickHero,
                  selectedDifficultyRef.current,
                  chosen,
                  pickFaction,
                  pickStage,
                  pickChess
                );
              } else {
                handleStartMatch(
                  p?.heroId ?? selectedHeroRef.current,
                  p?.difficulty ?? selectedDifficultyRef.current
                );
              }
            } else {
              const chessCfg =
                p?.chessMode !== undefined ||
                p?.chessDifficulty !== undefined ||
                p?.chessPlayerColor !== undefined
                  ? {
                      chessMode: p.chessMode,
                      chessDifficulty: p.chessDifficulty,
                      chessPlayerColor: p.chessPlayerColor,
                    }
                  : undefined;
              const extraInit =
                p?.mapSetupConfig && typeof p.mapSetupConfig === 'object'
                  ? p.mapSetupConfig
                  : undefined;
              handleStartMatch(
                p?.heroId ?? selectedHeroRef.current,
                p?.difficulty ?? selectedDifficultyRef.current,
                undefined,
                p?.faction,
                p?.stageId,
                chessCfg,
                extraInit
              );
            }
          },
          resume_match: () => {
            const engine = engineRef.current!;
            if (engine.phase === 'PAUSED') {
              enterFullscreenOnCompactScreen();
              engine.phase = 'PLAYING';
              setSaveNotice(null);
              syncUiFromEngine();
            }
          },
          restore_match: (payload) => {
            const record = (payload as { record?: SavedMatchRecord } | undefined)?.record;
            if (record) {
              handleLoadSavedMatch(record);
            }
          },
          restart_match: () => {
            handleStartMatch(selectedHeroRef.current, selectedDifficultyRef.current);
          },
        },
        shop_drawer: {
          toggle_drawer: () => setShopOpen((prev) => !prev),
          close_drawer: () => setShopOpen(false),
        },
        buyback_banner: {
          show_on_death: () => {
            syncUiFromEngine();
          },
          hide_panel: () => {
            syncUiFromEngine();
          },
        },
        pause_modal: {
          open_modal: () => {
            const engine = engineRef.current!;
            if (engine.phase === 'PLAYING') {
              engine.phase = 'PAUSED';
              setSaveNotice(null);
              syncUiFromEngine();
            }
          },
          close_modal: () => {
            const engine = engineRef.current!;
            if (engine.phase === 'PAUSED') {
              enterFullscreenOnCompactScreen();
              engine.phase = 'PLAYING';
              setSaveNotice(null);
              syncUiFromEngine();
            }
          },
        },
        game_over_modal: {
          open_modal: () => {
            syncUiFromEngine();
          },
          close_modal: () => {
            syncUiFromEngine();
          },
        },
        options_modal: {
          open_options: () => setOptionsOpen(true),
          close_options: () => setOptionsOpen(false),
        },
        character_creator: {
          open_creator: () => {
            const eng = engineRef.current;
            const current =
              (eng?.scriptState.__savedCharacter as SavedCharacterAppearance | undefined) ?? null;
            runtimeOverlays.openCreator({
              initial: current,
              allowCancel: true,
              onComplete: (appearance) => {
                if (eng) eng.scriptState.__savedCharacter = appearance;
                uiSignalBus.emit('character_creator', 'look_confirmed', { appearance });
              },
              onCancel: () => {
                uiSignalBus.emit('character_creator', 'look_cancelled');
              },
            });
          },
        },
        gamepad_simulator: {
          toggle_overlay: () => {
            // Managed declaratively via optionsPrefs.gamepadSimulator
          },
          destroy_overlay: () =>
            handleUpdateOptions({
              ...optionsPrefsRef.current,
              gamepadSimulator: false,
            }),
        },
        editor: {
          open_editor: () => handleOpenMapEditor(),
          return_to_editor: () => handleBackToEditor(),
        },
      },
      (condition, payload) => {
        const ctxPayload =
          payload && typeof payload === 'object'
            ? (payload as Record<string, unknown>)
            : undefined;
        if (condition === 'isEditorTest') {
          return Boolean(ctxPayload?.isEditorTest ?? customTestGameRef.current);
        }
        if (condition === '!isEditorTest') {
          return !(ctxPayload?.isEditorTest ?? customTestGameRef.current);
        }
        if (condition === 'gamepadSimulator === true') {
          return optionsPrefsRef.current.gamepadSimulator;
        }
        return true;
      }
    );
  }, [
    effectiveUiFlow,
    enterFullscreenOnCompactScreen,
    handleBackToEditor,
    handleBackToMapSelect,
    handleBackToStart,
    handleLoadSavedMatch,
    handleOpenChessSetup,
    handleOpenFactionSelect,
    handleOpenHeroSelect,
    handleOpenLoadMenu,
    handleOpenMapEditor,
    handleOpenMapSelect,
    handleOpenStageSelect,
    handleStartMatch,
    handleTestEditorMap,
    activeGameData,
    getGameStageCount,
    handleUpdateOptions,
    syncUiFromEngine,
  ]);

  useEffect(() => {
    const isDead = hud.respawnTimer > 0;
    if (isDead && !prevPlayerDeadRef.current && phase === 'PLAYING') {
      uiSignalBus.emit('in_game', 'hero_died');
    }
    prevPlayerDeadRef.current = isDead;
  }, [hud.respawnTimer, phase]);

  useEffect(() => {
    if (phase === 'GAME_OVER' && prevPhaseRef.current !== 'GAME_OVER') {
      uiSignalBus.emit('in_game', 'match_ended');
    }
    prevPhaseRef.current = phase;
  }, [phase]);

  const musicPhaseRef = useRef<GamePhase>(phase);
  const musicMapIdRef = useRef<string>(activeGameData.id);
  useEffect(() => {
    const prevMusicPhase = musicPhaseRef.current;
    const prevMusicMapId = musicMapIdRef.current;
    musicPhaseRef.current = phase;
    musicMapIdRef.current = activeGameData.id;

    sfx.setSoundtrack(activeGameData.soundtrack);
    if (phase === 'PLAYING') {
      if (sfx.shouldAutoPlaySoundtrack()) {
        if (prevMusicPhase === 'PAUSED' && prevMusicMapId === activeGameData.id) {
          sfx.resumeMusic();
        } else {
          sfx.startMusic();
        }
      } else {
        sfx.stopMusic();
      }
    } else if (phase === 'PAUSED') {
      sfx.pauseMusic();
    } else if (phase !== 'EDITOR') {
      sfx.stopMusic();
    }
  }, [phase, activeGameData.id, activeGameData.soundtrack]);

  useEffect(() => {
    return () => {
      sfx.stopMusic();
    };
  }, []);



  const handleDeleteSavedMatch = useCallback((id: string) => {
    setSavedMatches(deleteSavedMatch(id));
  }, []);

  const handleImportJson = useCallback((jsonText: string) => {
    const outcome = analyzeAndApplyImport(jsonText);
    if (outcome.ok && outcome.result) {
      setSavedMatches(outcome.result.mergedSaves);
    }
    return outcome;
  }, []);

  const handleResolveImportConflict = useCallback(
    (conflict: ImportConflict, resolution: ImportConflictResolution) => {
      const res = resolveImportConflict(conflict, resolution);
      setSavedMatches(res.saves);
      return res;
    },
    []
  );

  const handleCastAbilityFromHud = useCallback((key: AbilityKey) => {
    const engine = engineRef.current!;
    if (engine.phase !== 'PLAYING') return;
    const p = engine.getPlayer();
    if (!p) return;
    engine.castAbilityFromHud(p, key);
  }, []);

  const handleBuyback = useCallback(() => {
    const engine = engineRef.current!;
    if (engine.buybackPlayer()) {
      syncUiFromEngine();
    }
  }, [syncUiFromEngine]);

  const handleRecall = useCallback(() => {
    const engine = engineRef.current!;
    if (engine.phase !== 'PLAYING') return;
    const p = engine.getPlayer();
    if (!p) return;
    mouseHoldRef.current.button = null;
    engine.startRecall(p);
  }, []);

  const handleAttackCommand = useCallback(() => {
    const engine = engineRef.current!;
    if (engine.phase !== 'PLAYING') return;
    mouseHoldRef.current.button = null;
    engine.triggerAttackMoveCommand();
  }, []);

  const handleStopActions = useCallback(() => {
    const engine = engineRef.current!;
    if (engine.phase !== 'PLAYING') return;
    mouseHoldRef.current.button = null;
    engine.stopPlayerActions();
  }, []);

  const handleBuyItem = useCallback(
    (itemId: string) => {
      const engine = engineRef.current!;
      const p = engine.getPlayer();
      if (!p) return;
      if (engine.buyItem(p, itemId)) {
        syncUiFromEngine();
      }
    },
    [syncUiFromEngine]
  );

  const handleSellItem = useCallback(
    (itemId: string) => {
      const engine = engineRef.current!;
      const p = engine.getPlayer();
      if (!p) return;
      if (engine.sellItem(p, itemId)) {
        syncUiFromEngine();
      }
    },
    [syncUiFromEngine]
  );

  const moveCameraToMinimapClient = useCallback(
    (clientX: number, clientY: number, rect: DOMRect) => {
      const engine = engineRef.current!;
      const mx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const my = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      const wx = mx * WORLD_WIDTH;
      const wy = my * WORLD_HEIGHT;
      engine.cameraLocked = false;
      engine.camLookOffsetX = 0;
      engine.camLookOffsetY = 0;
      const { w, h } = viewSizeRef.current;
      engine.setCamera(wx, wy, w, h);
    },
    []
  );

  const handleMinimapClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current!;
    if (engine.phase !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const my = (e.clientY - rect.top) / Math.max(1, rect.height);
    const wx = mx * WORLD_WIDTH;
    const wy = my * WORLD_HEIGHT;
    if (engine.handleScriptMinimapClick(wx, wy, e.button)) {
      syncUiFromEngine();
      return;
    }
    if (e.button === 2 && engine.getPlayer()) {
      const w = engine.clampWalkable(wx, wy);
      engine.handleGroundOrAttackClick(w.x, w.y, false);
      return;
    }
    moveCameraToMinimapClient(e.clientX, e.clientY, rect);
  }, [moveCameraToMinimapClient, syncUiFromEngine]);

  const handleMinimapMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    if (e.button === 2 || e.button === 1) e.preventDefault();
    const engine = engineRef.current!;
    if (engine.phase !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const my = (e.clientY - rect.top) / Math.max(1, rect.height);
    const wx = mx * WORLD_WIDTH;
    const wy = my * WORLD_HEIGHT;
    if (engine.handleScriptMinimapClick(wx, wy, e.button)) {
      syncUiFromEngine();
      return;
    }
    if (e.button === 0) {
      minimapDragRef.current = { active: true, rect };
      moveCameraToMinimapClient(e.clientX, e.clientY, rect);
    } else if (e.button === 2 && engine.getPlayer()) {
      const w = engine.clampWalkable(wx, wy);
      engine.handleGroundOrAttackClick(w.x, w.y, false);
    }
  }, [moveCameraToMinimapClient, syncUiFromEngine]);

  const handleScriptHudAction = useCallback((actionId: string, payload?: unknown) => {
    const engine = engineRef.current!;
    if (actionId === 'game_over_action' && typeof payload === 'string') {
      if (payload === 'td_next_stage') {
        const nextStage = Math.min(getGameStageCount(activeGameData), selectedStageRef.current + 1);
        handleStartMatch(
          selectedHeroRef.current,
          selectedDifficultyRef.current,
          undefined,
          undefined,
          nextStage
        );
        return;
      }
      if (payload === 'td_retry_stage') {
        handleStartMatch(
          selectedHeroRef.current,
          selectedDifficultyRef.current,
          undefined,
          undefined,
          selectedStageRef.current
        );
        return;
      }
      if (payload === 'td_choose_stage') {
        handleOpenStageSelect();
        return;
      }
      if (payload === 'chess_play_again') {
        handleStartMatch(
          selectedHeroRef.current,
          selectedDifficultyRef.current,
          undefined,
          undefined,
          undefined,
          {
            chessMode: selectedChessModeRef.current,
            chessDifficulty: selectedChessDifficultyRef.current,
            chessPlayerColor: selectedChessColorRef.current,
          }
        );
        return;
      }
      if (payload === 'chess_change_mode') {
        handleOpenChessSetup();
        return;
      }
      if (engine.phase === 'GAME_OVER' && engine.handleScriptHudAction(actionId, payload)) {
        syncUiFromEngine();
        return;
      }
    }
    if (
      actionId === 'chess_open_setup' ||
      (actionId === 'top_action' && payload === 'chess_open_setup')
    ) {
      handleOpenChessSetup();
      return;
    }
    if (
      actionId === 'open_map_setup' ||
      (actionId === 'top_action' && payload === 'open_map_setup')
    ) {
      handleOpenMapSetup();
      return;
    }
    if (engine.phase !== 'PLAYING') return;
    if (engine.handleScriptHudAction(actionId, payload)) {
      syncUiFromEngine();
    }
  }, [handleOpenChessSetup, handleOpenMapSetup, handleOpenStageSelect, handleStartMatch, syncUiFromEngine]);

  const handleTouchMove = useCallback((vec: { dx: number; dy: number } | null) => {
    engineRef.current!.touchMove = vec;
  }, []);

  const handleToggleAutoCastE = useCallback(() => {
    const nextVal = !effectiveAutoCastE;
    handleUpdateCustomGameOption('autoCastE', nextVal);
    if (engineRef.current) {
      engineRef.current.autoCastThirdSkill = nextVal;
    }
    sfx.uiConfirm();
  }, [effectiveAutoCastE, handleUpdateCustomGameOption]);

  useEffect(() => {
    const syncFullscreenPreference = () => {
      const fullscreen = Boolean(document.fullscreenElement);
      if (optionsPrefsRef.current.fullscreen === fullscreen) return;
      const next = { ...optionsPrefsRef.current, fullscreen };
      optionsPrefsRef.current = next;
      setOptionsPrefs(next);
      saveOptionsPrefs(next);
    };
    document.addEventListener('fullscreenchange', syncFullscreenPreference);
    syncFullscreenPreference();
    return () => document.removeEventListener('fullscreenchange', syncFullscreenPreference);
  }, []);

  // Track connected hardware and simulated gamepads
  useEffect(() => {
    const refreshPads = () => {
      setConnectedGamepads(getConnectedGamepadNames());
    };
    refreshPads();
    window.addEventListener('gamepadconnected', refreshPads);
    window.addEventListener('gamepaddisconnected', refreshPads);
    return () => {
      window.removeEventListener('gamepadconnected', refreshPads);
      window.removeEventListener('gamepaddisconnected', refreshPads);
    };
  }, []);

  // Manage Virtual Gamepad Simulator lifecycle (alvaromontoro/gamepad-simulator pattern)
  useEffect(() => {
    if (optionsPrefs.gamepadSimulator) {
      gamepadSimulator.create();
      gamepadSimulator.connect();
    } else {
      gamepadSimulator.disconnect();
      gamepadSimulator.destroy();
    }
    setConnectedGamepads(getConnectedGamepadNames());
  }, [optionsPrefs.gamepadSimulator]);

  useEffect(() => {
    return () => {
      gamepadSimulator.disconnect();
      gamepadSimulator.destroy();
    };
  }, []);

  // Prevent default browser context menu across ALL HTML elements
  useEffect(() => {
    const preventContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    window.addEventListener('contextmenu', preventContextMenu, { capture: true });
    return () => {
      window.removeEventListener('contextmenu', preventContextMenu, { capture: true });
    };
  }, []);

  // Main game loop & canvas sizing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const containerRect = canvas.parentElement?.getBoundingClientRect();
      const w = Math.max(
        1,
        Math.round(containerRect?.width || document.documentElement.clientWidth || window.innerWidth)
      );
      const h = Math.max(
        1,
        Math.round(containerRect?.height || window.visualViewport?.height || window.innerHeight)
      );
      viewSizeRef.current = { w, h };
      document.documentElement.style.setProperty(
        '--hud-scale',
        String(Math.max(0.3, Math.min(1, (h * 0.25) / 132)))
      );
      document.documentElement.style.setProperty(
        '--ui-scale',
        String(Math.max(1, Math.min(1.2, w / 1000, h / 700)))
      );
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      engineRef.current!.updateCamera(0, w, h);
    };

    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);

    let rafId = 0;
    let lastFrameT = performance.now();
    let lastSimT = lastFrameT;
    let hudSyncAccum = 0;
    let fpsSampleStart = lastFrameT;
    let fpsFrameCount = 0;
    let activeMinimap: HTMLCanvasElement | null = null;
    let minimapCtx: CanvasRenderingContext2D | null = null;

    const loop = (t: number) => {
      const opts = optionsPrefsRef.current;
      const engine = engineRef.current!;

      // Tier 1 (full display refresh cadence): poll menu UI navigation and buffer gamepad button edges
      // BEFORE the FPS cap below so quick button taps are never dropped at 30 FPS.
      const isListeningBind = opts.gamepadEnabled
        ? Boolean(document.querySelector('[data-gamepad-listening="true"]'))
        : false;
      const uiHandled = opts.gamepadEnabled
        ? gamepadUiNav.update(t, opts.gamepadEnabled, opts.gamepadDeadzone)
        : false;

      const gpPollNow = opts.gamepadEnabled
        ? pollGamepads(opts.gamepadDeadzone, gamepadBindingsRef.current)
        : null;
      if (gpPollNow && !isListeningBind) {
        for (const b of gpPollNow.pressedButtons) {
          if (!prevGamepadButtonsRef.current.has(b)) {
            pendingGamepadEdgeRef.current.add(b);
          }
        }
        prevGamepadButtonsRef.current = gpPollNow.pressedButtons;
      } else {
        prevGamepadButtonsRef.current = new Set();
        pendingGamepadEdgeRef.current.clear();
      }

      const consumeGpButton = (btnIdx: number): boolean => {
        if (!pendingGamepadEdgeRef.current.has(btnIdx)) return false;
        pendingGamepadEdgeRef.current.delete(btnIdx);
        return true;
      };

      // Pause / Resume & Shop Toggle respond immediately on edge press
      if (
        gpPollNow &&
        !isListeningBind &&
        !optionsOpenRef.current &&
        (engine.phase === 'PLAYING' || engine.phase === 'PAUSED')
      ) {
        const gb = gamepadBindingsRef.current;
        if (consumeGpButton(gb.pause)) {
          handlePauseRef.current();
        }
        if (engine.phase === 'PLAYING' && consumeGpButton(gb.shop)) {
          const scriptHandled =
            !shopOpenRef.current &&
            !uiHandled &&
            engine.handleScriptGamepadButton('shop', gb.shop);
          if (!scriptHandled) {
            uiSignalBus.emit('in_game', 'shop_toggled');
          }
        }
      }

      // Tier 2 (throttled simulation & canvas render): respects user `maxFps` (default 30) unless VSync is enabled
      const { maxFps, vsync } = opts;
      const frameInterval = vsync ? 0 : 1000 / maxFps;
      if (frameInterval > 0 && t - lastFrameT < frameInterval - 0.5) {
        rafId = requestAnimationFrame(loop);
        return;
      }

      // Pace frame cadence cleanly without skewing simulation dt on late frames.
      const paceElapsed = t - lastFrameT;
      lastFrameT =
        frameInterval > 0 && paceElapsed < frameInterval * 1.5
          ? t - (paceElapsed % frameInterval)
          : t;

      // Measure true elapsed simulation time; clamp only extreme pauses/tab-switches (4 FPS floor).
      const rawElapsedMs = Math.max(0, t - lastSimT);
      lastSimT = t;
      const dt = Math.min(0.25, rawElapsedMs / 1000);
      const { w, h } = viewSizeRef.current;

      if (engine.phase === 'PLAYING' && !optionsOpenRef.current) {
        const kd = keysDownRef.current;
        const kb = keyBindingsRef.current;

        engine.keyboardMove = {
          up: Boolean(kd[kb.moveUp]),
          down: Boolean(kd[kb.moveDown]),
          left: Boolean(kd[kb.moveLeft]),
          right: Boolean(kd[kb.moveRight]),
        };

        // Suspend in-world gamepad movement/abilities whenever a UI scope (shop, buyback banner, modal) owns focus
        const uiBlocksHeroControls = shopOpenRef.current || uiHandled;
        if (gpPollNow && !uiBlocksHeroControls) {
          engine.gamepadMove = gpPollNow.moveVec;
          engine.gamepadStickMove = gpPollNow.stickVec;
          engine.gamepadDpad = gpPollNow.dpadVec;
          engine.gamepadAim = gpPollNow.aimVec;

          const gb = gamepadBindingsRef.current;
          const scriptActions: Array<keyof typeof gb> = [
            'attackMove',
            'abilityQ',
            'abilityW',
            'abilityE',
            'abilityR',
            'stop',
            'recall',
            'secondary',
            'stickLeft',
            'stickRight',
            'dpadUp',
            'dpadDown',
            'dpadLeft',
            'dpadRight',
            'home',
          ];
          for (let i = 0; i < scriptActions.length; i++) {
            const action = scriptActions[i];
            const btnIdx = gb[action];
            if (!pendingGamepadEdgeRef.current.has(btnIdx)) continue;
            if (engine.handleScriptGamepadButton(action, btnIdx)) {
              pendingGamepadEdgeRef.current.delete(btnIdx);
            }
          }

          const p = engine.getPlayer();
          if (p) {
            if (consumeGpButton(gb.abilityQ)) engine.castAbilityFromHud(p, 'Q');
            if (consumeGpButton(gb.abilityW)) engine.castAbilityFromHud(p, 'W');
            if (consumeGpButton(gb.abilityE)) engine.castAbilityFromHud(p, 'E');
            if (consumeGpButton(gb.abilityR)) engine.castAbilityFromHud(p, 'R');
            if (consumeGpButton(gb.attackMove)) engine.triggerAttackMoveCommand();
            if (consumeGpButton(gb.stop)) {
              mouseHoldRef.current.button = null;
              engine.stopPlayerActions();
            }
            if (consumeGpButton(gb.recall)) {
              mouseHoldRef.current.button = null;
              engine.startRecall(p);
            }
          }
        } else {
          engine.gamepadMove = null;
          engine.gamepadStickMove = null;
          engine.gamepadDpad = null;
          engine.gamepadAim = null;
          pendingGamepadEdgeRef.current.clear();
        }

        if (mouseHoldRef.current.button !== null && !scriptCapturedPointerRef.current) {
          if (!mouseHoldRef.current.startedOnEnemy || mouseHoldRef.current.dragging) {
            const target = screenToWorld(
              mousePosRef.current.x,
              mousePosRef.current.y,
              engine.camX,
              engine.camY,
              w,
              h
            );
            engine.followCursor(target.x, target.y);
          }
        }

        if (
          gpPollNow?.aimVec &&
          !uiBlocksHeroControls &&
          engine.cameraPanEnabled &&
          touchPanRef.current.id === null
        ) {
          const mapScale = getGameScale(w, h);
          const scale = engine.cameraPanAmount;
          const targetOx =
            (gpPollNow.aimVec.dx * Math.min(w * 0.4, Math.min(130, w * 0.16) * scale)) / mapScale;
          const targetOy =
            (gpPollNow.aimVec.dy * Math.min(h * 0.38, Math.min(90, h * 0.16) * scale)) / mapScale;
          const blend = 1 - Math.exp(-8 * dt);
          engine.camLookOffsetX += (targetOx - engine.camLookOffsetX) * blend;
          engine.camLookOffsetY += (targetOy - engine.camLookOffsetY) * blend;
        } else if (touchPanRef.current.id === null) {
          const decay = Math.exp(-1.4 * dt);
          engine.camLookOffsetX *= decay;
          engine.camLookOffsetY *= decay;
        }

        // Screen-edge camera pan
        if (
          engine.cameraPanEnabled &&
          engine.pointerActive &&
          !optionsOpenRef.current &&
          !middleCamPanRef.current.active &&
          !minimapDragRef.current.active &&
          touchPanRef.current.id === null &&
          document.hasFocus()
        ) {
          const edgeMargin = 24;
          const px = mousePosRef.current.x;
          const py = mousePosRef.current.y;
          let ex = 0;
          let ey = 0;
          if (px <= edgeMargin) ex = -1;
          else if (px >= w - edgeMargin) ex = 1;
          if (py <= edgeMargin) ey = -1;
          else if (py >= h - edgeMargin) ey = 1;
          if (ex !== 0 || ey !== 0) {
            const len = Math.hypot(ex, ey) || 1;
            const mapScale = getGameScale(w, h);
            const speed = (680 * Math.max(0.4, engine.cameraPanAmount)) / Math.max(0.5, mapScale);
            engine.cameraLocked = false;
            engine.camLookOffsetX = 0;
            engine.camLookOffsetY = 0;
            engine.setCamera(
              engine.camX + (ex / len) * speed * dt,
              engine.camY + (ey / len) * speed * dt,
              w,
              h
            );
          }
        }

        // Sub-step frames slower than 60 Hz so physics and timers stay consistent across FPS settings
        // without introducing jitter on high-refresh displays (120/144 Hz).
        const maxStep = 1 / 60;
        let remaining = dt;
        while (remaining > 0.0001) {
          const stepDt = remaining > maxStep ? maxStep : remaining;
          engine.update(stepDt, w, h);
          remaining -= stepDt;
        }

        // Throttle React HUD snapshot updates per src/ui.json in_game.params.hudSyncIntervalMs
        hudSyncAccum += dt;
        if (hudSyncAccum >= hudSyncIntervalSecRef.current || engine.phase !== 'PLAYING') {
          hudSyncAccum = 0;
          syncUiFromEngine();
        }
      } else {
        engine.keyboardMove = null;
        engine.touchMove = null;
        engine.gamepadMove = null;
        engine.gamepadStickMove = null;
        engine.gamepadDpad = null;
        engine.gamepadAim = null;
        mouseHoldRef.current.button = null;
        pendingGamepadEdgeRef.current.clear();
      }

      if (engine.phase !== 'EDITOR') {
        renderGame(ctx, engine, w, h);

        const currentMinimap = minimapRef.current;
        if (currentMinimap !== activeMinimap) {
          activeMinimap = currentMinimap;
          minimapCtx = activeMinimap?.getContext('2d') ?? null;
          if (minimapCtx) minimapCtx.imageSmoothingEnabled = false;
        }
        if (activeMinimap && minimapCtx) {
          renderMinimap(minimapCtx, engine, w, h);
        }
      }

      fpsFrameCount++;
      if (t - fpsSampleStart >= 1000) {
        setFps(Math.round((fpsFrameCount * 1000) / (t - fpsSampleStart)));
        fpsFrameCount = 0;
        fpsSampleStart = t;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [syncUiFromEngine]);

  // Global keyboard controls (Space defaults to Attack)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (optionsOpenRef.current) return;

      const key = e.key.toLowerCase();
      keysDownRef.current[key] = true;

      const engine = engineRef.current!;
      if (key === 'escape' && (engine.phase === 'PLAYING' || engine.phase === 'PAUSED')) {
        e.preventDefault();
        handlePause();
        return;
      }

      if (engine.phase !== 'PLAYING') return;

      const kb = keyBindingsRef.current;
      if (
        ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key) ||
        key === kb.attackMove
      ) {
        e.preventDefault();
      }

      const p = engine.getPlayer();
      const { w, h } = viewSizeRef.current;
      const target = screenToWorld(
        mousePosRef.current.x,
        mousePosRef.current.y,
        engine.camX,
        engine.camY,
        w,
        h
      );

      if (engine.handleScriptKeyDown(key, e)) {
        return;
      }

      if (key === kb.abilityQ && p) {
        engine.castAbility(p, 'Q', target.x, target.y);
      } else if (key === kb.abilityW && p) {
        engine.castAbility(p, 'W', target.x, target.y);
      } else if (key === kb.abilityE && p) {
        engine.castAbility(p, 'E', target.x, target.y);
      } else if (key === kb.abilityR && p) {
        engine.castAbility(p, 'R', target.x, target.y);
      } else if (key === kb.stop && !e.repeat) {
        mouseHoldRef.current.button = null;
        engine.stopPlayerActions();
      } else if (key === kb.attackMove) {
        engine.triggerAttackMoveCommand();
      } else if (key === kb.recall && p) {
        engine.startRecall(p);
      } else if (key === kb.shop) {
        uiSignalBus.emit('in_game', 'shop_toggled');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDownRef.current[e.key.toLowerCase()] = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      const engine = engineRef.current;
      if (!engine || engine.phase !== 'PLAYING' || optionsOpenRef.current) return;
      if (minimapDragRef.current.active && minimapDragRef.current.rect) {
        moveCameraToMinimapClient(e.clientX, e.clientY, minimapDragRef.current.rect);
        return;
      }
      if (middleCamPanRef.current.active) {
        const dx = e.clientX - middleCamPanRef.current.lastX;
        const dy = e.clientY - middleCamPanRef.current.lastY;
        middleCamPanRef.current.lastX = e.clientX;
        middleCamPanRef.current.lastY = e.clientY;
        const { w, h } = viewSizeRef.current;
        const mapScale = getGameScale(w, h);
        engine.cameraLocked = false;
        engine.camLookOffsetX = 0;
        engine.camLookOffsetY = 0;
        engine.setCamera(
          engine.camX - dx / Math.max(0.25, mapScale),
          engine.camY - dy / Math.max(0.25, mapScale),
          w,
          h
        );
      } else if (scriptCapturedPointerRef.current) {
        const rect = canvasRef.current?.getBoundingClientRect();
        const { w, h } = viewSizeRef.current;
        const sx = rect ? (e.clientX - rect.left) * (w / Math.max(1, rect.width)) : e.clientX;
        const sy = rect ? (e.clientY - rect.top) * (h / Math.max(1, rect.height)) : e.clientY;
        const target = screenToWorld(sx, sy, engine.camX, engine.camY, w, h);
        engine.handleScriptPointerMove(
          target.x,
          target.y,
          sx,
          sy,
          e.buttons,
          e.shiftKey,
          e.ctrlKey,
          e.altKey
        );
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 1) {
        middleCamPanRef.current.active = false;
      }
      if (e.button === 0) {
        minimapDragRef.current.active = false;
        minimapDragRef.current.rect = null;
      }
      const engine = engineRef.current;
      if (engine && engine.phase === 'PLAYING' && (scriptCapturedPointerRef.current || !engine.getPlayer())) {
        const rect = canvasRef.current?.getBoundingClientRect();
        const { w, h } = viewSizeRef.current;
        const sx = rect ? (e.clientX - rect.left) * (w / Math.max(1, rect.width)) : e.clientX;
        const sy = rect ? (e.clientY - rect.top) * (h / Math.max(1, rect.height)) : e.clientY;
        const target = screenToWorld(sx, sy, engine.camX, engine.camY, w, h);
        engine.handleScriptPointerUp(
          target.x,
          target.y,
          sx,
          sy,
          e.button,
          e.shiftKey,
          e.ctrlKey,
          e.altKey
        );
        syncUiFromEngine();
      }
      scriptCapturedPointerRef.current = false;
      if (mouseHoldRef.current.button === e.button) {
        mouseHoldRef.current.button = null;
      }
    };

    const pauseIfPlaying = () => {
      if (!autoPauseOnBlurRef.current) return;
      const engine = engineRef.current;
      if (engine && engine.phase === 'PLAYING') {
        uiSignalBus.emit('in_game', 'pause_pressed');
      }
    };

    const onBlur = () => {
      keysDownRef.current = {};
      mouseHoldRef.current.button = null;
      middleCamPanRef.current.active = false;
      minimapDragRef.current.active = false;
      minimapDragRef.current.rect = null;
      if (engineRef.current) {
        engineRef.current.touchMove = null;
        engineRef.current.gamepadMove = null;
        engineRef.current.gamepadAim = null;
      }
      pauseIfPlaying();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        onBlur();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [handlePause, moveCameraToMinimapClient, syncUiFromEngine]);

  // Mouse movement gently looks toward pointer while keeping leader centered on screen
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (performance.now() - lastTouchTimeRef.current < 700) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const { w, h } = viewSizeRef.current;
    const sx = (e.clientX - rect.left) * (w / Math.max(1, rect.width));
    const sy = (e.clientY - rect.top) * (h / Math.max(1, rect.height));
    mousePosRef.current = { x: sx, y: sy };
    if (
      mouseHoldRef.current.button !== null &&
      !mouseHoldRef.current.dragging &&
      Math.hypot(e.clientX - mouseHoldRef.current.startX, e.clientY - mouseHoldRef.current.startY) > 10
    ) {
      mouseHoldRef.current.dragging = true;
    }
    const engine = engineRef.current!;
    engine.pointerScreenX = sx;
    engine.pointerScreenY = sy;
    engine.pointerActive = true;
    if (engine.phase !== 'PLAYING' || optionsOpen) return;
    const ptrWorld = screenToWorld(sx, sy, engine.camX, engine.camY, w, h);
    engine.handleScriptPointerMove(
      ptrWorld.x,
      ptrWorld.y,
      sx,
      sy,
      e.buttons,
      e.shiftKey,
      e.ctrlKey,
      e.altKey
    );
    if (!engine.cameraPanEnabled || getGameSettings(GAME_DATA).cameraMode !== 'moba' || !engine.getPlayer()) {
      engine.camLookOffsetX = 0;
      engine.camLookOffsetY = 0;
      return;
    }
    const mapScale = getGameScale(w, h);
    const normX = ((sx / Math.max(1, w)) - 0.5) * 2;
    const normY = ((sy / Math.max(1, h)) - 0.5) * 2;
    const scale = engine.cameraPanAmount;
    engine.camLookOffsetX = (normX * Math.min(w * 0.4, Math.min(130, w * 0.16) * scale)) / mapScale;
    engine.camLookOffsetY = (normY * Math.min(h * 0.38, Math.min(90, h * 0.16) * scale)) / mapScale;
  };

  const handleCanvasMouseLeave = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.pointerActive = false;
    engine.hoveredTargetId = null;
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (performance.now() - lastTouchTimeRef.current < 700) return;
    const engine = engineRef.current!;
    if (engine.phase !== 'PLAYING' || optionsOpen) return;
    if (e.button === 1) {
      e.preventDefault();
      middleCamPanRef.current = {
        active: true,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const { w, h } = viewSizeRef.current;
    const sx = (e.clientX - rect.left) * (w / Math.max(1, rect.width));
    const sy = (e.clientY - rect.top) * (h / Math.max(1, rect.height));
    const target = screenToWorld(sx, sy, engine.camX, engine.camY, w, h);

    if (e.button === 2 || e.button === 0) {
      if (e.button === 2) e.preventDefault();
      const mouseKey = mouseButtonToKey(e.button);
      const kb = keyBindingsRef.current;
      const p = engine.getPlayer();
      const isAtkMove = e.button === 0 ? engine.attackMovePending : false;
      const capturedByScript = engine.handleScriptPointerDown(
        target.x,
        target.y,
        sx,
        sy,
        e.button,
        e.shiftKey,
        e.ctrlKey,
        e.altKey,
        isAtkMove
      );
      if (capturedByScript) {
        scriptCapturedPointerRef.current = true;
        mouseHoldRef.current.button = null;
        syncUiFromEngine();
        return;
      }
      scriptCapturedPointerRef.current = false;

      if (mouseKey && p) {
        if (mouseKey === kb.abilityQ) {
          engine.castAbility(p, 'Q', target.x, target.y);
          syncUiFromEngine();
          return;
        }
        if (mouseKey === kb.abilityW) {
          engine.castAbility(p, 'W', target.x, target.y);
          syncUiFromEngine();
          return;
        }
        if (mouseKey === kb.abilityE) {
          engine.castAbility(p, 'E', target.x, target.y);
          syncUiFromEngine();
          return;
        }
        if (mouseKey === kb.abilityR) {
          engine.castAbility(p, 'R', target.x, target.y);
          syncUiFromEngine();
          return;
        }
        if (mouseKey === kb.stop) {
          mouseHoldRef.current.button = null;
          engine.stopPlayerActions();
          return;
        }
        if (mouseKey === kb.recall) {
          engine.startRecall(p);
          return;
        }
        if (mouseKey === kb.shop) {
          uiSignalBus.emit('in_game', 'shop_toggled');
          return;
        }
      }

      if (!engine.handleScriptGroundClick(target.x, target.y, e.button, isAtkMove)) {
        engine.handleGroundOrAttackClick(target.x, target.y, isAtkMove);
      } else {
        syncUiFromEngine();
      }
      mouseHoldRef.current = {
        button: e.button,
        startX: e.clientX,
        startY: e.clientY,
        startedOnEnemy: Boolean(engine.getPlayer()?.attackTargetId),
        dragging: false,
      };
    }
  };

  // Touch: default one-finger drag pans camera; tap selects/acts; planting two fingers opens a selection box between them
  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    lastTouchTimeRef.current = performance.now();
    const engine = engineRef.current!;
    engine.pointerActive = false;
    if (engine.phase !== 'PLAYING' || optionsOpen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const { w, h } = viewSizeRef.current;

    // Two-finger selection box (for games without a hero player, e.g., RTS)
    if (!engine.getPlayer() && e.touches.length >= 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const x1 = (t1.clientX - rect.left) * (w / Math.max(1, rect.width));
      const y1 = (t1.clientY - rect.top) * (h / Math.max(1, rect.height));
      const x2 = (t2.clientX - rect.left) * (w / Math.max(1, rect.width));
      const y2 = (t2.clientY - rect.top) * (h / Math.max(1, rect.height));
      const w1 = screenToWorld(x1, y1, engine.camX, engine.camY, w, h);
      const w2 = screenToWorld(x2, y2, engine.camX, engine.camY, w, h);

      // Cancel any in-progress single-finger pan
      touchPanRef.current.id = null;
      twoFingerSelectRef.current = {
        active: true,
        id1: t1.identifier,
        id2: t2.identifier,
        lastX1: x1,
        lastY1: y1,
        lastX2: x2,
        lastY2: y2,
        waitAllUp: false,
      };
      const started = engine.handleScriptPointerDown(
        w1.x,
        w1.y,
        x1,
        y1,
        0,
        false,
        false,
        false,
        engine.attackMovePending,
        false
      );
      scriptCapturedPointerRef.current = started;
      if (started) {
        engine.handleScriptPointerMove(
          w2.x,
          w2.y,
          x2,
          y2,
          0,
          false,
          false,
          false,
          { screenX: x1, screenY: y1, wx: w1.x, wy: w1.y }
        );
      }
      if (e.cancelable) e.preventDefault();
      syncUiFromEngine();
      return;
    }

    if (twoFingerSelectRef.current.waitAllUp) return;
    if (e.changedTouches.length === 0 || touchPanRef.current.id !== null) return;
    const touch = e.changedTouches[0];
    const tx = (touch.clientX - rect.left) * (w / Math.max(1, rect.width));
    const ty = (touch.clientY - rect.top) * (h / Math.max(1, rect.height));
    mousePosRef.current = { x: tx, y: ty };
    const target = screenToWorld(tx, ty, engine.camX, engine.camY, w, h);
    const capturedByScript = engine.handleScriptPointerDown(
      target.x,
      target.y,
      tx,
      ty,
      0,
      false,
      false,
      false,
      engine.attackMovePending,
      true
    );
    scriptCapturedPointerRef.current = capturedByScript;
    touchPanRef.current = {
      id: touch.identifier,
      startX: tx,
      startY: ty,
      lastX: tx,
      lastY: ty,
      moved: false,
    };
    if (capturedByScript) {
      if (e.cancelable) e.preventDefault();
      syncUiFromEngine();
    }
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current!;
    if (engine.phase !== 'PLAYING' || optionsOpen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const { w, h } = viewSizeRef.current;

    const two = twoFingerSelectRef.current;
    if (two.active) {
      const touches = Array.from(e.touches);
      const t1 = touches.find((t) => t.identifier === two.id1);
      const t2 = touches.find((t) => t.identifier === two.id2);
      if (t1) {
        two.lastX1 = (t1.clientX - rect.left) * (w / Math.max(1, rect.width));
        two.lastY1 = (t1.clientY - rect.top) * (h / Math.max(1, rect.height));
      }
      if (t2) {
        two.lastX2 = (t2.clientX - rect.left) * (w / Math.max(1, rect.width));
        two.lastY2 = (t2.clientY - rect.top) * (h / Math.max(1, rect.height));
      }
      const w1 = screenToWorld(two.lastX1, two.lastY1, engine.camX, engine.camY, w, h);
      const w2 = screenToWorld(two.lastX2, two.lastY2, engine.camX, engine.camY, w, h);
      engine.handleScriptPointerMove(
        w2.x,
        w2.y,
        two.lastX2,
        two.lastY2,
        0,
        false,
        false,
        false,
        { screenX: two.lastX1, screenY: two.lastY1, wx: w1.x, wy: w1.y }
      );
      if (e.cancelable) e.preventDefault();
      return;
    }

    if (two.waitAllUp) return;

    const pan = touchPanRef.current;
    if (pan.id === null) return;
    const touch = Array.from(e.changedTouches).find((t) => t.identifier === pan.id);
    if (!touch) return;

    const tx = (touch.clientX - rect.left) * (w / Math.max(1, rect.width));
    const ty = (touch.clientY - rect.top) * (h / Math.max(1, rect.height));
    const dx = tx - pan.lastX;
    const dy = ty - pan.lastY;
    pan.lastX = tx;
    pan.lastY = ty;
    mousePosRef.current = { x: tx, y: ty };

    if (Math.hypot(tx - pan.startX, ty - pan.startY) > 14) {
      pan.moved = true;
    }

    if (scriptCapturedPointerRef.current || !engine.getPlayer()) {
      const target = screenToWorld(tx, ty, engine.camX, engine.camY, w, h);
      engine.handleScriptPointerMove(
        target.x,
        target.y,
        tx,
        ty,
        0,
        false,
        false,
        false
      );
      if (scriptCapturedPointerRef.current) return;
    }

    if (!pan.moved) return;

    const mapScale = getGameScale(w, h);
    if (engine.getPlayer() && engine.cameraLocked && getGameSettings(GAME_DATA).cameraMode === 'moba' && engine.cameraPanEnabled) {
      const scale = engine.cameraPanAmount;
      const maxOx = Math.max(30, Math.min(w * 0.4, Math.min(180, w * 0.22) * scale)) / mapScale;
      const maxOy = Math.max(24, Math.min(h * 0.38, Math.min(130, h * 0.22) * scale)) / mapScale;
      engine.camLookOffsetX = Math.max(
        -maxOx,
        Math.min(maxOx, engine.camLookOffsetX - (dx / mapScale) * 0.75)
      );
      engine.camLookOffsetY = Math.max(
        -maxOy,
        Math.min(maxOy, engine.camLookOffsetY - (dy / mapScale) * 0.75)
      );
      return;
    }

    engine.cameraLocked = false;
    engine.camLookOffsetX = 0;
    engine.camLookOffsetY = 0;
    engine.setCamera(
      engine.camX - dx / Math.max(0.25, mapScale),
      engine.camY - dy / Math.max(0.25, mapScale),
      w,
      h
    );
  };

  const handleCanvasTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    lastTouchTimeRef.current = performance.now();
    const engine = engineRef.current!;
    const rect = e.currentTarget.getBoundingClientRect();
    const { w, h } = viewSizeRef.current;

    const two = twoFingerSelectRef.current;
    if (two.active) {
      const ended = Array.from(e.changedTouches);
      const t1 = ended.find((t) => t.identifier === two.id1);
      const t2 = ended.find((t) => t.identifier === two.id2);
      if (t1) {
        two.lastX1 = (t1.clientX - rect.left) * (w / Math.max(1, rect.width));
        two.lastY1 = (t1.clientY - rect.top) * (h / Math.max(1, rect.height));
      }
      if (t2) {
        two.lastX2 = (t2.clientX - rect.left) * (w / Math.max(1, rect.width));
        two.lastY2 = (t2.clientY - rect.top) * (h / Math.max(1, rect.height));
      }
      if (t1 || t2 || e.touches.length < 2) {
        const w1 = screenToWorld(two.lastX1, two.lastY1, engine.camX, engine.camY, w, h);
        const w2 = screenToWorld(two.lastX2, two.lastY2, engine.camX, engine.camY, w, h);
        engine.handleScriptPointerMove(
          w2.x,
          w2.y,
          two.lastX2,
          two.lastY2,
          0,
          false,
          false,
          false,
          { screenX: two.lastX1, screenY: two.lastY1, wx: w1.x, wy: w1.y }
        );
        engine.handleScriptPointerUp(
          w2.x,
          w2.y,
          two.lastX2,
          two.lastY2,
          0,
          false,
          false,
          false
        );
        two.active = false;
        two.id1 = null;
        two.id2 = null;
        two.waitAllUp = e.touches.length > 0;
        scriptCapturedPointerRef.current = false;
        touchPanRef.current.id = null;
        if (e.cancelable) e.preventDefault();
        syncUiFromEngine();
      }
      return;
    }

    if (two.waitAllUp) {
      if (e.touches.length === 0) two.waitAllUp = false;
      touchPanRef.current.id = null;
      scriptCapturedPointerRef.current = false;
      return;
    }

    const pan = touchPanRef.current;
    if (pan.id === null) return;
    const touch = Array.from(e.changedTouches).find((t) => t.identifier === pan.id);
    if (!touch) return;

    const tx = (touch.clientX - rect.left) * (w / Math.max(1, rect.width));
    const ty = (touch.clientY - rect.top) * (h / Math.max(1, rect.height));
    const wasTap = !pan.moved;
    const wasCaptured = scriptCapturedPointerRef.current;
    pan.id = null;
    scriptCapturedPointerRef.current = false;

    if ((wasTap || wasCaptured) && e.cancelable) {
      e.preventDefault();
    }

    if (engine.phase === 'PLAYING' && !optionsOpen) {
      const target = screenToWorld(tx, ty, engine.camX, engine.camY, w, h);
      if (wasCaptured || !engine.getPlayer()) {
        engine.handleScriptPointerUp(
          target.x,
          target.y,
          tx,
          ty,
          0,
          false,
          false,
          false
        );
        syncUiFromEngine();
        if (wasCaptured) return;
      }
      if (wasTap) {
        if (engine.handleScriptGroundClick(target.x, target.y, 0, engine.attackMovePending)) {
          syncUiFromEngine();
        } else {
          engine.handleGroundOrAttackClick(target.x, target.y, engine.attackMovePending);
        }
      }
    }
  };

  const backdropParam = startMenuNode?.params?.backdrop;
  const showMenuBackdrop =
    phase !== 'PLAYING' &&
    phase !== 'PAUSED' &&
    phase !== 'GAME_OVER' &&
    backdropParam !== '';
  const trimmedBackdropParam = typeof backdropParam === 'string' ? backdropParam.trim() : '';
  const isDefaultMenuBackdrop =
    showMenuBackdrop &&
    (!trimmedBackdropParam ||
      trimmedBackdropParam === 'assets/background.jpg' ||
      trimmedBackdropParam === 'assets/menu-background.jpg' ||
      trimmedBackdropParam === 'background');
  const menuBackdropUrl =
    showMenuBackdrop && !isDefaultMenuBackdrop
      ? /^https?:|^data:|^blob:|\//.test(trimmedBackdropParam)
        ? trimmedBackdropParam
        : getSpriteDataUrl(trimmedBackdropParam)
      : '';
  const useEmbeddedMenuBackdrop = showMenuBackdrop && (isDefaultMenuBackdrop || !menuBackdropUrl);

  return (
    <div
      ref={appRootRef}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed inset-0 w-screen h-[100dvh] overflow-hidden bg-[#14101a] select-none"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={handleCanvasMouseLeave}
        onMouseDown={handleCanvasMouseDown}
        onWheel={(e) => {
          const engine = engineRef.current;
          if (!engine || engine.phase !== 'PLAYING' || optionsOpen) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const { w, h } = viewSizeRef.current;
          engine.handleScriptWheel?.(
            e.deltaX,
            e.deltaY,
            (e.clientX - rect.left) * (w / Math.max(1, rect.width)),
            (e.clientY - rect.top) * (h / Math.max(1, rect.height)),
            e.shiftKey
          );
        }}
        onTouchStart={handleCanvasTouchStart}
        onTouchMove={handleCanvasTouchMove}
        onTouchEnd={handleCanvasTouchEnd}
        onTouchCancel={handleCanvasTouchEnd}
        onContextMenu={(e) => e.preventDefault()}
        className="block w-full h-full cursor-crosshair touch-none"
      />

      {showMenuBackdrop && (
        <div
          aria-hidden="true"
          className={`pixel-img pointer-events-none fixed inset-0 z-10 overflow-hidden bg-[#14101a] ${
            useEmbeddedMenuBackdrop
              ? 'bg-[image:var(--cartridge-menu-bg)] bg-cover bg-center bg-no-repeat'
              : ''
          }`}
        >
          {!useEmbeddedMenuBackdrop && menuBackdropUrl && (
            <img
              src={menuBackdropUrl}
              alt=""
              className="pixel-img block h-full w-full object-cover object-center"
            />
          )}
        </div>
      )}

      {phase === 'START_MENU' && startMenuNode?.visible !== false && (
        <StartMenu
          screenNode={startMenuNode}
          showTitleBanner={startMenuNode?.params?.titleBanner !== false}
          uiTheme={resolvedUiTheme}
          onToggleUiTheme={handleCycleUiTheme}
          onNewGame={() => {
            uiSignalBus.emit('start_menu', 'new_game_pressed');
          }}
          onLoadGame={() => {
            uiSignalBus.emit('start_menu', 'load_game_pressed');
          }}
          onOpenEditor={() => {
            uiSignalBus.emit('start_menu', 'editor_pressed');
          }}
          onOpenOptions={() => {
            uiSignalBus.emit('start_menu', 'options_pressed');
          }}
          onQuickPlay={() => {
            uiSignalBus.emit('start_menu', 'quick_play_pressed', {
              randomGame: true,
              heroId: selectedHero,
              difficulty: selectedDifficulty,
            });
          }}
        />
      )}

      {phase === 'LOAD_MENU' && (
        <LoadMenu
          screenNode={loadMenuNode}
          saves={savedMatches}
          onLoadSave={(record) => {
            uiSignalBus.emit('load_menu', 'load_save_pressed', {
              saveId: record.id,
              record,
            });
          }}
          onDeleteSave={handleDeleteSavedMatch}
          onExportSaves={exportSavesToFile}
          onImportJson={handleImportJson}
          onResolveConflict={handleResolveImportConflict}
          onBack={() => {
            uiSignalBus.emit('load_menu', 'back_pressed');
          }}
        />
      )}

      {phase === 'GAME_SELECT' && (
        <GameSelectMenu
          screenNode={chooseMapNode}
          games={inGames.filter((entry) => entry.gameData.id !== EMPTY_GAME_DATA.id)}
          selectedGameId={selectedGameId}
          onSelectGame={(gameId) => {
            handleSelectGame(gameId);
            uiSignalBus.emit('choose_game', 'game_selected', { gameId });
          }}
          onImportGames={handleImportGamesToList}
          onDeleteCustomGame={handleDeleteCustomGame}
          onBack={() => {
            uiSignalBus.emit('choose_game', 'back_pressed');
          }}
          onContinue={() => {
            uiSignalBus.emit('choose_game', 'game_load', { gameId: selectedGameId });
          }}
        />
      )}

      {phase === 'EDITOR' && (
        <GameEditorMenu
          uiTheme={resolvedUiTheme}
          onToggleUiTheme={handleCycleUiTheme}
          onBack={() => {
            uiSignalBus.emit('editor', 'back_pressed');
          }}
          onTestGame={(customMap) => {
            uiSignalBus.emit('editor', 'test_game_pressed', {
              gameId: customMap.id,
              customMap,
            });
          }}
          onSavedGame={handleSavedCustomMap}
          onGameNameChange={setEditorMapTitle}
          initialMap={customTestGameRef.current ?? DEFAULT_EDITOR_GAME}
        />
      )}

      {isActiveGameThemePhase && (
        <style data-game-theme-runtime="true">{activeGameThemeCss}</style>
      )}

      <div
        data-game-theme-scope={isActiveGameThemePhase ? 'true' : undefined}
        data-game-theme-preset={isActiveGameThemePhase ? (activeGameData.theme?.preset ?? 'solid') : undefined}
        className="contents"
      >
      {phase === 'HERO_SELECT' && engineRef.current && (
        <ScriptScreenHost
          engine={engineRef.current}
          screenId="choose_hero"
          screenNode={chooseHeroNode}
          gameData={activeGameData}
          isEditorTest={Boolean(customTestGameRef.current)}
          controlledState={{ selectedHero, selectedDifficulty }}
          keyBindings={keyBindings}
          isFullscreen={optionsPrefs.fullscreen}
          fullscreenError={fullscreenError}
          onToggleFullscreen={() =>
            handleUpdateOptions({
              ...optionsPrefs,
              fullscreen: !optionsPrefs.fullscreen,
            })
          }
          onEmitSignal={(signal, payload) => {
            const p = (payload ?? {}) as { heroId?: HeroId; difficulty?: Difficulty };
            if (signal === 'hero_selected' && p.heroId) {
              setSelectedHero(p.heroId);
            } else if (signal === 'difficulty_changed' && p.difficulty) {
              setSelectedDifficulty(p.difficulty);
            }
            uiSignalBus.emit('choose_hero', signal, payload);
          }}
        />
      )}

      {phase === 'FACTION_SELECT' && engineRef.current && (
        <ScriptScreenHost
          engine={engineRef.current}
          screenId="choose_faction"
          screenNode={chooseFactionNode}
          gameData={activeGameData}
          isEditorTest={Boolean(customTestGameRef.current)}
          controlledState={{ selectedFaction, selectedDifficulty }}
          keyBindings={keyBindings}
          isFullscreen={optionsPrefs.fullscreen}
          fullscreenError={fullscreenError}
          onToggleFullscreen={() =>
            handleUpdateOptions({
              ...optionsPrefs,
              fullscreen: !optionsPrefs.fullscreen,
            })
          }
          onEmitSignal={(signal, payload) => {
            const p = (payload ?? {}) as { faction?: RtsFactionId; difficulty?: Difficulty };
            if (signal === 'faction_selected' && p.faction) {
              setSelectedFaction(p.faction);
            } else if (signal === 'difficulty_changed' && p.difficulty) {
              setSelectedDifficulty(p.difficulty);
            }
            uiSignalBus.emit('choose_faction', signal, payload);
          }}
        />
      )}

      {phase === 'STAGE_SELECT' && engineRef.current && (
        <ScriptScreenHost
          engine={engineRef.current}
          screenId="choose_stage"
          screenNode={chooseStageNode}
          gameData={activeGameData}
          isEditorTest={Boolean(customTestGameRef.current)}
          controlledState={{ selectedStage, selectedDifficulty }}
          keyBindings={keyBindings}
          isFullscreen={optionsPrefs.fullscreen}
          fullscreenError={fullscreenError}
          onToggleFullscreen={() =>
            handleUpdateOptions({
              ...optionsPrefs,
              fullscreen: !optionsPrefs.fullscreen,
            })
          }
          onEmitSignal={(signal, payload) => {
            const p = (payload ?? {}) as { stageId?: number; difficulty?: Difficulty };
            if (signal === 'stage_selected' && typeof p.stageId === 'number') {
              setSelectedStage(p.stageId);
            } else if (signal === 'difficulty_changed' && p.difficulty) {
              setSelectedDifficulty(p.difficulty);
            }
            uiSignalBus.emit('choose_stage', signal, payload);
          }}
        />
      )}

      {phase === 'CHESS_SETUP' && engineRef.current && (
        <ScriptScreenHost
          engine={engineRef.current}
          screenId="choose_chess_mode"
          screenNode={chooseChessNode}
          gameData={activeGameData}
          isEditorTest={Boolean(customTestGameRef.current)}
          controlledState={{
            selectedMode: selectedChessMode,
            selectedDifficulty: selectedChessDifficulty,
            selectedColor: selectedChessColor,
          }}
          keyBindings={keyBindings}
          isFullscreen={optionsPrefs.fullscreen}
          fullscreenError={fullscreenError}
          onToggleFullscreen={() =>
            handleUpdateOptions({
              ...optionsPrefs,
              fullscreen: !optionsPrefs.fullscreen,
            })
          }
          onEmitSignal={(signal, payload) => {
            const p = (payload ?? {}) as {
              chessMode?: ChessMode;
              chessDifficulty?: ChessDifficulty;
              chessPlayerColor?: ChessColor;
            };
            if (signal === 'mode_changed' && p.chessMode) {
              setSelectedChessMode(p.chessMode);
            } else if (signal === 'difficulty_changed' && p.chessDifficulty) {
              setSelectedChessDifficulty(p.chessDifficulty);
            } else if (signal === 'color_changed' && p.chessPlayerColor) {
              setSelectedChessColor(p.chessPlayerColor);
            }
            uiSignalBus.emit('choose_chess_mode', signal, payload);
          }}
        />
      )}

      {phase === 'GAME_SETUP' && engineRef.current && (
        <ScriptScreenHost
          engine={engineRef.current}
          screenId="choose_game_mode"
          screenNode={chooseMapModeNode}
          gameData={activeGameData}
          isEditorTest={Boolean(customTestGameRef.current)}
          controlledState={selectedMapSetupConfig}
          keyBindings={keyBindings}
          isFullscreen={optionsPrefs.fullscreen}
          fullscreenError={fullscreenError}
          onToggleFullscreen={() =>
            handleUpdateOptions({
              ...optionsPrefs,
              fullscreen: !optionsPrefs.fullscreen,
            })
          }
          onEmitSignal={(signal, payload) => {
            if (signal === 'config_changed' && payload && typeof payload === 'object') {
              const next = {
                ...selectedMapSetupConfigRef.current,
                ...(payload as Record<string, unknown>),
              };
              selectedMapSetupConfigRef.current = next;
              setSelectedMapSetupConfig(next);
            }
            uiSignalBus.emit('choose_game_mode', signal, payload);
          }}
        />
      )}

      {(phase === 'PLAYING' || phase === 'PAUSED' || phase === 'GAME_OVER') && (
        <GameHud
          inGameNode={inGameNode}
          shopDrawerNode={shopDrawerNode}
          buybackBannerNode={buybackBannerNode}
          pauseModalNode={pauseModalNode}
          gameOverModalNode={gameOverModalNode}
          hud={hud}
          shopOpen={shopOpen && shopDrawerNode?.visible !== false}
          topSwapped={effectiveTopSwapped}
          bottomSwapped={effectiveBottomSwapped}
          autoCastE={effectiveAutoCastE}
          showFps={optionsPrefs.showFps}
          fps={fps}
          hasCustomTheme={Boolean(activeGameData?.theme)}
          keyBindings={keyBindings}
          saveNotice={saveNotice}
          minimapRef={minimapRef}
          onToggleShop={() => {
            uiSignalBus.emit('in_game', 'shop_toggled');
          }}
          onOpenOptions={() => {
            const source = phase === 'PAUSED' ? 'pause_modal' : 'in_game';
            uiSignalBus.emit(source, 'options_pressed');
          }}
          onSaveGame={() => {
            handleSaveGame();
            uiSignalBus.emit('pause_modal', 'save_pressed');
          }}
          onPause={handlePause}
          onResume={handlePause}
          onRestart={() => {
            uiSignalBus.emit(
              phase === 'GAME_OVER' ? 'game_over_modal' : 'pause_modal',
              phase === 'GAME_OVER' ? 'play_again_pressed' : 'restart_pressed'
            );
          }}
          onChangeHero={() => {
            uiSignalBus.emit(
              phase === 'GAME_OVER' ? 'game_over_modal' : 'pause_modal',
              'change_hero_pressed'
            );
          }}
          onMainMenu={() => {
            uiSignalBus.emit(
              phase === 'GAME_OVER' ? 'game_over_modal' : 'pause_modal',
              'main_menu_pressed'
            );
          }}
          isEditorTest={Boolean(customTestGameRef.current)}
          onBackToEditor={() => {
            const matched = uiSignalBus.emit(
              phase === 'GAME_OVER' ? 'game_over_modal' : 'pause_modal',
              'back_to_editor_pressed'
            );
            if (matched === 0) {
              handleBackToEditor();
            }
          }}
          onCastAbility={handleCastAbilityFromHud}
          onAttackCommand={handleAttackCommand}
          onStopActions={handleStopActions}
          onBuyback={() => {
            handleBuyback();
            uiSignalBus.emit('buyback_banner', 'buyback_pressed');
          }}
          onRecall={handleRecall}
          onBuyItem={(itemId) => {
            handleBuyItem(itemId);
            uiSignalBus.emit('shop_drawer', 'item_bought', { itemId });
          }}
          onSellItem={(itemId) => {
            handleSellItem(itemId);
            uiSignalBus.emit('shop_drawer', 'item_sold', { itemId });
          }}
          onMinimapClick={handleMinimapClick}
          onMinimapMouseDown={handleMinimapMouseDown}
          onScriptHudAction={handleScriptHudAction}
          onTouchMove={handleTouchMove}
          onToggleAutoCastE={handleToggleAutoCastE}
        />
      )}

      {optionsOpen && optionsModalNode?.visible !== false && (
        <OptionsModal
          screenNode={optionsModalNode}
          controlBindings={activeGameData.controlBindings}
          keyBindings={keyBindings}
          gamepadBindings={gamepadBindings}
          optionsPrefs={optionsPrefs}
          connectedGamepads={connectedGamepads}
          fullscreenError={fullscreenError}
          uiTheme={resolvedUiTheme}
          customOptionDefs={customOptionDefs}
          customOptionValues={customGameOptions}
          onToggleUiTheme={handleCycleUiTheme}
          onUpdateBindings={(next) => {
            handleUpdateKeyBindings(next);
            uiSignalBus.emit('options_modal', 'bindings_updated');
          }}
          onUpdateGamepadBindings={(next) => {
            handleUpdateGamepadBindings(next);
            uiSignalBus.emit('options_modal', 'bindings_updated');
          }}
          onUpdateOptions={(next) => {
            handleUpdateOptions(next);
            uiSignalBus.emit('options_modal', 'prefs_updated', next);
          }}
          onUpdateCustomOption={handleUpdateCustomGameOption}
          onResetCustomOptions={handleResetCustomMapOptions}
          onClose={() => {
            setOptionsOpen(false);
            uiSignalBus.emit('options_modal', 'close_pressed');
          }}
        />
      )}
      </div>

      {optionsPrefs.gamepadSimulator && gamepadSimulatorNode?.visible !== false && (
        <GamepadSimulatorOverlay
          onDisableSimulator={() => {
            handleUpdateOptions({
              ...optionsPrefs,
              gamepadSimulator: false,
            });
            uiSignalBus.emit('gamepad_simulator', 'simulator_disabled');
          }}
        />
      )}

      {pendingScriptApproval && (
        <ScriptTrustModal
          gameName={pendingScriptApproval.gameData.name}
          scriptNames={pendingScriptApproval.scriptNames}
          onAllow={() => {
            const approved = pendingScriptApproval.gameData;
            trustGameScripts(approved);
            setPendingScriptApproval(null);
            const engine = engineRef.current!;
            engine.compileScripts();
            if (engine.phase === 'PLAYING' || engine.phase === 'PAUSED') {
              engine.scriptRuntime.onGameStart(engine);
            }
            syncUiFromEngine();
          }}
          onDeny={() => {
            setPendingScriptApproval(null);
          }}
        />
      )}

      {activeCreatorReq && activeGameData.characterCreator && (
        <CharacterCreatorOverlay
          config={activeGameData.characterCreator}
          rigId={activeCreatorReq.rigId}
          initialAppearance={activeCreatorReq.initial}
          allowCancel={activeCreatorReq.allowCancel}
          title={activeCreatorReq.title}
          subtitle={activeCreatorReq.subtitle}
          confirmLabel={activeCreatorReq.confirmLabel}
          spriteRevision={spriteRevision}
          onConfirm={(appearance) => {
            const req = activeCreatorReq;
            setActiveCreatorReq(null);
            req.onComplete?.(appearance);
          }}
          onCancel={() => {
            const req = activeCreatorReq;
            setActiveCreatorReq(null);
            req.onCancel?.();
          }}
        />
      )}

      {activeStoryReq && activeGameData.storyScenes && (
        <StoryCutsceneOverlay
          library={activeGameData.storyScenes}
          sceneId={activeStoryReq.sceneId}
          initialFlags={activeStoryReq.flags}
          characterConfig={activeGameData.characterCreator}
          playerAppearance={
            (engineRef.current?.scriptState.__savedCharacter as SavedCharacterAppearance | undefined) ??
            null
          }
          spriteRevision={spriteRevision}
          onTrigger={(trigger) => {
            activeStoryReq.onTrigger?.(trigger);
          }}
          onComplete={(finalFlags, skipped) => {
            const req = activeStoryReq;
            runtimeOverlays.setStoryPlaying(false);
            setActiveStoryReq(null);
            req.onComplete?.(finalFlags, skipped);
          }}
        />
      )}

      <ScreenTransitionOverlay rootRef={appRootRef} />
    </div>
  );
}
