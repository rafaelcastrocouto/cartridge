import type {
  FrameAnimationTrack,
  FrameKeyframe,
  FrameLoopMode,
  FrameTrackProperty,
  FrameUpdateMode,
  FrameAnimation,
  FrameAnimationLibrary,
} from './constants/types';

export interface EvaluatedFramePose {
  spriteKey: string | null;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  audioTriggers: string[];
}

export interface TrackPropertyMeta {
  property: FrameTrackProperty;
  label: string;
  defaultTrackName: string;
  defaultUpdateMode: FrameUpdateMode;
  defaultValue: number | string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export const FRAME_TRACK_PROPERTY_META: Record<FrameTrackProperty, TrackPropertyMeta> = {
  sprite: {
    property: 'sprite',
    label: 'Sprite Frame',
    defaultTrackName: 'Body:sprite',
    defaultUpdateMode: 'discrete',
    defaultValue: '',
  },
  offsetX: {
    property: 'offsetX',
    label: 'Position X (px)',
    defaultTrackName: 'Transform:offset_x',
    defaultUpdateMode: 'continuous',
    defaultValue: 0,
    min: -48,
    max: 48,
    step: 0.5,
    unit: 'px',
  },
  offsetY: {
    property: 'offsetY',
    label: 'Position Y (px)',
    defaultTrackName: 'Transform:offset_y',
    defaultUpdateMode: 'continuous',
    defaultValue: 0,
    min: -48,
    max: 48,
    step: 0.5,
    unit: 'px',
  },
  scaleX: {
    property: 'scaleX',
    label: 'Scale X',
    defaultTrackName: 'Transform:scale_x',
    defaultUpdateMode: 'continuous',
    defaultValue: 1,
    min: 0.2,
    max: 2.5,
    step: 0.02,
    unit: 'x',
  },
  scaleY: {
    property: 'scaleY',
    label: 'Scale Y',
    defaultTrackName: 'Transform:scale_y',
    defaultUpdateMode: 'continuous',
    defaultValue: 1,
    min: 0.2,
    max: 2.5,
    step: 0.02,
    unit: 'x',
  },
  rotation: {
    property: 'rotation',
    label: 'Rotation (deg)',
    defaultTrackName: 'Transform:rotation',
    defaultUpdateMode: 'continuous',
    defaultValue: 0,
    min: -180,
    max: 180,
    step: 1,
    unit: 'deg',
  },
  opacity: {
    property: 'opacity',
    label: 'Opacity',
    defaultTrackName: 'Modulate:opacity',
    defaultUpdateMode: 'continuous',
    defaultValue: 1,
    min: 0,
    max: 1,
    step: 0.05,
    unit: '',
  },
  audio: {
    property: 'audio',
    label: 'Audio Event',
    defaultTrackName: 'FX:audio',
    defaultUpdateMode: 'discrete',
    defaultValue: 'melee',
  },
};

export const GODOT_EASING_PRESETS: Array<{
  id: string;
  label: string;
  transition: number;
  hint: string;
}> = [
  { id: 'linear', label: 'Linear', transition: 1, hint: 'Constant speed (1.0)' },
  { id: 'ease_in', label: 'Ease In', transition: 2.4, hint: 'Slow start, fast end (2.4)' },
  { id: 'ease_out', label: 'Ease Out', transition: 0.42, hint: 'Fast start, gentle settle (0.42)' },
  { id: 'ease_in_out', label: 'In-Out', transition: -2.2, hint: 'Smooth S-curve (-2.2)' },
  { id: 'ease_out_in', label: 'Out-In', transition: -0.45, hint: 'Quick edge, slow mid (-0.45)' },
  { id: 'step', label: 'Step', transition: 0, hint: 'Hold until next keyframe (0.0)' },
];

export const BUILTIN_FRAME_AUDIO_KEYS = [
  'melee',
  'bow',
  'spellBolt',
  'skill:Q',
  'skill:W',
  'skill:E',
  'skill:R',
  'impact',
  'tower',
  'gold',
  'levelUp',
] as const;

let frameUidSeq = 1;
export function createFrameId(prefix = 'fr'): string {
  frameUidSeq = (frameUidSeq + 1) % 1000000;
  return `${prefix}_${Date.now().toString(36)}_${frameUidSeq.toString(36)}`;
}

/**
 * Exact Godot Engine `Math::ease(s, c)` easing curve function.
 * - c == 0 -> step (returns 0 until s >= 1)
 * - c > 1 -> ease in (pow(s, c))
 * - 0 < c < 1 -> ease out (1 - pow(1 - s, 1 / c))
 * - c < 0 -> symmetric S-curves:
 *     c <= -1 -> ease in-out (-c exponent)
 *     -1 < c < 0 -> ease out-in (1 / -c exponent)
 */
export function godotEase(x: number, transition: number): number {
  const s = Math.max(0, Math.min(1, x));
  const c = Number.isFinite(transition) ? transition : 1;
  if (s === 0) return 0;
  if (s === 1) return 1;
  if (c === 0) return 0;
  if (c > 0) {
    if (c < 1) {
      return 1 - Math.pow(1 - s, 1 / Math.max(0.05, c));
    }
    return Math.pow(s, c);
  }
  const absC = Math.abs(c);
  if (s < 0.5) {
    const half = s * 2;
    const p = absC >= 1 ? Math.pow(half, absC) : 1 - Math.pow(1 - half, 1 / Math.max(0.05, absC));
    return p * 0.5;
  }
  const half = (s - 0.5) * 2;
  const p = absC >= 1 ? 1 - Math.pow(1 - half, absC) : Math.pow(half, 1 / Math.max(0.05, absC));
  return 0.5 + p * 0.5;
}

export function normalizeFrameTime(time: number, duration?: number): number {
  const safe = Number.isFinite(time) ? Math.max(0, time) : 0;
  const bounded = duration !== undefined && Number.isFinite(duration) ? Math.min(duration, safe) : safe;
  return Math.round(bounded * 10000) / 10000;
}

export function snapFrameTime(time: number, step: number, enabled: boolean, duration?: number): number {
  if (!enabled || !Number.isFinite(step) || step <= 0) {
    return normalizeFrameTime(time, duration);
  }
  const snapped = Math.round(Math.max(0, time) / step) * step;
  return normalizeFrameTime(snapped, duration);
}

export function resolveLoopTime(timeSec: number, duration: number, loopMode: FrameLoopMode): number {
  const safeDur = Math.max(0.05, duration);
  if (loopMode === 'none') {
    return Math.max(0, Math.min(safeDur, timeSec));
  }
  if (loopMode === 'linear') {
    const mod = ((timeSec % safeDur) + safeDur) % safeDur;
    return timeSec >= safeDur && Math.abs(mod) < 1e-6 ? 0 : mod;
  }
  // pingpong
  const cycle = safeDur * 2;
  const mod = ((timeSec % cycle) + cycle) % cycle;
  return mod <= safeDur ? mod : cycle - mod;
}

export function sortTrackKeyframes(keyframes: FrameKeyframe[]): FrameKeyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

export function evaluateTrackValue(
  track: FrameAnimationTrack,
  timeSec: number,
  duration: number,
  loopMode: FrameLoopMode
): number | string | null {
  if (track.enabled === false || track.muted || track.keyframes.length === 0) {
    return null;
  }
  const sorted = sortTrackKeyframes(track.keyframes);
  const t = resolveLoopTime(timeSec, duration, loopMode);

  if (t <= sorted[0].time) {
    return sorted[0].value;
  }
  const last = sorted[sorted.length - 1];
  if (t >= last.time) {
    return last.value;
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.time && t <= b.time) {
      if (
        track.updateMode === 'discrete' ||
        track.property === 'sprite' ||
        track.property === 'audio' ||
        typeof a.value === 'string' ||
        typeof b.value === 'string'
      ) {
        return t >= b.time ? b.value : a.value;
      }
      const span = Math.max(1e-6, b.time - a.time);
      const localX = (t - a.time) / span;
      const eased = godotEase(localX, a.transition);
      return a.value + (b.value - a.value) * eased;
    }
  }
  return last.value;
}

export function collectTriggeredAudioEvents(
  anim: FrameAnimation,
  prevTime: number,
  nextTime: number
): string[] {
  const safeDur = Math.max(0.05, anim.duration);
  const events: string[] = [];
  for (const track of anim.tracks) {
    if (track.enabled === false || track.muted || track.property !== 'audio') continue;
    for (const kf of track.keyframes) {
      if (typeof kf.value !== 'string' || !kf.value) continue;
      const kt = Math.max(0, Math.min(safeDur, kf.time));
      if (nextTime >= prevTime) {
        if (kt > prevTime && kt <= nextTime) events.push(kf.value);
      } else {
        // Wrapped across loop boundary or stepped backward
        if (kt > prevTime || kt <= nextTime) events.push(kf.value);
      }
    }
  }
  return events;
}

export function evaluateFrameAnimationPose(
  anim: FrameAnimation,
  timeSec: number,
  fallbackSpriteKey = ''
): EvaluatedFramePose {
  const pose: EvaluatedFramePose = {
    spriteKey: fallbackSpriteKey,
    offsetX: 0,
    offsetY: 0,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    audioTriggers: [],
  };

  for (const track of anim.tracks) {
    if (track.enabled === false || track.muted) continue;
    const val = evaluateTrackValue(track, timeSec, anim.duration, anim.loopMode);
    if (val === null) continue;
    switch (track.property) {
      case 'sprite':
        if (typeof val === 'string' && val.trim().length > 0) {
          pose.spriteKey = val;
        }
        break;
      case 'offsetX':
        if (typeof val === 'number') pose.offsetX = val;
        break;
      case 'offsetY':
        if (typeof val === 'number') pose.offsetY = val;
        break;
      case 'scaleX':
        if (typeof val === 'number') pose.scaleX = val;
        break;
      case 'scaleY':
        if (typeof val === 'number') pose.scaleY = val;
        break;
      case 'rotation':
        if (typeof val === 'number') pose.rotation = val;
        break;
      case 'opacity':
        if (typeof val === 'number') pose.opacity = Math.max(0, Math.min(1, val));
        break;
      default:
        break;
    }
  }
  return pose;
}

function makeHeroIdleAnimation(
  id: string,
  name: string,
  baseKey: string,
  unitId: string
): FrameAnimation {
  return {
    id,
    name,
    unitId,
    duration: 0.9,
    step: 0.05,
    fps: 20,
    loopMode: 'linear',
    autoplay: true,
    tracks: [
      {
        id: `${id}_tr_sprite`,
        name: 'Body:sprite',
        property: 'sprite',
        updateMode: 'discrete',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_s0`, time: 0, value: `${baseKey}_1`, transition: 0 },
          { id: `${id}_kf_s1`, time: 0.45, value: `${baseKey}_idle2`, transition: 0 },
        ],
      },
      {
        id: `${id}_tr_oy`,
        name: 'Transform:offset_y',
        property: 'offsetY',
        updateMode: 'continuous',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_y0`, time: 0, value: 0, transition: -2 },
          { id: `${id}_kf_y1`, time: 0.45, value: -1.5, transition: -2 },
          { id: `${id}_kf_y2`, time: 0.9, value: 0, transition: 1 },
        ],
      },
      {
        id: `${id}_tr_sy`,
        name: 'Transform:scale_y',
        property: 'scaleY',
        updateMode: 'continuous',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_sy0`, time: 0, value: 1, transition: -2 },
          { id: `${id}_kf_sy1`, time: 0.45, value: 1.04, transition: -2 },
          { id: `${id}_kf_sy2`, time: 0.9, value: 1, transition: 1 },
        ],
      },
    ],
  };
}

function makeHeroAttackAnimation(
  id: string,
  name: string,
  baseKey: string,
  unitId: string,
  sfxKey: string
): FrameAnimation {
  return {
    id,
    name,
    unitId,
    duration: 0.3,
    step: 0.02,
    fps: 30,
    loopMode: 'none',
    autoplay: false,
    tracks: [
      {
        id: `${id}_tr_sprite`,
        name: 'Body:sprite',
        property: 'sprite',
        updateMode: 'discrete',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_s0`, time: 0, value: `${baseKey}_atk1`, transition: 0 },
          { id: `${id}_kf_s1`, time: 0.11, value: `${baseKey}_atk2`, transition: 0 },
          { id: `${id}_kf_s2`, time: 0.28, value: `${baseKey}_1`, transition: 0 },
        ],
      },
      {
        id: `${id}_tr_ox`,
        name: 'Transform:lunge_x',
        property: 'offsetX',
        updateMode: 'continuous',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_ox0`, time: 0, value: 0, transition: 0.45 },
          { id: `${id}_kf_ox1`, time: 0.1, value: -3.5, transition: 0.35 },
          { id: `${id}_kf_ox2`, time: 0.2, value: 8, transition: -2.0 },
          { id: `${id}_kf_ox3`, time: 0.3, value: 0, transition: 1 },
        ],
      },
      {
        id: `${id}_tr_rot`,
        name: 'Transform:rotation',
        property: 'rotation',
        updateMode: 'continuous',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_r0`, time: 0, value: 0, transition: 0.5 },
          { id: `${id}_kf_r1`, time: 0.1, value: -6, transition: 0.35 },
          { id: `${id}_kf_r2`, time: 0.2, value: 7, transition: -2.0 },
          { id: `${id}_kf_r3`, time: 0.3, value: 0, transition: 1 },
        ],
      },
      {
        id: `${id}_tr_sfx`,
        name: 'FX:audio',
        property: 'audio',
        updateMode: 'discrete',
        enabled: true,
        keyframes: [{ id: `${id}_kf_a0`, time: 0.11, value: sfxKey, transition: 0 }],
      },
    ],
  };
}

function makeUnitIdleAnimation(
  id: string,
  name: string,
  baseKey: string,
  unitId: string
): FrameAnimation {
  return {
    id,
    name,
    unitId,
    duration: 0.85,
    step: 0.05,
    fps: 20,
    loopMode: 'linear',
    autoplay: true,
    tracks: [
      {
        id: `${id}_tr_sprite`,
        name: 'Body:sprite',
        property: 'sprite',
        updateMode: 'discrete',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_s0`, time: 0, value: baseKey, transition: 0 },
          { id: `${id}_kf_s1`, time: 0.42, value: `${baseKey}_idle2`, transition: 0 },
        ],
      },
      {
        id: `${id}_tr_oy`,
        name: 'Transform:offset_y',
        property: 'offsetY',
        updateMode: 'continuous',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_y0`, time: 0, value: 0, transition: -2 },
          { id: `${id}_kf_y1`, time: 0.42, value: -1.5, transition: -2 },
          { id: `${id}_kf_y2`, time: 0.85, value: 0, transition: 1 },
        ],
      },
    ],
  };
}

function makeUnitAttackAnimation(
  id: string,
  name: string,
  baseKey: string,
  unitId: string,
  duration: number,
  lungePx: number,
  sfxKey: string
): FrameAnimation {
  const windupTime = normalizeFrameTime(duration * 0.36);
  const peakTime = normalizeFrameTime(duration * 0.68);
  return {
    id,
    name,
    unitId,
    duration,
    step: 0.02,
    fps: 30,
    loopMode: 'none',
    autoplay: false,
    tracks: [
      {
        id: `${id}_tr_sprite`,
        name: 'Body:sprite',
        property: 'sprite',
        updateMode: 'discrete',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_s0`, time: 0, value: `${baseKey}_atk1`, transition: 0 },
          { id: `${id}_kf_s1`, time: windupTime, value: `${baseKey}_atk2`, transition: 0 },
          { id: `${id}_kf_s2`, time: normalizeFrameTime(duration - 0.02), value: baseKey, transition: 0 },
        ],
      },
      {
        id: `${id}_tr_ox`,
        name: 'Transform:lunge_x',
        property: 'offsetX',
        updateMode: 'continuous',
        enabled: true,
        keyframes: [
          { id: `${id}_kf_ox0`, time: 0, value: 0, transition: 0.45 },
          { id: `${id}_kf_ox1`, time: windupTime, value: -3, transition: 0.35 },
          { id: `${id}_kf_ox2`, time: peakTime, value: lungePx, transition: -2.0 },
          { id: `${id}_kf_ox3`, time: duration, value: 0, transition: 1 },
        ],
      },
      {
        id: `${id}_tr_sfx`,
        name: 'FX:audio',
        property: 'audio',
        updateMode: 'discrete',
        enabled: true,
        keyframes: [{ id: `${id}_kf_a0`, time: windupTime, value: sfxKey, transition: 0 }],
      },
    ],
  };
}

export interface BuiltinAnimUnitDescriptor {
  id: string;
  label: string;
  spriteKey: string;
  paletteKind?: string;
}

export function createBuiltinIdleAndAttackAnimations(
  units?: BuiltinAnimUnitDescriptor[]
): FrameAnimation[] {
  const candidates = (units ?? []).filter(
    (u) =>
      Boolean(u.id) &&
      Boolean(u.spriteKey) &&
      (!u.paletteKind ||
        u.paletteKind === 'hero' ||
        u.paletteKind === 'minion' ||
        u.paletteKind === 'neutral')
  );
  const pool =
    candidates.length > 0
      ? candidates
      : (units ?? []).filter((u) => Boolean(u.id) && Boolean(u.spriteKey)).slice(0, 4);

  const seen = new Set<string>();
  const animations: FrameAnimation[] = [];

  for (const unit of pool) {
    if (seen.has(unit.id)) continue;
    seen.add(unit.id);
    const label = unit.label || unit.id;
    const isHero = unit.paletteKind === 'hero';
    if (isHero && unit.spriteKey.endsWith('_1')) {
      const baseKey = unit.spriteKey.slice(0, -2);
      animations.push(
        makeHeroIdleAnimation(`anim_${unit.id}_idle`, `${label} Idle`, baseKey, unit.id),
        makeHeroAttackAnimation(`anim_${unit.id}_attack`, `${label} Attack`, baseKey, unit.id, 'melee')
      );
    } else {
      animations.push(
        makeUnitIdleAnimation(`anim_${unit.id}_idle`, `${label} Idle`, unit.spriteKey, unit.id),
        makeUnitAttackAnimation(
          `anim_${unit.id}_attack`,
          `${label} Attack`,
          unit.spriteKey,
          unit.id,
          0.3,
          6,
          'melee'
        )
      );
    }
  }

  if (animations.length === 0) {
    return [
      {
        id: 'anim_idle',
        name: 'Idle',
        unitId: '',
        duration: 0.9,
        step: 0.05,
        fps: 20,
        loopMode: 'linear',
        autoplay: true,
        tracks: [
          {
            id: 'anim_idle_tr_oy',
            name: 'Transform:offset_y',
            property: 'offsetY',
            updateMode: 'continuous',
            enabled: true,
            keyframes: [
              { id: 'anim_idle_kf_y0', time: 0, value: 0, transition: -2 },
              { id: 'anim_idle_kf_y1', time: 0.45, value: -1.5, transition: -2 },
              { id: 'anim_idle_kf_y2', time: 0.9, value: 0, transition: 1 },
            ],
          },
        ],
      },
    ];
  }

  return animations;
}

export function createStarterFrameAnimationLibrary(
  units?: BuiltinAnimUnitDescriptor[]
): FrameAnimationLibrary {
  const animations = createBuiltinIdleAndAttackAnimations(units);
  return {
    activeAnimationId: animations[0]?.id ?? 'anim_idle',
    animations,
  };
}

export function cloneFrameAnimation(anim: FrameAnimation): FrameAnimation {
  return {
    ...anim,
    tracks: anim.tracks.map((tr) => ({
      ...tr,
      keyframes: tr.keyframes.map((kf) => ({ ...kf })),
    })),
  };
}

export function cloneFrameAnimationLibrary(
  lib?: FrameAnimationLibrary | null
): FrameAnimationLibrary | undefined {
  if (!lib || !Array.isArray(lib.animations)) return undefined;
  return {
    ...(lib.activeAnimationId ? { activeAnimationId: lib.activeAnimationId } : {}),
    animations: lib.animations.map(cloneFrameAnimation),
  };
}

const VALID_PROPS = new Set<string>([
  'sprite',
  'offsetX',
  'offsetY',
  'scaleX',
  'scaleY',
  'rotation',
  'opacity',
  'audio',
]);

export function isValidFrameAnimationLibrary(raw: unknown): raw is FrameAnimationLibrary {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<FrameAnimationLibrary>;
  if (!Array.isArray(candidate.animations)) return false;
  return candidate.animations.every((anim) => {
    if (!anim || typeof anim !== 'object') return false;
    if (typeof anim.id !== 'string' || typeof anim.name !== 'string') return false;
    if (typeof anim.duration !== 'number' || !Number.isFinite(anim.duration) || anim.duration <= 0) {
      return false;
    }
    if (!Array.isArray(anim.tracks)) return false;
    return anim.tracks.every((tr) => {
      if (!tr || typeof tr !== 'object') return false;
      if (typeof tr.id !== 'string' || typeof tr.name !== 'string') return false;
      if (typeof tr.property !== 'string' || !VALID_PROPS.has(tr.property)) return false;
      if (!Array.isArray(tr.keyframes)) return false;
      return tr.keyframes.every(
        (kf) =>
          Boolean(kf) &&
          typeof kf.id === 'string' &&
          typeof kf.time === 'number' &&
          Number.isFinite(kf.time) &&
          (typeof kf.value === 'number' || typeof kf.value === 'string') &&
          typeof kf.transition === 'number' &&
          Number.isFinite(kf.transition)
      );
    });
  });
}
