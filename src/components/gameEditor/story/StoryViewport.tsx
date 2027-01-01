import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Flag,
  Grid3X3,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  createDefaultAppearance,
  getCompositedCharacterDataUrl,
  type CharacterCreatorConfig,
} from '../../../app/characterCreator';
import { getSpriteCanvas, getSpriteDataUrl } from '../../../app/sprites';
import {
  applyFlagMutation,
  buildInitialStoryFlags,
  evaluateFlagCondition,
  STORY_BEAT_META,
  type StoryBeat,
  type StoryFlagValue,
  type StoryLibrary,
  type StorySceneDef,
} from '../../../app/storyScenes';

interface StoryViewportProps {
  library: StoryLibrary;
  characterConfig?: CharacterCreatorConfig;
  selectedSceneId: string;
  selectedBeatId: string;
  spriteRevision?: number;
  zoom?: number;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomReset?: () => void;
  onSelectScene?: (sceneId: string) => void;
  onSelectBeat: (beatId: string) => void;
  onUpdateScene: (sceneId: string, fn: (scene: StorySceneDef) => StorySceneDef) => void;
}

function makeBeatId(): string {
  return `beat_${Math.random().toString(36).slice(2, 8)}`;
}

function makeBeat(kind: StoryBeat['kind']): StoryBeat {
  const id = makeBeatId();
  if (kind === 'dialog') {
    return { id, kind, text: 'New dialog line...', portraitSide: 'left', typewriterSpeed: 38 };
  }
  if (kind === 'camera') {
    return { id, kind, target: 'reset', zoom: 1.05, durationMs: 500, fade: 'none', letterbox: true };
  }
  if (kind === 'choice') {
    return {
      id,
      kind,
      prompt: 'Choose what to say:',
      portraitSide: 'left',
      options: [
        { id: `opt_${Math.random().toString(36).slice(2, 6)}`, label: 'Sounds great!' },
        { id: `opt_${Math.random().toString(36).slice(2, 6)}`, label: 'Tell me more' },
      ],
    };
  }
  if (kind === 'trigger') {
    return { id, kind, action: 'set_flag', value: true };
  }
  if (kind === 'motion') {
    return { id, kind, motion: 'hop', durationMs: 450 };
  }
  return { id, kind: 'wait', durationMs: 700 };
}

function cloneBeatWithNewId(beat: StoryBeat): StoryBeat {
  const copy = JSON.parse(JSON.stringify(beat)) as StoryBeat;
  copy.id = makeBeatId();
  if (copy.kind === 'choice') {
    copy.options = copy.options.map((opt) => ({
      ...opt,
      id: `opt_${Math.random().toString(36).slice(2, 6)}`,
    }));
  }
  return copy;
}

export const StoryViewport: React.FC<StoryViewportProps> = ({
  library,
  characterConfig,
  selectedSceneId,
  selectedBeatId,
  spriteRevision = 0,
  zoom = 1,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onSelectScene,
  onSelectBeat,
  onUpdateScene,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewFlags, setPreviewFlags] = useState<Record<string, StoryFlagValue>>(() =>
    buildInitialStoryFlags(library)
  );
  const [typedLen, setTypedLen] = useState(999);
  const [lastLog, setLastLog] = useState('');
  const [showGuides, setShowGuides] = useState(false);
  const [showFlagsBar, setShowFlagsBar] = useState(false);
  const [shakeTick, setShakeTick] = useState(0);

  const scene = library.scenes.find((s) => s.id === selectedSceneId) ?? library.scenes[0];
  const beatIndex = scene ? Math.max(0, scene.beats.findIndex((b) => b.id === selectedBeatId)) : -1;
  const activeBeat = scene && beatIndex >= 0 ? scene.beats[beatIndex] : undefined;

  useEffect(() => {
    setPreviewFlags(buildInitialStoryFlags(library));
    setLastLog('');
  }, [library.flags]);

  // Keyboard shortcuts: ArrowLeft / ArrowRight step beats, Space plays/pauses
  useEffect(() => {
    if (!scene) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft' && beatIndex > 0) {
        e.preventDefault();
        setIsPlaying(false);
        const prev = scene.beats[beatIndex - 1];
        if (prev) onSelectBeat(prev.id);
      } else if (e.key === 'ArrowRight' && beatIndex < scene.beats.length - 1) {
        e.preventDefault();
        setIsPlaying(false);
        const next = scene.beats[beatIndex + 1];
        if (next) onSelectBeat(next.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scene, beatIndex, onSelectBeat]);

  // Trigger brief wobble counter on shake camera / motion beats
  useEffect(() => {
    if (
      (activeBeat?.kind === 'camera' && (activeBeat.shake ?? 0) > 0) ||
      (activeBeat?.kind === 'motion' && (activeBeat.motion === 'shake' || activeBeat.motion === 'hop'))
    ) {
      setShakeTick((n) => n + 1);
    }
  }, [activeBeat?.id, activeBeat?.kind]);

  useEffect(() => {
    if (!activeBeat || activeBeat.kind !== 'dialog') {
      setTypedLen(999);
      return;
    }
    if (!isPlaying) {
      setTypedLen(activeBeat.text.length);
      return;
    }
    setTypedLen(0);
    const speed = Math.max(10, activeBeat.typewriterSpeed ?? 38);
    const stepMs = Math.max(14, Math.round(1000 / speed));
    const timer = window.setInterval(() => {
      setTypedLen((prev) => {
        if (prev >= activeBeat.text.length) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [activeBeat?.id, isPlaying]);

  useEffect(() => {
    if (!isPlaying || !scene || !activeBeat) return;
    if (activeBeat.kind === 'wait' || activeBeat.kind === 'camera' || activeBeat.kind === 'motion') {
      const dur = activeBeat.durationMs ?? 500;
      const t = window.setTimeout(() => {
        const next = scene.beats[beatIndex + 1];
        if (next) onSelectBeat(next.id);
        else setIsPlaying(false);
      }, Math.min(2000, Math.max(300, dur)));
      return () => window.clearTimeout(t);
    }
    if (activeBeat.kind === 'trigger') {
      if (activeBeat.action === 'set_flag' || activeBeat.action === 'add_flag') {
        setPreviewFlags((prev) =>
          applyFlagMutation(
            prev,
            activeBeat.flagId,
            activeBeat.value,
            activeBeat.action === 'add_flag' ? 'add' : 'set'
          )
        );
      }
      setLastLog(`Trigger: ${activeBeat.action}${activeBeat.flagId ? ` (${activeBeat.flagId})` : ''}`);
      const t = window.setTimeout(() => {
        const next = scene.beats[beatIndex + 1];
        if (next) onSelectBeat(next.id);
        else setIsPlaying(false);
      }, 450);
      return () => window.clearTimeout(t);
    }
  }, [isPlaying, activeBeat?.id, scene, beatIndex, onSelectBeat]);

  const speaker = useMemo(() => {
    if (!activeBeat || !('speakerId' in activeBeat) || !activeBeat.speakerId) return undefined;
    return library.speakers.find((s) => s.id === activeBeat.speakerId);
  }, [activeBeat, library.speakers]);

  const portraitUrl = useMemo(() => {
    if (!speaker) return '';
    if (speaker.rigId && characterConfig) {
      const appearance = createDefaultAppearance(
        characterConfig,
        speaker.rigId === '$player' ? characterConfig.defaultRigId : speaker.rigId
      );
      const expr =
        activeBeat && 'expression' in activeBeat && activeBeat.expression
          ? activeBeat.expression
          : speaker.defaultExpression ?? 'neutral';
      return getCompositedCharacterDataUrl(
        characterConfig,
        appearance,
        (key) => getSpriteCanvas(key),
        { expression: expr, spriteRevision }
      );
    }
    return speaker.portraitSpriteKey ? getSpriteDataUrl(speaker.portraitSpriteKey) : '';
  }, [speaker, characterConfig, activeBeat, spriteRevision]);

  const handleAddBeat = (kind: StoryBeat['kind'], insertAfterSelected = false) => {
    if (!scene) return;
    const b = makeBeat(kind);
    onUpdateScene(scene.id, (s) => {
      if (!insertAfterSelected || beatIndex < 0) return { ...s, beats: [...s.beats, b] };
      const next = [...s.beats];
      next.splice(beatIndex + 1, 0, b);
      return { ...s, beats: next };
    });
    onSelectBeat(b.id);
  };

  const handleDuplicateBeat = (idx: number) => {
    if (!scene || !scene.beats[idx]) return;
    const copy = cloneBeatWithNewId(scene.beats[idx]);
    onUpdateScene(scene.id, (s) => {
      const next = [...s.beats];
      next.splice(idx + 1, 0, copy);
      return { ...s, beats: next };
    });
    onSelectBeat(copy.id);
  };

  const handleMoveBeat = (idx: number, dir: -1 | 1) => {
    if (!scene) return;
    const target = idx + dir;
    if (target < 0 || target >= scene.beats.length) return;
    onUpdateScene(scene.id, (s) => {
      const next = [...s.beats];
      const [m] = next.splice(idx, 1);
      next.splice(target, 0, m);
      return { ...s, beats: next };
    });
  };

  if (!scene) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-[#b9a282] text-[12px]">
        <p className="m-0">Open the Scenes tab on the left to create your first cutscene scene.</p>
      </div>
    );
  }

  const showLetterbox =
    activeBeat?.kind === 'camera' && activeBeat.letterbox !== undefined
      ? activeBeat.letterbox
      : scene.letterbox;

  // Live zoom scaling for stage and timeline cards
  const stageScale = Math.max(0.6, Math.min(2, zoom));
  const cardWidth = Math.max(112, Math.min(260, Math.round(144 * zoom)));

  // Live camera preview simulation
  const camZoom =
    activeBeat?.kind === 'camera' && typeof activeBeat.zoom === 'number'
      ? Math.max(0.65, Math.min(1.8, activeBeat.zoom))
      : 1;
  const camFadeOpacity =
    activeBeat?.kind === 'camera' && activeBeat.fade === 'out'
      ? 0.72
      : activeBeat?.kind === 'camera' && activeBeat.fade === 'in'
        ? 0.14
        : 0;
  const stageBgStyle: React.CSSProperties =
    scene.backgroundMode === 'color' && scene.backgroundValue
      ? { backgroundColor: scene.backgroundValue }
      : {};

  return (
    <div className="flex flex-col h-full w-full p-3 gap-2.5 text-[#efe2c6] min-h-0">
      {/* Playback & Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#4d3c2b]/60 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            title="Play / Pause (Space)"
            className="rpg-btn rpg-btn-active px-2.5 py-1 text-[10px] inline-flex items-center gap-1"
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            title="Previous beat (←)"
            disabled={beatIndex <= 0}
            onClick={() => {
              setIsPlaying(false);
              if (scene.beats[beatIndex - 1]) onSelectBeat(scene.beats[beatIndex - 1].id);
            }}
            className="rpg-btn px-2 py-1 text-[10px] disabled:opacity-40"
          >
            <ArrowLeft size={12} />
          </button>
          <button
            type="button"
            title="Next beat (→)"
            disabled={beatIndex >= scene.beats.length - 1}
            onClick={() => {
              setIsPlaying(false);
              if (scene.beats[beatIndex + 1]) onSelectBeat(scene.beats[beatIndex + 1].id);
            }}
            className="rpg-btn px-2 py-1 text-[10px] disabled:opacity-40"
          >
            <ArrowRight size={12} />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPreviewFlags(buildInitialStoryFlags(library));
              setLastLog('');
              if (scene.beats[0]) onSelectBeat(scene.beats[0].id);
            }}
            className="rpg-btn px-2 py-1 text-[10px] inline-flex items-center gap-1"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
          <div className="w-px h-5 bg-[#4d3c2b]/70 mx-0.5" />
          <button
            type="button"
            title="Toggle stage safe-area guides"
            aria-pressed={showGuides}
            onClick={() => setShowGuides((g) => !g)}
            className={`rpg-btn px-1.5 py-1 ${showGuides ? 'rpg-btn-active' : ''}`}
          >
            <Grid3X3 size={12} />
          </button>
          <button
            type="button"
            title="Toggle preview flags bar"
            aria-pressed={showFlagsBar}
            onClick={() => setShowFlagsBar((f) => !f)}
            className={`rpg-btn px-1.5 py-1 ${showFlagsBar ? 'rpg-btn-active' : ''}`}
          >
            <Flag size={12} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#b9a282] tabular-nums">
          {(onZoomOut || onZoomIn) && (
            <div className="inline-flex items-center gap-0.5">
              <button type="button" title="Zoom out" onClick={onZoomOut} className="rpg-btn px-1.5 py-1">
                <ZoomOut size={12} />
              </button>
              <button
                type="button"
                title="Reset zoom"
                onClick={onZoomReset}
                className="rpg-btn px-1.5 py-0.5 min-w-[44px]"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button type="button" title="Zoom in" onClick={onZoomIn} className="rpg-btn px-1.5 py-1">
                <ZoomIn size={12} />
              </button>
            </div>
          )}
          <span>
            {scene.name} · Beat {beatIndex + 1}/{scene.beats.length}
          </span>
          {lastLog && <span className="text-[#8be9c6]">· {lastLog}</span>}
        </div>
      </div>

      {/* Optional Interactive Preview Flags Bar */}
      {showFlagsBar && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 rpg-well text-[10px] shrink-0">
          <span className="text-[#b9a282] mr-1">Preview Flags:</span>
          {library.flags.length === 0 ? (
            <span className="opacity-65">No story flags defined yet.</span>
          ) : (
            library.flags.map((f) => {
              const val = previewFlags[f.id] ?? f.defaultValue;
              const isBool = typeof val === 'boolean';
              return (
                <button
                  key={f.id}
                  type="button"
                  title={isBool ? 'Click to toggle flag for preview' : `${f.id} = ${String(val)}`}
                  onClick={() => {
                    if (isBool) {
                      setPreviewFlags((prev) => ({ ...prev, [f.id]: !val }));
                    }
                  }}
                  className={`rpg-btn px-2 py-0.5 text-[9px] tabular-nums ${
                    val ? 'rpg-btn-active' : 'opacity-75'
                  }`}
                >
                  {f.id}: {String(val)}
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Zoomable Cutscene Stage Preview */}
      <div className="flex-1 min-h-[220px] overflow-auto rpg-well p-3 flex items-center justify-center">
        <div
          style={{
            width: Math.round(760 * stageScale),
            height: Math.round(360 * stageScale),
            ...stageBgStyle,
          }}
          className="relative flex-none overflow-hidden border border-[#4d3c2b] bg-gradient-to-b from-[#2b3446] via-[#212030] to-[#17121c] flex flex-col justify-between shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
        >
          {/* Camera Fade Layer */}
          {camFadeOpacity > 0 && (
            <div
              className="absolute inset-0 bg-black pointer-events-none transition-opacity duration-300 z-20"
              style={{ opacity: camFadeOpacity }}
            />
          )}

          {/* Safe-Area Guides */}
          {showGuides && (
            <div className="absolute inset-0 pointer-events-none z-10">
              <div className="absolute inset-[10%] border border-dashed border-[#ffd859]/45" />
              <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-[#7db8f5]/35" />
              <div className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-[#7db8f5]/35" />
            </div>
          )}

          {showLetterbox && <div className="h-7 bg-black/90 shrink-0 z-10" />}

          <div
            className="relative flex-1 flex flex-col justify-end p-4 gap-2 transition-transform duration-300"
            style={{
              transform: `scale(${camZoom})${
                activeBeat?.kind === 'camera' && (activeBeat.shake ?? 0) > 0 && shakeTick > 0
                  ? ' translateX(2px)'
                  : ''
              }`,
              transformOrigin: 'center center',
            }}
          >
            {/* Camera Cue Badge */}
            {activeBeat?.kind === 'camera' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="px-3 py-1.5 bg-black/65 border border-[#7db8f5]/70 text-[11px] text-[#d6ebff] tabular-nums">
                  Camera · {activeBeat.target} · zoom {(activeBeat.zoom ?? 1).toFixed(2)}×
                  {activeBeat.fade && activeBeat.fade !== 'none' ? ` · fade ${activeBeat.fade}` : ''}
                  {(activeBeat.shake ?? 0) > 0 ? ` · shake ${activeBeat.shake}` : ''}
                </div>
              </div>
            )}

            {/* Trigger Cue Badge */}
            {activeBeat?.kind === 'trigger' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="px-3 py-1.5 bg-black/65 border border-[#6ed4c2]/70 text-[11px] text-[#d1fff7]">
                  Trigger · {activeBeat.action}
                  {activeBeat.flagId ? ` (${activeBeat.flagId} = ${String(activeBeat.value ?? true)})` : ''}
                  {activeBeat.amount !== undefined ? ` · ${activeBeat.amount}` : ''}
                  {activeBeat.target ? ` · ${activeBeat.target}` : ''}
                </div>
              </div>
            )}

            {/* Motion Preview */}
            {activeBeat?.kind === 'motion' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="flex flex-col items-center gap-2">
                  {portraitUrl && (
                    <img
                      key={`${activeBeat.id}-${shakeTick}`}
                      src={portraitUrl}
                      alt={speaker?.name ?? 'Actor'}
                      className={`pixel-img w-20 h-28 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] ${
                        activeBeat.motion === 'hop' ? 'animate-bounce' : ''
                      }`}
                    />
                  )}
                  <div className="px-3 py-1 bg-black/65 border border-[#e39df2]/70 text-[11px] text-[#f8dfff]">
                    Motion · {activeBeat.motion}
                    {activeBeat.emote ? ` (${activeBeat.emote})` : ''}
                    {` · ${activeBeat.durationMs ?? 450}ms`}
                  </div>
                </div>
              </div>
            )}

            {/* Wait Cue Badge */}
            {activeBeat?.kind === 'wait' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="px-3 py-1.5 bg-black/65 border border-[#b9a282]/70 text-[11px] text-[#efe2c6] tabular-nums">
                  Wait · {activeBeat.durationMs}ms
                </div>
              </div>
            )}

            {/* Dialog or Choice Preview */}
            {(activeBeat?.kind === 'dialog' || activeBeat?.kind === 'choice') && (
              <div
                className={`relative flex items-end gap-3 w-full max-w-[700px] mx-auto ${
                  activeBeat.portraitSide === 'center' ? 'flex-col items-center' : ''
                }`}
              >
                {portraitUrl &&
                  activeBeat.portraitSide !== 'right' &&
                  activeBeat.portraitSide !== 'none' && (
                    <img
                      src={portraitUrl}
                      alt={speaker?.name ?? 'Speaker'}
                      className="pixel-img w-20 h-28 object-contain shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
                    />
                  )}

                <div className="w-full flex-1 min-w-0 bg-[#1c1421]/92 border-2 border-[#d29d3f] p-3 shadow-[0_4px_0_rgba(12,9,16,0.85)]">
                  {speaker && (
                    <div
                      className="text-[11px] font-semibold mb-1"
                      style={{ color: speaker.accentColor ?? '#ffd859' }}
                    >
                      {speaker.name}
                    </div>
                  )}
                  {activeBeat.kind === 'dialog' ? (
                    <p className="m-0 text-[12px] leading-relaxed text-[#f5ebd1] min-h-[36px]">
                      {activeBeat.text.slice(0, typedLen)}
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {activeBeat.prompt && (
                        <p className="m-0 text-[12px] text-[#f5ebd1]">{activeBeat.prompt}</p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {activeBeat.options
                          .filter((opt) =>
                            evaluateFlagCondition(previewFlags, opt.conditionFlag, opt.conditionValue)
                          )
                          .map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                if (opt.setFlag) {
                                  setPreviewFlags((prev) =>
                                    applyFlagMutation(prev, opt.setFlag, opt.setValue, 'set')
                                  );
                                }
                                if (opt.targetSceneId && opt.targetSceneId !== scene.id) {
                                  const targetScene = library.scenes.find(
                                    (s) => s.id === opt.targetSceneId
                                  );
                                  if (targetScene && onSelectScene) {
                                    onSelectScene(targetScene.id);
                                    const targetBeatId =
                                      opt.targetBeatId ?? targetScene.beats[0]?.id;
                                    if (targetBeatId) onSelectBeat(targetBeatId);
                                    setLastLog(`Jumped → ${targetScene.name}`);
                                    return;
                                  }
                                }
                                const jumpId = opt.targetBeatId ?? scene.beats[beatIndex + 1]?.id;
                                if (jumpId) onSelectBeat(jumpId);
                              }}
                              className="rpg-btn px-3 py-1.5 text-[11px]"
                            >
                              {opt.label}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

                {portraitUrl && activeBeat.portraitSide === 'right' && (
                  <img
                    src={portraitUrl}
                    alt={speaker?.name ?? 'Speaker'}
                    className="pixel-img w-20 h-28 object-contain shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
                  />
                )}
              </div>
            )}
          </div>

          {showLetterbox && <div className="h-7 bg-black/90 shrink-0 z-10" />}
        </div>
      </div>

      {/* Add / Duplicate Beat Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-[#b9a282] mr-0.5">Add:</span>
          {(['dialog', 'camera', 'choice', 'trigger', 'motion', 'wait'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              title={`Insert ${STORY_BEAT_META[kind].label} beat after selected`}
              onClick={() => handleAddBeat(kind, true)}
              className="rpg-btn px-2 py-1 text-[10px] inline-flex items-center gap-1"
            >
              <Plus size={11} />
              <span>{STORY_BEAT_META[kind].label}</span>
            </button>
          ))}
        </div>
        {activeBeat && (
          <button
            type="button"
            title="Duplicate selected beat"
            onClick={() => handleDuplicateBeat(beatIndex)}
            className="rpg-btn px-2 py-1 text-[10px] inline-flex items-center gap-1"
          >
            <Copy size={11} />
            <span>Duplicate</span>
          </button>
        )}
      </div>

      {/* Ordered Beat Timeline (Zoom-scaled cards) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 shrink-0">
        {scene.beats.map((b, idx) => {
          const meta = STORY_BEAT_META[b.kind];
          const selected = b.id === activeBeat?.id;
          const summary =
            b.kind === 'dialog'
              ? b.text.slice(0, 32)
              : b.kind === 'choice'
                ? `${b.options.length} choices`
                : b.kind === 'camera'
                  ? `${b.target} ${(b.zoom ?? 1).toFixed(1)}×`
                  : b.kind === 'trigger'
                    ? b.action
                    : b.kind === 'motion'
                      ? b.motion
                      : `${b.durationMs}ms`;
          return (
            <div
              key={b.id}
              onClick={() => {
                setIsPlaying(false);
                onSelectBeat(b.id);
              }}
              style={{ width: cardWidth }}
              className={`shrink-0 p-2 border cursor-pointer flex flex-col gap-1 ${
                selected
                  ? 'border-[#ffd859] bg-[#d29d3f]/18'
                  : 'border-[#4d3c2b]/70 bg-[#1a131f]/75 hover:border-[#8f7252]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold tabular-nums truncate" style={{ color: meta.color }}>
                  {idx + 1}. {meta.label}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    title="Move left"
                    disabled={idx === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveBeat(idx, -1);
                    }}
                    className="p-0.5 opacity-70 hover:opacity-100 disabled:opacity-25"
                  >
                    <ArrowLeft size={10} />
                  </button>
                  <button
                    type="button"
                    title="Move right"
                    disabled={idx === scene.beats.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveBeat(idx, 1);
                    }}
                    className="p-0.5 opacity-70 hover:opacity-100 disabled:opacity-25"
                  >
                    <ArrowRight size={10} />
                  </button>
                  <button
                    type="button"
                    title="Duplicate beat"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDuplicateBeat(idx);
                    }}
                    className="p-0.5 opacity-70 hover:opacity-100"
                  >
                    <Copy size={10} />
                  </button>
                  <button
                    type="button"
                    title="Delete beat"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateScene(scene.id, (s) => ({
                        ...s,
                        beats: s.beats.filter((item) => item.id !== b.id),
                      }));
                    }}
                    className="p-0.5 opacity-70 hover:opacity-100"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              </div>
              <div className="text-[10px] text-[#d5c3a6] truncate">{summary}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
