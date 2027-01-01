/**
 * Branching cinematic story & dialog cutscene schema, helpers, validation,
 * and flag evaluation shared between Story Mode (editor) and runtime playback.
 *
 * Strictly JSON-serializable so scenes, speakers, and player flags round-trip
 * cleanly across saves, exports, and match snapshots.
 */

export type StoryFlagValue = boolean | number | string;

export interface StoryFlagDef {
  id: string;
  label: string;
  defaultValue: StoryFlagValue;
}

export interface StorySpeakerDef {
  id: string;
  name: string;
  portraitSpriteKey?: string;
  /** Optional Char Mode rig ID or special token '$player' to render live customized avatar. */
  rigId?: string;
  defaultExpression?: string;
  voiceSampleId?: string;
  accentColor?: string;
}

export type StoryPortraitSide = 'left' | 'right' | 'center' | 'none';
export type StoryCameraTarget = 'reset' | 'player' | 'speaker' | 'coords';
export type StoryFadeMode = 'none' | 'in' | 'out';

export interface StoryDialogBeat {
  id: string;
  kind: 'dialog';
  speakerId?: string;
  expression?: string;
  text: string;
  portraitSide?: StoryPortraitSide;
  typewriterSpeed?: number; // chars per second
  voiceSampleId?: string;
}

export interface StoryCameraBeat {
  id: string;
  kind: 'camera';
  target: StoryCameraTarget;
  x?: number;
  y?: number;
  zoom?: number;
  durationMs?: number;
  fade?: StoryFadeMode;
  shake?: number;
  letterbox?: boolean;
}

export interface StoryChoiceOption {
  id: string;
  label: string;
  conditionFlag?: string;
  conditionValue?: StoryFlagValue;
  setFlag?: string;
  setValue?: StoryFlagValue;
  targetSceneId?: string;
  targetBeatId?: string;
  triggerEvent?: string;
}

export interface StoryChoiceBeat {
  id: string;
  kind: 'choice';
  speakerId?: string;
  expression?: string;
  prompt?: string;
  portraitSide?: StoryPortraitSide;
  options: StoryChoiceOption[];
}

export type StoryTriggerKind =
  | 'set_flag'
  | 'add_flag'
  | 'play_sfx'
  | 'play_bgm'
  | 'award_coins'
  | 'award_stars'
  | 'change_view'
  | 'open_creator'
  | 'emit_signal'
  | 'custom_event';

export interface StoryTriggerBeat {
  id: string;
  kind: 'trigger';
  action: StoryTriggerKind;
  flagId?: string;
  value?: StoryFlagValue;
  target?: string;
  amount?: number;
  label?: string;
}

export type StoryMotionKind = 'hop' | 'shake' | 'move' | 'emote' | 'expression';

export interface StoryMotionBeat {
  id: string;
  kind: 'motion';
  speakerId?: string;
  motion: StoryMotionKind;
  durationMs?: number;
  x?: number;
  y?: number;
  emote?: string;
  expression?: string;
}

export interface StoryWaitBeat {
  id: string;
  kind: 'wait';
  durationMs: number;
}

export type StoryBeat =
  | StoryDialogBeat
  | StoryCameraBeat
  | StoryChoiceBeat
  | StoryTriggerBeat
  | StoryMotionBeat
  | StoryWaitBeat;

export type StoryBackgroundMode = 'live_map' | 'sprite' | 'color';

export interface StorySceneDef {
  id: string;
  name: string;
  backgroundMode: StoryBackgroundMode;
  backgroundValue?: string;
  autoStartOnNewGame?: boolean;
  skippable: boolean;
  letterbox: boolean;
  beats: StoryBeat[];
}

export interface StoryLibrary {
  version: 1;
  flags: StoryFlagDef[];
  speakers: StorySpeakerDef[];
  scenes: StorySceneDef[];
}

export interface StoryValidationIssue {
  sceneId: string;
  beatId: string;
  message: string;
}

export function cloneStoryLibrary(lib: StoryLibrary): StoryLibrary {
  return JSON.parse(JSON.stringify(lib)) as StoryLibrary;
}

export function createDefaultStoryLibrary(): StoryLibrary {
  return {
    version: 1,
    flags: [
      { id: 'intro_seen', label: 'Intro Seen', defaultValue: false },
    ],
    speakers: [
      {
        id: 'spk_narrator',
        name: 'Narrator',
        portraitSpriteKey: '',
        accentColor: '#ffd859',
      },
      {
        id: 'spk_player',
        name: 'You',
        rigId: '$player',
        defaultExpression: 'happy',
        accentColor: '#ff8da1',
      },
    ],
    scenes: [],
  };
}

export function createStarterStoryScene(): StorySceneDef {
  return {
    id: `scene_${Date.now().toString(36)}`,
    name: 'Opening Scene',
    backgroundMode: 'live_map',
    skippable: true,
    letterbox: true,
    beats: [
      {
        id: `beat_${Date.now().toString(36)}_1`,
        kind: 'camera',
        target: 'reset',
        zoom: 1.08,
        durationMs: 600,
        fade: 'in',
        letterbox: true,
      },
      {
        id: `beat_${Date.now().toString(36)}_2`,
        kind: 'dialog',
        speakerId: 'spk_narrator',
        text: 'A bright morning arrives in town. Adventure is waiting just outside!',
        portraitSide: 'none',
        typewriterSpeed: 38,
      },
      {
        id: `beat_${Date.now().toString(36)}_3`,
        kind: 'choice',
        speakerId: 'spk_player',
        expression: 'happy',
        prompt: 'Where should we begin?',
        portraitSide: 'left',
        options: [
          { id: 'opt_explore', label: 'Explore the plaza', setFlag: 'intro_seen', setValue: true },
          { id: 'opt_ready', label: 'Jump right in!', setFlag: 'intro_seen', setValue: true },
        ],
      },
      {
        id: `beat_${Date.now().toString(36)}_4`,
        kind: 'trigger',
        action: 'set_flag',
        flagId: 'intro_seen',
        value: true,
        label: 'Mark intro complete',
      },
    ],
  };
}

export function normalizeStoryLibrary(raw: StoryLibrary | undefined | null): StoryLibrary {
  if (!raw || typeof raw !== 'object') {
    return createDefaultStoryLibrary();
  }
  const cloned = cloneStoryLibrary(raw);
  cloned.version = 1;
  cloned.flags = Array.isArray(cloned.flags) ? cloned.flags : [];
  cloned.speakers = Array.isArray(cloned.speakers) ? cloned.speakers : [];
  cloned.scenes = Array.isArray(cloned.scenes)
    ? cloned.scenes.map((sc) => ({
        ...sc,
        backgroundMode: sc.backgroundMode || 'live_map',
        skippable: sc.skippable !== false,
        letterbox: sc.letterbox !== false,
        beats: Array.isArray(sc.beats) ? sc.beats : [],
      }))
    : [];
  return cloned;
}

export function buildInitialStoryFlags(lib: StoryLibrary | undefined | null): Record<string, StoryFlagValue> {
  const out: Record<string, StoryFlagValue> = {};
  if (!lib?.flags) return out;
  for (const f of lib.flags) {
    out[f.id] = f.defaultValue;
  }
  return out;
}

export function evaluateFlagCondition(
  flags: Record<string, StoryFlagValue>,
  flagId?: string,
  expected?: StoryFlagValue
): boolean {
  if (!flagId) return true;
  const actual = flags[flagId];
  if (expected === undefined) return Boolean(actual);
  return actual === expected;
}

export function applyFlagMutation(
  flags: Record<string, StoryFlagValue>,
  flagId: string | undefined,
  value: StoryFlagValue | undefined,
  mode: 'set' | 'add' = 'set'
): Record<string, StoryFlagValue> {
  if (!flagId) return flags;
  const next = { ...flags };
  if (mode === 'add') {
    const cur = typeof next[flagId] === 'number' ? (next[flagId] as number) : 0;
    const delta = typeof value === 'number' ? value : Number(value) || 0;
    next[flagId] = cur + delta;
  } else {
    next[flagId] = value ?? true;
  }
  return next;
}

export function validateStoryLibrary(lib: StoryLibrary): StoryValidationIssue[] {
  const issues: StoryValidationIssue[] = [];
  const sceneMap = new Map(lib.scenes.map((s) => [s.id, s]));
  const speakerIds = new Set(lib.speakers.map((s) => s.id));

  for (const scene of lib.scenes) {
    const beatIds = new Set(scene.beats.map((b) => b.id));
    for (const beat of scene.beats) {
      if ((beat.kind === 'dialog' || beat.kind === 'choice' || beat.kind === 'motion') && beat.speakerId) {
        if (!speakerIds.has(beat.speakerId)) {
          issues.push({
            sceneId: scene.id,
            beatId: beat.id,
            message: `Unknown speaker "${beat.speakerId}".`,
          });
        }
      }
      if (beat.kind === 'choice') {
        for (const opt of beat.options) {
          if (opt.targetSceneId && !sceneMap.has(opt.targetSceneId)) {
            issues.push({
              sceneId: scene.id,
              beatId: beat.id,
              message: `Choice "${opt.label}" targets missing scene "${opt.targetSceneId}".`,
            });
          } else if (opt.targetBeatId) {
            const targetScene = opt.targetSceneId ? sceneMap.get(opt.targetSceneId) : scene;
            if (!targetScene) continue;
            const targetBeatSet =
              targetScene.id === scene.id
                ? beatIds
                : new Set(targetScene.beats.map((b) => b.id));
            if (!targetBeatSet.has(opt.targetBeatId)) {
              issues.push({
                sceneId: scene.id,
                beatId: beat.id,
                message: `Choice "${opt.label}" targets missing beat "${opt.targetBeatId}".`,
              });
            }
          }
        }
      }
    }
  }

  return issues;
}

export const STORY_BEAT_META: Record<
  StoryBeat['kind'],
  { label: string; shortLabel: string; color: string }
> = {
  dialog: { label: 'Dialog', shortLabel: 'Say', color: '#f5ebd1' },
  camera: { label: 'Camera', shortLabel: 'Cam', color: '#7db8f5' },
  choice: { label: 'Choice', shortLabel: 'Ask', color: '#ffd859' },
  trigger: { label: 'Trigger', shortLabel: 'Run', color: '#6ed4c2' },
  motion: { label: 'Motion', shortLabel: 'Act', color: '#ff8da1' },
  wait: { label: 'Wait', shortLabel: 'Wait', color: '#c19bf5' },
};

export const STORY_TRIGGER_LABELS: Record<StoryTriggerKind, string> = {
  set_flag: 'Set Flag',
  add_flag: 'Add to Flag',
  play_sfx: 'Play SFX',
  play_bgm: 'Play Music',
  award_coins: 'Award Coins',
  award_stars: 'Award Stars',
  change_view: 'Change Room / View',
  open_creator: 'Open Character Creator',
  emit_signal: 'Emit UI Signal',
  custom_event: 'Custom Script Event',
};
