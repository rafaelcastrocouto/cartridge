import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, SkipForward } from 'lucide-react';
import {
  createDefaultAppearance,
  getCompositedCharacterDataUrl,
  type CharacterCreatorConfig,
  type SavedCharacterAppearance,
} from '../app/characterCreator';
import { getSpriteCanvas, getSpriteDataUrl } from '../app/sprites';
import type { StoryTriggerPayload } from '../app/runtimeOverlays';
import {
  applyFlagMutation,
  buildInitialStoryFlags,
  evaluateFlagCondition,
  type StoryFlagValue,
  type StoryLibrary,
  type StorySceneDef,
} from '../app/storyScenes';

interface StoryCutsceneOverlayProps {
  library: StoryLibrary;
  sceneId: string;
  initialFlags?: Record<string, StoryFlagValue>;
  characterConfig?: CharacterCreatorConfig;
  playerAppearance?: SavedCharacterAppearance | null;
  spriteRevision?: number;
  onTrigger?: (trigger: StoryTriggerPayload) => void;
  onComplete: (finalFlags: Record<string, StoryFlagValue>, skipped: boolean) => void;
}

export const StoryCutsceneOverlay: React.FC<StoryCutsceneOverlayProps> = ({
  library,
  sceneId,
  initialFlags,
  characterConfig,
  playerAppearance,
  spriteRevision = 0,
  onTrigger,
  onComplete,
}) => {
  const [currentSceneId, setCurrentSceneId] = useState(sceneId);
  const [beatIndex, setBeatIndex] = useState(0);
  const [flags, setFlags] = useState<Record<string, StoryFlagValue>>(() => ({
    ...buildInitialStoryFlags(library),
    ...(initialFlags ?? {}),
  }));
  const [revealedChars, setRevealedChars] = useState(0);
  const [fadeOpacity, setFadeOpacity] = useState(0);
  const [dialogEntered, setDialogEntered] = useState(false);
  const [activeMotion, setActiveMotion] = useState<'none' | 'hop' | 'shake'>('none');
  const [letterbox, setLetterbox] = useState(() => {
    const sc = library.scenes.find((s) => s.id === sceneId);
    return sc ? sc.letterbox : true;
  });
  const finishedRef = useRef(false);
  const flagsRef = useRef(flags);
  flagsRef.current = flags;
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const lastTriggerBeatKeyRef = useRef<string | null>(null);

  const scene: StorySceneDef | undefined = useMemo(
    () => library.scenes.find((s) => s.id === currentSceneId),
    [library.scenes, currentSceneId]
  );

  const beat = scene?.beats[beatIndex];

  const finishScene = useCallback((skipped: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCompleteRef.current(flagsRef.current, skipped);
  }, []);

  const jumpTo = useCallback(
    (nextSceneId?: string, nextBeatId?: string) => {
      const targetSceneId = nextSceneId || currentSceneId;
      const targetScene = library.scenes.find((s) => s.id === targetSceneId);
      if (!targetScene) {
        finishScene(false);
        return;
      }
      if (nextBeatId) {
        const idx = targetScene.beats.findIndex((b) => b.id === nextBeatId);
        if (idx >= 0) {
          setCurrentSceneId(targetSceneId);
          setBeatIndex(idx);
          return;
        }
      }
      if (targetSceneId !== currentSceneId) {
        setCurrentSceneId(targetSceneId);
        setBeatIndex(0);
      } else {
        setBeatIndex((i) => i + 1);
      }
    },
    [currentSceneId, library.scenes, finishScene]
  );

  const advance = useCallback(() => {
    if (!scene) {
      finishScene(false);
      return;
    }
    if (beatIndex + 1 >= scene.beats.length) {
      finishScene(false);
    } else {
      setBeatIndex((i) => i + 1);
    }
  }, [scene, beatIndex, finishScene]);

  // Execute non-interactive beats automatically (camera / trigger / motion / wait)
  useEffect(() => {
    if (!scene || !beat) {
      if (!scene || (scene && beatIndex >= scene.beats.length)) {
        finishScene(false);
      }
      return;
    }
    setRevealedChars(0);

    if (beat.kind === 'camera') {
      if (typeof beat.letterbox === 'boolean') setLetterbox(beat.letterbox);
      if (beat.fade === 'out') setFadeOpacity(0.95);
      else if (beat.fade === 'in') setFadeOpacity(0);
      const t = window.setTimeout(advance, Math.max(80, Math.min(2500, beat.durationMs || 400)));
      return () => window.clearTimeout(t);
    }
    if (beat.kind === 'motion') {
      const m = beat.motion === 'hop' || beat.motion === 'shake' ? beat.motion : 'none';
      setActiveMotion(m);
      const t = window.setTimeout(() => {
        setActiveMotion('none');
        advance();
      }, Math.max(80, Math.min(2500, beat.durationMs || 350)));
      return () => {
        window.clearTimeout(t);
        setActiveMotion('none');
      };
    }
    if (beat.kind === 'wait') {
      const t = window.setTimeout(advance, Math.max(50, Math.min(5000, beat.durationMs || 400)));
      return () => window.clearTimeout(t);
    }
    if (beat.kind === 'trigger') {
      const visitKey = `${currentSceneId}:${beatIndex}:${beat.id}`;
      if (lastTriggerBeatKeyRef.current !== visitKey) {
        lastTriggerBeatKeyRef.current = visitKey;
        const flagKey = beat.flagId || beat.target;
        if (beat.action === 'set_flag' && flagKey && beat.value !== undefined) {
          setFlags((prev) => applyFlagMutation(prev, flagKey, beat.value, 'set'));
        } else if (beat.action === 'add_flag' && flagKey && beat.value !== undefined) {
          setFlags((prev) => applyFlagMutation(prev, flagKey, beat.value, 'add'));
        }
        onTriggerRef.current?.({
          kind: beat.action,
          target: beat.target ?? beat.flagId,
          value: beat.amount ?? beat.value,
          message: beat.label,
        });
      }
      const t = window.setTimeout(advance, 60);
      return () => window.clearTimeout(t);
    }
    lastTriggerBeatKeyRef.current = null;
  }, [currentSceneId, scene, beat, beatIndex, advance, finishScene]);

  // Smooth slide/fade entrance for dialog & choice cards
  useEffect(() => {
    if (!beat || (beat.kind !== 'dialog' && beat.kind !== 'choice')) {
      setDialogEntered(false);
      return;
    }
    setDialogEntered(false);
    const raf = window.requestAnimationFrame(() => setDialogEntered(true));
    return () => window.cancelAnimationFrame(raf);
  }, [beat?.id, beat?.kind]);

  // Typewriter reveal for dialog / choice prompt
  const activeText = useMemo(() => {
    if (!beat) return '';
    const raw =
      beat.kind === 'dialog'
        ? beat.text ?? ''
        : beat.kind === 'choice'
          ? beat.prompt ?? ''
          : '';
    const playerName = playerAppearance?.name?.trim() || 'Sunny';
    return raw.replace(/\{player\}/g, playerName);
  }, [beat, playerAppearance?.name]);

  const typewriterSpeed =
    beat?.kind === 'dialog' ? Math.max(12, beat.typewriterSpeed || 42) : 55;

  useEffect(() => {
    if (!activeText) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setRevealedChars(activeText.length);
      return;
    }
    if (revealedChars >= activeText.length) return;
    const stepMs = Math.max(14, Math.round(1000 / typewriterSpeed));
    const t = window.setTimeout(() => {
      setRevealedChars((n) => Math.min(activeText.length, n + 1));
    }, stepMs);
    return () => window.clearTimeout(t);
  }, [activeText, revealedChars, typewriterSpeed]);

  const handleDialogAdvance = useCallback(() => {
    if (!beat || beat.kind !== 'dialog') return;
    if (revealedChars < activeText.length) {
      setRevealedChars(activeText.length);
      return;
    }
    advance();
  }, [beat, revealedChars, activeText.length, advance]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && scene?.skippable !== false) {
        e.preventDefault();
        finishScene(true);
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && beat?.kind === 'dialog') {
        e.preventDefault();
        handleDialogAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scene?.skippable, beat?.kind, finishScene, handleDialogAdvance]);

  // Speaker & portrait resolution
  const speaker = useMemo(() => {
    if (!beat || (beat.kind !== 'dialog' && beat.kind !== 'choice')) return undefined;
    return library.speakers.find((sp) => sp.id === beat.speakerId);
  }, [beat, library.speakers]);

  const portraitUrl = useMemo(() => {
    if (!speaker) return '';
    if (speaker.rigId === '$player' && characterConfig) {
      const app =
        playerAppearance ?? createDefaultAppearance(characterConfig, characterConfig.defaultRigId);
      const expr =
        beat && (beat.kind === 'dialog' || beat.kind === 'choice')
          ? beat.expression || speaker.defaultExpression || 'neutral'
          : 'neutral';
      return getCompositedCharacterDataUrl(characterConfig, app, getSpriteCanvas, {
        expression: expr,
        spriteRevision,
      });
    }
    if (speaker.rigId && characterConfig) {
      const app = createDefaultAppearance(characterConfig, speaker.rigId);
      const expr =
        beat && (beat.kind === 'dialog' || beat.kind === 'choice')
          ? beat.expression || speaker.defaultExpression || 'neutral'
          : 'neutral';
      return getCompositedCharacterDataUrl(characterConfig, app, getSpriteCanvas, {
        expression: expr,
        spriteRevision,
      });
    }
    if (speaker.portraitSpriteKey) {
      return getSpriteDataUrl(speaker.portraitSpriteKey);
    }
    return '';
  }, [speaker, characterConfig, playerAppearance, beat, spriteRevision]);

  const speakerDisplayName = useMemo(() => {
    if (!speaker) return '';
    if (speaker.rigId === '$player') {
      return playerAppearance?.name?.trim() || speaker.name || 'You';
    }
    return speaker.name;
  }, [speaker, playerAppearance?.name]);

  const visibleChoices = useMemo(() => {
    if (beat?.kind !== 'choice') return [];
    return beat.options.filter((opt) =>
      evaluateFlagCondition(flags, opt.conditionFlag, opt.conditionValue)
    );
  }, [beat, flags]);

  if (!scene) return null;

  const isRight =
    beat && (beat.kind === 'dialog' || beat.kind === 'choice')
      ? beat.portraitSide === 'right'
      : false;

  return (
    <div
      data-gamepad-scope="modal"
      className="fixed inset-0 z-[115] flex flex-col justify-between pointer-events-none select-none"
      role="dialog"
      aria-modal="true"
      aria-label={scene.name}
    >
      {/* Fade layer */}
      <div
        className="absolute inset-0 bg-[#120d0a] transition-opacity duration-300 pointer-events-none"
        style={{ opacity: fadeOpacity }}
      />

      {/* Top letterbox & Skip */}
      <div
        className={`relative z-10 w-full flex items-center justify-end px-4 transition-all duration-300 pointer-events-auto ${
          letterbox ? 'h-12 sm:h-14 bg-[#120d0a]/90' : 'h-12 bg-transparent'
        }`}
      >
        {scene.skippable !== false && (
          <button
            type="button"
            onClick={() => finishScene(true)}
            data-gamepad-back="true"
            className="min-h-[38px] px-3 rounded border-2 border-[#c8a574] bg-[#2a1d15]/90 hover:bg-[#3f2c20] text-[#fff2d6] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SkipForward size={14} />
            <span>Skip</span>
          </button>
        )}
      </div>

      {/* Bottom Dialog / Choice Box */}
      <div
        className={`relative z-10 w-full flex flex-col items-center px-3 sm:px-6 pb-4 sm:pb-6 pt-2 transition-all duration-300 ${
          letterbox ? 'bg-gradient-to-t from-[#120d0a]/95 via-[#120d0a]/60 to-transparent' : ''
        }`}
      >
        {beat && (beat.kind === 'dialog' || beat.kind === 'choice') && (
          <div
            className={`w-full max-w-3xl pointer-events-auto transition-all duration-300 ease-out motion-reduce:transition-none ${
              dialogEntered ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-[0.98]'
            }`}
          >
            <div
              onClick={beat.kind === 'dialog' ? handleDialogAdvance : undefined}
              className={`story-dialog-card relative flex items-end gap-3 sm:gap-4 rounded-md border-[3px] border-[#6b4423] bg-[#fff5e1]/97 text-[#3a2618] p-3 sm:p-4 shadow-[0_10px_28px_rgba(0,0,0,0.45)] ${
                isRight ? 'flex-row-reverse' : 'flex-row'
              } ${beat.kind === 'dialog' ? 'cursor-pointer' : ''}`}
            >
              {/* Portrait */}
              {portraitUrl && (
                <div
                  className={`story-dialog-portrait w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-md border-2 border-[#a87c4f] bg-[#e9f5fc] flex items-center justify-center overflow-hidden shadow-inner transition-transform duration-200 ease-out motion-reduce:transition-none ${
                    activeMotion === 'hop'
                      ? '-translate-y-2'
                      : activeMotion === 'shake'
                        ? 'translate-x-1'
                        : dialogEntered
                          ? 'translate-y-0'
                          : 'translate-y-2'
                  }`}
                >
                  <img
                    src={portraitUrl}
                    alt={speakerDisplayName}
                    className="pixel-img w-16 h-20 sm:w-20 sm:h-24 object-contain"
                    draggable={false}
                  />
                </div>
              )}

              {/* Text & choices */}
              <div className="flex-1 min-w-0 flex flex-col gap-2">
                {speakerDisplayName && (
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block px-2.5 py-0.5 rounded-sm border-2 border-[#4d2f0e] text-white text-[11px] font-bold tracking-wide"
                      style={{ backgroundColor: speaker?.accentColor || '#d97706' }}
                    >
                      {speakerDisplayName}
                    </span>
                  </div>
                )}

                <p className="story-dialog-text text-[14px] sm:text-[15px] leading-snug font-medium text-[#3a2618] min-h-[44px] m-0">
                  {activeText.slice(0, revealedChars)}
                </p>

                {beat.kind === 'dialog' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      data-gamepad-default="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDialogAdvance();
                      }}
                      className="story-dialog-next min-h-[38px] px-3 rounded border-2 border-[#6b4423] bg-[#ffe19c] hover:bg-[#ffd270] text-[#4a2b13] text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{revealedChars < activeText.length ? 'More' : 'Next'}</span>
                      <ChevronRight size={15} />
                    </button>
                  </div>
                )}

                {beat.kind === 'choice' && revealedChars >= activeText.length && (
                  <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
                    {visibleChoices.map((opt, idx) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-gamepad-default={idx === 0 ? 'true' : undefined}
                        onClick={() => {
                          if (opt.setFlag && opt.setValue !== undefined) {
                            setFlags((prev) =>
                              applyFlagMutation(prev, opt.setFlag, opt.setValue, 'set')
                            );
                          }
                          if (opt.triggerEvent) {
                            onTrigger?.({ kind: 'custom_event', target: opt.triggerEvent });
                          }
                          if (opt.targetSceneId || opt.targetBeatId) {
                            jumpTo(opt.targetSceneId, opt.targetBeatId);
                          } else {
                            advance();
                          }
                        }}
                        className="flex-1 min-w-[140px] min-h-[44px] px-3 rounded border-2 border-[#4d2f0e] bg-[#4caf50] hover:bg-[#43a047] text-white text-[12px] font-bold shadow-[0_2px_0_#2e6d31] cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
