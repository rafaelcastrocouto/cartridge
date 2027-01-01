import React from 'react';
import SPRITE_COLLECTION from '../../../../games/empty/empty-sprite-collection.json';
import { SpriteCollectionManifest } from '../../../app/atlas';
import {
  CELL_SIZE,
  decodeCustomLayerTiles,
  getGameSettings,
  AudioSample,
  ControlBindings,
  CustomUnitDef,
  GameData,
  EditorLayerSettings,
  FrameAnimationLibrary,
  MirrorAxis,
  GameSoundtrack,
  syncHeroConfigsFromGameData,
  WORLD_TILES_X,
  WORLD_TILES_Y,
} from '../../../app/constants';
import {
  cloneFrameAnimationLibrary,
  createStarterFrameAnimationLibrary,
} from '../../../app/frameAnimations';
import { cloneGameHudBadgesConfig, createEmptyHudBadgesConfig } from '../../../app/hudBadges';
import {
  cloneGameThemeConfig,
  createDefaultThemeConfig,
  type GameThemeConfig,
} from '../../../app/gameTheme';
import {
  cloneCharacterCreatorConfig,
  createDefaultAppearance,
  createDefaultCharacterCreatorConfig,
  type CharacterCreatorConfig,
  type SavedCharacterAppearance,
} from '../../../app/characterCreator';
import {
  cloneStoryLibrary,
  createDefaultStoryLibrary,
  type StoryLibrary,
} from '../../../app/storyScenes';
import type { GameHudBadgesConfig } from '../../../app/types';
import type { HudBadgeSelection } from '../hudBadges';
import { cloneControlBindings } from '../../../app/keybindings';
import { cloneGameActionRules, ActionRule } from '../../../app/gameActions';
import { resolveGameScripts } from '../../../app/gameScriptsZip';
import {
  ensureUiScriptEntry,
  GAME_UI_SCRIPT_FILENAME,
  parseGameUiFlowFromScript,
} from '../../../app/gameUiScripts';
import { cloneSoundtrack, createStarterSoundtrack } from '../midi';
import { cloneAudioSamples } from '../sample';
import {
  filterUiFlowGraphForEditor,
  getLiveUiFlowGraph,
  mergeShellAndGameUiFlow,
  UiFlowGraph,
} from '../../../app/uiFlow';
import {
  deleteCustomGame,
  extractGameCandidatesFromJsonText,
  getGames,
  ImportedGameCandidate,
  InGameEntry,
  saveCustomGame,
} from '../../../app/gameStorage';
import { normalizeSpriteCollectionManifest } from '../atlas';
import { setGameAtlasSheet, setGameCustomSprites } from '../../../app/sprites';
import { exportSpriteCollectionSheet, ImageBox, PAINT_PALETTE_COLORS } from '../paint';
import { getProceduralGameObjects } from '../path';
import { TileArea } from '../tiles';
import {
  ActionPickTarget,
  ALL_PALETTE_ITEMS,
  cloneSnapshot,
  customUnitDefToPaletteItem,
  EDITOR_MAP_STORAGE_KEY,
  EditorPanel,
  EditorSnapshot,
  EMPTY_SNAPSHOT,
  getLayerSettings,
  hydrateEditorGameData,
  hydrateObjectOverridesFromGame,
  hydratePlacedItemsFromGameData,
  ImageSpriteLayer,
  LayerKey,
  ObjectOverride,
  SelectedEntity,
  SelectionDrag,
  serializeEditedGameData,
} from '../types';
import { AtlasUndoEntry, ImageUndoEntry, ObjectDragState } from './types';

interface UseGamePersistenceParams {
  baseData: GameData;
  customSprites: Record<string, string>;
  atlasManifest: SpriteCollectionManifest;
  layerSettings: EditorLayerSettings;
  objectOverrides: Record<string, ObjectOverride>;
  customUnits: CustomUnitDef[];
  removedPaletteUnitIds: string[];
  gameActions: ActionRule[];
  audioSamples: AudioSample[];
  soundtrack: GameSoundtrack;
  frameAnimations: FrameAnimationLibrary;
  characterCreator: CharacterCreatorConfig;
  storyScenes: StoryLibrary;
  hudBadges: GameHudBadgesConfig;
  themeConfig: GameThemeConfig;
  gameScripts: Record<string, string>;
  getPackedScriptsZip?: (scripts: Record<string, string>) => string | undefined;
  uiFlow: UiFlowGraph;
  controlBindings?: ControlBindings;
  imagePaletteColors: string[];
  snapshot: EditorSnapshot;
  mirrorSymmetry: boolean;
  mirrorAxis: MirrorAxis;
  selectedImageSpriteKey: string;
  saveGameName: string;
  fileInputRef: React.MutableRefObject<HTMLInputElement | null>;
  latestCustomSpritesRef: React.MutableRefObject<Record<string, string>>;
  latestAtlasImageDataUrlRef?: React.MutableRefObject<string | undefined>;
  imageSelectionDragRef: React.MutableRefObject<{ x: number; y: number } | null>;
  selectionDragRef: React.MutableRefObject<SelectionDrag | null>;
  objectDragRef: React.MutableRefObject<ObjectDragState | null>;
  setBaseGame: React.Dispatch<React.SetStateAction<GameData>>;
  setLayerSettings: React.Dispatch<React.SetStateAction<EditorLayerSettings>>;
  setCustomUnits: React.Dispatch<React.SetStateAction<CustomUnitDef[]>>;
  setRemovedPaletteUnitIds: React.Dispatch<React.SetStateAction<string[]>>;
  setObjectOverrides: React.Dispatch<React.SetStateAction<Record<string, ObjectOverride>>>;
  setAtlasManifest: React.Dispatch<React.SetStateAction<SpriteCollectionManifest>>;
  setCustomSprites: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setSelectedImageSpriteKey: React.Dispatch<React.SetStateAction<string>>;
  setSelectedImageSpriteKeys?: React.Dispatch<React.SetStateAction<string[]>>;
  setImageWorkspaceKey: React.Dispatch<React.SetStateAction<string>>;
  setImageLayerStacks: React.Dispatch<React.SetStateAction<Record<string, ImageSpriteLayer[]>>>;
  setActiveImageLayerIds: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setImagePaletteColors: React.Dispatch<React.SetStateAction<string[]>>;
  setImageReloadNonce: React.Dispatch<React.SetStateAction<number>>;
  setSnapshot: React.Dispatch<React.SetStateAction<EditorSnapshot>>;
  setLayersVisible: React.Dispatch<React.SetStateAction<Record<LayerKey, boolean>>>;
  setUndoStack: React.Dispatch<React.SetStateAction<EditorSnapshot[]>>;
  setRedoStack: React.Dispatch<React.SetStateAction<EditorSnapshot[]>>;
  setImageUndoStack: React.Dispatch<React.SetStateAction<ImageUndoEntry[]>>;
  setImageRedoStack: React.Dispatch<React.SetStateAction<ImageUndoEntry[]>>;
  setAtlasUndoStack: React.Dispatch<React.SetStateAction<AtlasUndoEntry[]>>;
  setAtlasRedoStack: React.Dispatch<React.SetStateAction<AtlasUndoEntry[]>>;
  setSelectedTileArea: React.Dispatch<React.SetStateAction<TileArea | null>>;
  setSelectedTileLayerId: React.Dispatch<React.SetStateAction<string>>;
  setSelectedPixelArea: React.Dispatch<React.SetStateAction<ImageBox | null>>;
  setImageSelectionBox: React.Dispatch<React.SetStateAction<ImageBox | null>>;
  setSelectionBox: React.Dispatch<
    React.SetStateAction<{ x1: number; y1: number; x2: number; y2: number } | null>
  >;
  setSelectedPathId: React.Dispatch<React.SetStateAction<string | null>>;
  setBoxSelectedEntities: React.Dispatch<React.SetStateAction<SelectedEntity[]>>;
  setGameActions: React.Dispatch<React.SetStateAction<ActionRule[]>>;
  setAudioSamples: React.Dispatch<React.SetStateAction<AudioSample[]>>;
  setSelectedSampleId: React.Dispatch<React.SetStateAction<string | null>>;
  setSoundtrack: React.Dispatch<React.SetStateAction<GameSoundtrack>>;
  setActiveMidiSongId: React.Dispatch<React.SetStateAction<string>>;
  setActiveMidiInstrumentId: React.Dispatch<React.SetStateAction<string>>;
  setFrameAnimations: React.Dispatch<React.SetStateAction<FrameAnimationLibrary>>;
  setFrameUndoStack: React.Dispatch<React.SetStateAction<FrameAnimationLibrary[]>>;
  setFrameRedoStack: React.Dispatch<React.SetStateAction<FrameAnimationLibrary[]>>;
  setSelectedFrameAnimationId: React.Dispatch<React.SetStateAction<string>>;
  setSelectedFrameTrackId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedFrameKeyframeId: React.Dispatch<React.SetStateAction<string | null>>;
  setCharacterCreator: React.Dispatch<React.SetStateAction<CharacterCreatorConfig>>;
  setCharUndoStack: React.Dispatch<React.SetStateAction<CharacterCreatorConfig[]>>;
  setCharRedoStack: React.Dispatch<React.SetStateAction<CharacterCreatorConfig[]>>;
  setSelectedCharRigId: React.Dispatch<React.SetStateAction<string>>;
  setSelectedCharSlotId: React.Dispatch<React.SetStateAction<string>>;
  setCharPreviewAppearance: React.Dispatch<React.SetStateAction<SavedCharacterAppearance>>;
  setStoryLibrary: React.Dispatch<React.SetStateAction<StoryLibrary>>;
  setStoryUndoStack: React.Dispatch<React.SetStateAction<StoryLibrary[]>>;
  setStoryRedoStack: React.Dispatch<React.SetStateAction<StoryLibrary[]>>;
  setSelectedStorySceneId: React.Dispatch<React.SetStateAction<string>>;
  setSelectedStoryBeatId: React.Dispatch<React.SetStateAction<string>>;
  setHudBadges: React.Dispatch<React.SetStateAction<GameHudBadgesConfig>>;
  setHudBadgesUndoStack: React.Dispatch<React.SetStateAction<GameHudBadgesConfig[]>>;
  setHudBadgesRedoStack: React.Dispatch<React.SetStateAction<GameHudBadgesConfig[]>>;
  setSelectedHudBadge: React.Dispatch<React.SetStateAction<HudBadgeSelection>>;
  setThemeConfig: React.Dispatch<React.SetStateAction<GameThemeConfig>>;
  setThemeUndoStack: React.Dispatch<React.SetStateAction<GameThemeConfig[]>>;
  setThemeRedoStack: React.Dispatch<React.SetStateAction<GameThemeConfig[]>>;
  setSelectedThemeElement: React.Dispatch<React.SetStateAction<string>>;
  setGameScripts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onSyncGameScriptsToIde?: (scripts?: Record<string, string>, editGame?: boolean) => void;
  onEditGameChange?: (editGame: boolean) => void;
  setSelectedRuleId: React.Dispatch<React.SetStateAction<string | null>>;
  setPickTarget: React.Dispatch<React.SetStateAction<ActionPickTarget>>;
  setUiFlow: React.Dispatch<React.SetStateAction<UiFlowGraph>>;
  setControlBindings?: React.Dispatch<React.SetStateAction<ControlBindings>>;
  setUiUndoStack: React.Dispatch<React.SetStateAction<UiFlowGraph[]>>;
  setUiRedoStack: React.Dispatch<React.SetStateAction<UiFlowGraph[]>>;
  setSelectedUiScreenId: React.Dispatch<React.SetStateAction<string | null>>;
  setEditingUiScreenId?: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedUiDomElementId?: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedUiConnectionId: React.Dispatch<React.SetStateAction<string | null>>;
  setPendingConnectSourceId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedEntity: React.Dispatch<React.SetStateAction<SelectedEntity>>;
  setStatusMessage: React.Dispatch<React.SetStateAction<string>>;
  setInGames: React.Dispatch<React.SetStateAction<InGameEntry[]>>;
  setEditorPanel: React.Dispatch<React.SetStateAction<EditorPanel>>;
  setSaveGameName: React.Dispatch<React.SetStateAction<string>>;
  setSaveGameError: React.Dispatch<React.SetStateAction<string>>;
  setPendingImportFile: React.Dispatch<
    React.SetStateAction<{ fileName: string; candidates: ImportedGameCandidate[] } | null>
  >;
  onSavedGame?: (savedGame: GameData) => void;
  onTestGame: (gameData: GameData) => void;
}

export function useGamePersistence(params: UseGamePersistenceParams) {
  const {
    baseData,
    atlasManifest,
    layerSettings,
    objectOverrides,
    customUnits,
    removedPaletteUnitIds,
    gameActions,
    audioSamples,
    soundtrack,
    frameAnimations,
    characterCreator,
    storyScenes,
    hudBadges,
    themeConfig,
    gameScripts,
    getPackedScriptsZip,
    uiFlow,
    controlBindings,
    imagePaletteColors,
    snapshot,
    mirrorSymmetry,
    mirrorAxis,
    selectedImageSpriteKey,
    saveGameName,
    fileInputRef,
    latestCustomSpritesRef,
    latestAtlasImageDataUrlRef,
    imageSelectionDragRef,
    selectionDragRef,
    objectDragRef,
    setBaseGame,
    setLayerSettings,
    setCustomUnits,
    setRemovedPaletteUnitIds,
    setObjectOverrides,
    setAtlasManifest,
    setCustomSprites,
    setSelectedImageSpriteKey,
    setSelectedImageSpriteKeys,
    setImageWorkspaceKey,
    setImageLayerStacks,
    setActiveImageLayerIds,
    setImagePaletteColors,
    setImageReloadNonce,
    setSnapshot,
    setLayersVisible,
    setUndoStack,
    setRedoStack,
    setImageUndoStack,
    setImageRedoStack,
    setAtlasUndoStack,
    setAtlasRedoStack,
    setSelectedTileArea,
    setSelectedTileLayerId,
    setSelectedPixelArea,
    setImageSelectionBox,
    setSelectionBox,
    setSelectedPathId,
    setBoxSelectedEntities,
    setGameActions,
    setAudioSamples,
    setSelectedSampleId,
    setSoundtrack,
    setActiveMidiSongId,
    setActiveMidiInstrumentId,
    setFrameAnimations,
    setFrameUndoStack,
    setFrameRedoStack,
    setSelectedFrameAnimationId,
    setSelectedFrameTrackId,
    setSelectedFrameKeyframeId,
    setCharacterCreator,
    setCharUndoStack,
    setCharRedoStack,
    setSelectedCharRigId,
    setSelectedCharSlotId,
    setCharPreviewAppearance,
    setStoryLibrary,
    setStoryUndoStack,
    setStoryRedoStack,
    setSelectedStorySceneId,
    setSelectedStoryBeatId,
    setHudBadges,
    setHudBadgesUndoStack,
    setHudBadgesRedoStack,
    setSelectedHudBadge,
    setThemeConfig,
    setThemeUndoStack,
    setThemeRedoStack,
    setSelectedThemeElement,
    setGameScripts,
    onSyncGameScriptsToIde,
    onEditGameChange,
    setSelectedRuleId,
    setPickTarget,
    setUiFlow,
    setControlBindings,
    setUiUndoStack,
    setUiRedoStack,
    setSelectedUiScreenId,
    setEditingUiScreenId,
    setSelectedUiDomElementId,
    setSelectedUiConnectionId,
    setPendingConnectSourceId,
    setSelectedEntity,
    setStatusMessage,
    setInGames,
    setEditorPanel,
    setSaveGameName,
    setSaveGameError,
    setPendingImportFile,
    onSavedGame,
    onTestGame,
  } = params;

  const buildEditedGameData = (bakedAtlasImageDataUrl?: string): GameData =>
    serializeEditedGameData({
      baseData,
      customSprites: {},
      atlasManifest,
      atlasImageDataUrl: bakedAtlasImageDataUrl ?? latestAtlasImageDataUrlRef?.current,
      layerSettings,
      objectOverrides,
      customUnits,
      removedPaletteUnitIds,
      actions: gameActions,
      audioSamples,
      soundtrack,
      frameAnimations,
      characterCreator,
      storyScenes,
      hudBadges,
      theme: themeConfig,
      scripts: gameScripts,
      scriptsZip: getPackedScriptsZip?.(gameScripts),
      uiFlow,
      controlBindings,
      colorPalette: imagePaletteColors,
      snapshot,
      getProceduralObjects: (m, s) => getProceduralGameObjects(m, s, mirrorSymmetry, mirrorAxis),
    });

  const bakeEditedSpritesIntoAtlas = async (): Promise<string | undefined> => {
    const pendingOverrides = latestCustomSpritesRef.current;
    const hasPending = Object.keys(pendingOverrides).length > 0;
    if (!hasPending) {
      return latestAtlasImageDataUrlRef?.current;
    }
    const baked = await exportSpriteCollectionSheet({
      manifest: atlasManifest,
      overrides: pendingOverrides,
      drawGuides: false,
    });
    if (baked.ok) {
      if (latestAtlasImageDataUrlRef) {
        latestAtlasImageDataUrlRef.current = baked.dataUrl;
      }
      setGameAtlasSheet(baked.dataUrl, atlasManifest);
      setGameCustomSprites({});
      latestCustomSpritesRef.current = {};
      setCustomSprites({});
      return baked.dataUrl;
    }
    return latestAtlasImageDataUrlRef?.current;
  };

  const loadGameIntoEditor = (gameData: GameData, status: string) => {
    const hydrated = hydrateEditorGameData(gameData);
    syncHeroConfigsFromGameData(hydrated);
    const loadedCustomUnits = hydrated.customUnits?.map((unit) => ({ ...unit })) ?? [];
    const loadedRemovedUnitIds = hydrated.removedPaletteUnitIds
      ? [...hydrated.removedPaletteUnitIds]
      : [];
    setBaseGame(hydrated);
    setLayerSettings(getLayerSettings(hydrated));
    setCustomUnits(loadedCustomUnits);
    setRemovedPaletteUnitIds(loadedRemovedUnitIds);
    setObjectOverrides(
      hydrateObjectOverridesFromGame(hydrated, [
        ...ALL_PALETTE_ITEMS,
        ...loadedCustomUnits.map(customUnitDefToPaletteItem),
      ])
    );
    const loadedManifest = normalizeSpriteCollectionManifest(
      (hydrated.atlasLayout ?? SPRITE_COLLECTION) as Partial<SpriteCollectionManifest>
    );
    setGameAtlasSheet(hydrated.atlasImageDataUrl, loadedManifest);
    if (latestAtlasImageDataUrlRef) {
      latestAtlasImageDataUrlRef.current = hydrated.atlasImageDataUrl;
    }
    setAtlasManifest(loadedManifest);
    latestCustomSpritesRef.current = { ...hydrated.customSprites };
    setCustomSprites({ ...hydrated.customSprites });
    const nextSpriteKey = loadedManifest.sprites.some((s) => s.key === selectedImageSpriteKey)
      ? selectedImageSpriteKey
      : loadedManifest.sprites[0]?.key ?? 'roTree';
    setSelectedImageSpriteKey(nextSpriteKey);
    setSelectedImageSpriteKeys?.(nextSpriteKey ? [nextSpriteKey] : []);
    setImageWorkspaceKey(nextSpriteKey);
    setImageLayerStacks({});
    setActiveImageLayerIds({});
    setImagePaletteColors(
      hydrated.colorPalette?.length ? [...hydrated.colorPalette] : [...PAINT_PALETTE_COLORS]
    );
    setImageReloadNonce((n) => n + 1);
    const hydratedSnapshot = cloneSnapshot(EMPTY_SNAPSHOT);
    for (const layer of hydrated.editorLayers?.tiles?.customLayers ?? []) {
      hydratedSnapshot.customLayerTiles[layer.id] = decodeCustomLayerTiles(layer.tiles);
    }
    hydratedSnapshot.placedItems = hydratePlacedItemsFromGameData(hydrated, loadedCustomUnits);
    setSnapshot(hydratedSnapshot);
    setLayersVisible((prev) => ({
      ...prev,
      terrainLane: !hydrated.editorLayers?.tiles?.laneDeleted,
    }));
    setUndoStack([]);
    setRedoStack([]);
    setImageUndoStack([]);
    setImageRedoStack([]);
    setAtlasUndoStack([]);
    setAtlasRedoStack([]);
    setSelectedTileArea(null);
    setSelectedTileLayerId('grass');
    setSelectedPixelArea(null);
    setImageSelectionBox(null);
    imageSelectionDragRef.current = null;
    selectionDragRef.current = null;
    objectDragRef.current = null;
    setSelectionBox(null);
    setSelectedPathId(null);
    setBoxSelectedEntities([]);
    const loadedActions = hydrated.actions ? cloneGameActionRules(hydrated.actions) : [];
    setGameActions(loadedActions);
    const loadedAudioSamples = cloneAudioSamples(hydrated.audioSamples);
    setAudioSamples(loadedAudioSamples);
    setSelectedSampleId(loadedAudioSamples[0]?.id ?? null);
    const loadedSoundtrack =
      cloneSoundtrack(hydrated.soundtrack) ?? createStarterSoundtrack();
    setSoundtrack(loadedSoundtrack);
    const initialSong =
      loadedSoundtrack.songs.find((s) => s.id === loadedSoundtrack.activeSongId) ??
      loadedSoundtrack.songs[0];
    setActiveMidiSongId(initialSong?.id ?? '');
    setActiveMidiInstrumentId(initialSong?.instruments[0]?.id ?? '');
    const loadedFrameAnimations =
      cloneFrameAnimationLibrary(hydrated.frameAnimations) ??
      createStarterFrameAnimationLibrary(hydrated.customUnits);
    setFrameAnimations(loadedFrameAnimations);
    setFrameUndoStack([]);
    setFrameRedoStack([]);
    const initialFrameAnim =
      loadedFrameAnimations.animations.find(
        (a) => a.id === loadedFrameAnimations.activeAnimationId
      ) ?? loadedFrameAnimations.animations[0];
    setSelectedFrameAnimationId(initialFrameAnim?.id ?? '');
    setSelectedFrameTrackId(initialFrameAnim?.tracks[0]?.id ?? null);
    setSelectedFrameKeyframeId(initialFrameAnim?.tracks[0]?.keyframes[0]?.id ?? null);
    const loadedCharCreator = hydrated.characterCreator
      ? cloneCharacterCreatorConfig(hydrated.characterCreator)
      : createDefaultCharacterCreatorConfig();
    setCharacterCreator(loadedCharCreator);
    setCharUndoStack([]);
    setCharRedoStack([]);
    const initialRig =
      loadedCharCreator.rigs.find((r) => r.id === loadedCharCreator.defaultRigId) ??
      loadedCharCreator.rigs[0];
    setSelectedCharRigId(initialRig?.id ?? '');
    setSelectedCharSlotId(initialRig?.slots[0]?.id ?? '');
    setCharPreviewAppearance(createDefaultAppearance(loadedCharCreator, initialRig?.id));
    const loadedStoryLibrary = hydrated.storyScenes
      ? cloneStoryLibrary(hydrated.storyScenes)
      : createDefaultStoryLibrary();
    setStoryLibrary(loadedStoryLibrary);
    setStoryUndoStack([]);
    setStoryRedoStack([]);
    const initialScene = loadedStoryLibrary.scenes[0];
    setSelectedStorySceneId(initialScene?.id ?? '');
    setSelectedStoryBeatId(initialScene?.beats[0]?.id ?? '');
    const loadedHudBadges =
      cloneGameHudBadgesConfig(hydrated.hudBadges) ?? createEmptyHudBadgesConfig();
    setHudBadges(loadedHudBadges);
    setHudBadgesUndoStack([]);
    setHudBadgesRedoStack([]);
    setSelectedHudBadge(
      loadedHudBadges.statuses[0]
        ? { kind: 'status', id: loadedHudBadges.statuses[0].id }
        : loadedHudBadges.passives[0]
          ? { kind: 'passive', id: loadedHudBadges.passives[0].id }
          : null
    );
    const loadedTheme = cloneGameThemeConfig(hydrated.theme) ?? createDefaultThemeConfig('solid');
    setThemeConfig(loadedTheme);
    setThemeUndoStack([]);
    setThemeRedoStack([]);
    setSelectedThemeElement('window');
    const loadedScriptsRaw = resolveGameScripts(hydrated) ?? {};
    const scriptParsedUiFlow = loadedScriptsRaw[GAME_UI_SCRIPT_FILENAME]
      ? parseGameUiFlowFromScript(loadedScriptsRaw[GAME_UI_SCRIPT_FILENAME])
      : null;
    const loadedUiFlow = mergeShellAndGameUiFlow(
      getLiveUiFlowGraph(),
      hydrated.uiFlow ?? scriptParsedUiFlow
    );
    const loadedScripts = ensureUiScriptEntry(loadedScriptsRaw, loadedUiFlow);
    const loadedEditGame = Boolean(getGameSettings(hydrated).editGame);
    onEditGameChange?.(loadedEditGame);
    setGameScripts(loadedScripts);
    onSyncGameScriptsToIde?.(loadedScripts, loadedEditGame);
    setSelectedRuleId(loadedActions[0]?.id ?? null);
    setPickTarget(null);
    setUiFlow(loadedUiFlow);
    setControlBindings?.(cloneControlBindings(hydrated.controlBindings));
    setUiUndoStack([]);
    setUiRedoStack([]);
    const visibleUi = filterUiFlowGraphForEditor(loadedUiFlow, loadedEditGame);
    setSelectedUiScreenId(visibleUi.screens[0]?.id ?? null);
    setEditingUiScreenId?.(null);
    setSelectedUiDomElementId?.(null);
    setSelectedUiConnectionId(null);
    setPendingConnectSourceId(null);
    const loadedCellSize = hydrated.world?.cellSize ?? CELL_SIZE;
    setSelectedEntity({
      source: 'none',
      title: hydrated.name,
      kind: 'Loaded Game',
      behavior: 'Game loaded',
      x: Math.round(((hydrated.world?.tilesX ?? WORLD_TILES_X) * loadedCellSize) / 2),
      y: Math.round(((hydrated.world?.tilesY ?? WORLD_TILES_Y) * loadedCellSize) / 2),
      radius: 0,
      spriteKey: 'ui_icon_map',
    });
    setStatusMessage(status);
  };

  const handleOpenInGameDialog = () => {
    setInGames(getGames());
    setEditorPanel('openGame');
  };

  const handleLoadInGame = (entry: InGameEntry) => {
    loadGameIntoEditor(entry.gameData, `Opened game "${entry.gameData.name}".`);
    setEditorPanel(null);
  };

  const HandleDeleteGame = (gameId: string, gameName: string) => {
    const nextGames = deleteCustomGame(gameId);
    setInGames(nextGames);
    setStatusMessage(`Deleted saved game "${gameName}".`);
  };

  const handleOpenSaveGameDialog = () => {
    setInGames(getGames());
    setSaveGameName(baseData.name || 'Custom Game');
    setSaveGameError('');
    setEditorPanel('saveGame');
  };

  const handleConfirmSaveInGame = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const bakedAtlasUrl = await bakeEditedSpritesIntoAtlas();
    const edited = buildEditedGameData(bakedAtlasUrl);
    const res = saveCustomGame(edited, saveGameName, baseData.id);
    if (!res.ok || !res.savedGame) {
      setSaveGameError(res.error || 'Could not save game.');
      return;
    }
    if (res.games) setInGames(res.games);
    loadGameIntoEditor(res.savedGame, `Saved "${res.savedGame.name}" to your games.`);
    onSavedGame?.(res.savedGame);
    setEditorPanel(null);
  };

  const handleExportGame = async () => {
    const bakedAtlasUrl = await bakeEditedSpritesIntoAtlas();
    const edited = buildEditedGameData(bakedAtlasUrl);
    try {
      window.localStorage.setItem(EDITOR_MAP_STORAGE_KEY, JSON.stringify(edited));
    } catch {
      // Ignore quota errors if localStorage is restricted
    }
    const json = JSON.stringify(edited, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${edited.id || 'cartridge'}-game.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusMessage(`Exported ${edited.id || 'cartridge'}-game.json.`);
  };

  const handleTriggerLoad = () => {
    fileInputRef.current?.click();
  };

  const loadImportedCandidateIntoEditor = (candidate: ImportedGameCandidate, fileName: string) => {
    const label =
      candidate.sourceKind === 'save'
        ? `Loaded game "${candidate.gameData.name}" from save "${candidate.sourceLabel}" (${fileName}).`
        : `Loaded game "${candidate.gameData.name}" from ${fileName}.`;
    loadGameIntoEditor(candidate.gameData, label);
  };

  const handleLoadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const extracted = extractGameCandidatesFromJsonText(text);
      if (!extracted.ok || !extracted.candidates) {
        setStatusMessage(extracted.error ?? 'Could not load game from file.');
        return;
      }
      if (extracted.candidates.length === 1) {
        loadImportedCandidateIntoEditor(extracted.candidates[0], file.name);
        return;
      }
      setPendingImportFile({ fileName: file.name, candidates: extracted.candidates });
    } catch (error) {
      setStatusMessage(
        error instanceof Error
          ? `Could not load game JSON: ${error.message}`
          : 'Could not load game JSON.'
      );
    }
  };

  const handleTest = async () => {
    const bakedAtlasUrl = await bakeEditedSpritesIntoAtlas();
    const edited = buildEditedGameData(bakedAtlasUrl);
    try {
      window.localStorage.setItem(EDITOR_MAP_STORAGE_KEY, JSON.stringify(edited));
    } catch {
      // Ignore storage failures
    }
    onTestGame(edited);
  };

  return {
    buildEditedGameData,
    loadGameIntoEditor,
    handleOpenInGameDialog,
    handleLoadInGame,
    HandleDeleteGame,
    handleOpenSaveGameDialog,
    handleConfirmSaveInGame,
    handleExportGame,
    handleTriggerLoad,
    loadImportedCandidateIntoEditor,
    handleLoadFile,
    handleTest,
  };
}
