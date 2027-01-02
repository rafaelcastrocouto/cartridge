import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Flag,
  Plus,
  RotateCcw,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { SpriteSheetEntry } from '../../../app/atlas';
import type { CharacterCreatorConfig } from '../../../app/characterCreator';
import {
  createStarterStoryScene,
  STORY_BEAT_META,
  STORY_TRIGGER_LABELS,
  validateStoryLibrary,
  type StoryBeat,
  type StoryChoiceOption,
  type StoryFlagValue,
  type StoryLibrary,
  type StorySceneDef,
  type StorySpeakerDef,
  type StoryTriggerKind,
} from '../../../app/storyScenes';

interface StorySidebarProps {
  library: StoryLibrary;
  characterConfig?: CharacterCreatorConfig;
  availableSprites: SpriteSheetEntry[];
  selectedSceneId: string;
  selectedBeatId: string;
  showFlagsBar?: boolean;
  onToggleFlagsBar?: () => void;
  previewFlags?: Record<string, StoryFlagValue>;
  onTogglePreviewFlag?: (flagId: string) => void;
  onResetPreviewFlags?: () => void;
  onSelectScene: (sceneId: string) => void;
  onSelectBeat: (beatId: string) => void;
  onUpdateLibrary: (updater: (draft: StoryLibrary) => StoryLibrary) => void;
}

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

function parseFlagInput(raw: string): StoryFlagValue {
  const t = raw.trim();
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t !== '' && /^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return raw;
}

export const StorySidebarPanels: React.FC<StorySidebarProps> = ({
  library,
  characterConfig,
  availableSprites,
  selectedSceneId,
  selectedBeatId,
  showFlagsBar = false,
  onToggleFlagsBar,
  previewFlags = {},
  onTogglePreviewFlag,
  onResetPreviewFlags,
  onSelectScene,
  onSelectBeat,
  onUpdateLibrary,
}) => {
  const [activeTab, setActiveTab] = useState<'beat' | 'scenes' | 'cast' | 'flags'>('beat');
  const [newFlagName, setNewFlagName] = useState('');

  const activeScene: StorySceneDef | undefined =
    library.scenes.find((s) => s.id === selectedSceneId) ?? library.scenes[0];
  const activeBeat: StoryBeat | undefined =
    activeScene?.beats.find((b) => b.id === selectedBeatId) ?? activeScene?.beats[0];

  const issues = useMemo(() => validateStoryLibrary(library), [library]);
  const beatIssues = useMemo(
    () => (activeBeat ? issues.filter((i) => i.beatId === activeBeat.id) : []),
    [issues, activeBeat]
  );

  const mutateScene = (sceneId: string, fn: (scene: StorySceneDef) => StorySceneDef) => {
    onUpdateLibrary((draft) => ({
      ...draft,
      scenes: draft.scenes.map((s) => (s.id === sceneId ? fn(s) : s)),
    }));
  };

  const mutateBeat = (beatId: string, fn: (beat: StoryBeat) => StoryBeat) => {
    if (!activeScene) return;
    mutateScene(activeScene.id, (scene) => ({
      ...scene,
      beats: scene.beats.map((b) => (b.id === beatId ? fn(b) : b)),
    }));
  };

  const handleAddScene = () => {
    const sc = createStarterStoryScene();
    sc.name = `Scene ${library.scenes.length + 1}`;
    onUpdateLibrary((draft) => ({ ...draft, scenes: [...draft.scenes, sc] }));
    onSelectScene(sc.id);
    if (sc.beats[0]) onSelectBeat(sc.beats[0].id);
  };

  const handleAddSpeaker = () => {
    const spk: StorySpeakerDef = {
      id: makeId('spk'),
      name: `Speaker ${library.speakers.length + 1}`,
      accentColor: '#ffd859',
      defaultExpression: 'neutral',
    };
    onUpdateLibrary((draft) => ({ ...draft, speakers: [...draft.speakers, spk] }));
  };

  const handleAddFlag = () => {
    const label = newFlagName.trim() || `Flag ${library.flags.length + 1}`;
    const id =
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || makeId('flag');
    if (library.flags.some((f) => f.id === id)) return;
    onUpdateLibrary((draft) => ({
      ...draft,
      flags: [...draft.flags, { id, label, defaultValue: false }],
    }));
    setNewFlagName('');
  };

  return (
    <div className="flex flex-col gap-2.5 text-[11px] text-[#efe2c6]">
      <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Story mode sections">
        {(
          [
            ['beat', 'Beat'],
            ['scenes', 'Scenes'],
            ['cast', 'Cast'],
            ['flags', 'Flags'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`rpg-btn py-1 px-1 text-[10px] whitespace-nowrap ${
              activeTab === id ? 'rpg-btn-active' : ''
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* BEAT INSPECTOR */}
      {activeTab === 'beat' && (
        <section className="rpg-panel p-2.5 flex flex-col gap-2">
          {!activeScene || !activeBeat ? (
            <div className="flex flex-col gap-2 text-[10px] text-[#b9a282]">
              <p className="m-0">No cutscene beat selected.</p>
              {!activeScene && (
                <button type="button" onClick={handleAddScene} className="rpg-btn py-1.5 px-2 text-[10px]">
                  Create Starter Scene
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#ffe9b3]">
                  {STORY_BEAT_META[activeBeat.kind].label} Beat
                </span>
                <span className="text-[10px] text-[#b9a282] truncate">{activeScene.name}</span>
              </div>

              {beatIssues.length > 0 && (
                <div className="p-2 border border-[#e05a6d]/60 bg-[#3a1622]/60 text-[10px] text-[#ffd4dc] flex flex-col gap-1">
                  {beatIssues.map((iss, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <AlertTriangle size={12} className="shrink-0 mt-0.5 text-[#ff8282]" />
                      <span>{iss.message}</span>
                    </div>
                  ))}
                </div>
              )}

              {activeBeat.kind === 'dialog' && (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                      Speaker
                      <select
                        value={activeBeat.speakerId ?? ''}
                        onChange={(e) =>
                          mutateBeat(activeBeat.id, (b) => ({
                            ...b,
                            speakerId: e.target.value || undefined,
                          }))
                        }
                        className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                      >
                        <option value="">None</option>
                        {library.speakers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                      Portrait Side
                      <select
                        value={activeBeat.portraitSide ?? 'left'}
                        onChange={(e) =>
                          mutateBeat(activeBeat.id, (b) =>
                            b.kind === 'dialog'
                              ? { ...b, portraitSide: e.target.value as 'left' | 'right' | 'center' | 'none' }
                              : b
                          )
                        }
                        className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                      >
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                        <option value="center">Center</option>
                        <option value="none">Hidden</option>
                      </select>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                      Expression
                      <input
                        type="text"
                        placeholder="happy, neutral..."
                        value={activeBeat.expression ?? ''}
                        onChange={(e) =>
                          mutateBeat(activeBeat.id, (b) =>
                            b.kind === 'dialog' ? { ...b, expression: e.target.value } : b
                          )
                        }
                        className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                      Speed (cps)
                      <input
                        type="number"
                        min={10}
                        max={120}
                        value={activeBeat.typewriterSpeed ?? 38}
                        onChange={(e) =>
                          mutateBeat(activeBeat.id, (b) =>
                            b.kind === 'dialog'
                              ? { ...b, typewriterSpeed: Number(e.target.value) || 38 }
                              : b
                          )
                        }
                        className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                      />
                    </label>
                  </div>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Dialog Text
                    <textarea
                      rows={4}
                      value={activeBeat.text}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'dialog' ? { ...b, text: e.target.value } : b
                        )
                      }
                      className="rpg-well px-2 py-1.5 text-[11px] text-[#f5ebd1] resize-y leading-relaxed"
                    />
                  </label>
                </div>
              )}

              {activeBeat.kind === 'camera' && (
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Target
                    <select
                      value={activeBeat.target}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'camera'
                            ? {
                                ...b,
                                target: e.target.value as 'reset' | 'player' | 'speaker' | 'coords',
                              }
                            : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    >
                      <option value="reset">Reset</option>
                      <option value="player">Player</option>
                      <option value="speaker">Speaker</option>
                      <option value="coords">Coordinates</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Fade
                    <select
                      value={activeBeat.fade ?? 'none'}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'camera'
                            ? { ...b, fade: e.target.value as 'none' | 'in' | 'out' }
                            : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    >
                      <option value="none">None</option>
                      <option value="in">Fade In</option>
                      <option value="out">Fade Out</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                    Zoom
                    <input
                      type="number"
                      step={0.05}
                      min={0.5}
                      max={2.5}
                      value={activeBeat.zoom ?? 1}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'camera' ? { ...b, zoom: Number(e.target.value) || 1 } : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                    Duration (ms)
                    <input
                      type="number"
                      step={50}
                      min={0}
                      max={5000}
                      value={activeBeat.durationMs ?? 500}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'camera'
                            ? { ...b, durationMs: Number(e.target.value) || 0 }
                            : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    />
                  </label>
                  {activeBeat.target === 'coords' && (
                    <>
                      <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                        X
                        <input
                          type="number"
                          value={activeBeat.x ?? 0}
                          onChange={(e) =>
                            mutateBeat(activeBeat.id, (b) =>
                              b.kind === 'camera' ? { ...b, x: Number(e.target.value) || 0 } : b
                            )
                          }
                          className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                        />
                      </label>
                      <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                        Y
                        <input
                          type="number"
                          value={activeBeat.y ?? 0}
                          onChange={(e) =>
                            mutateBeat(activeBeat.id, (b) =>
                              b.kind === 'camera' ? { ...b, y: Number(e.target.value) || 0 } : b
                            )
                          }
                          className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                        />
                      </label>
                    </>
                  )}
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                    Shake
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={activeBeat.shake ?? 0}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'camera' ? { ...b, shake: Number(e.target.value) || 0 } : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[10px] pt-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeBeat.letterbox !== false}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'camera' ? { ...b, letterbox: e.target.checked } : b
                        )
                      }
                    />
                    <span>Letterbox</span>
                  </label>
                </div>
              )}

              {activeBeat.kind === 'choice' && (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Prompt Line
                    <input
                      type="text"
                      value={activeBeat.prompt ?? ''}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'choice' ? { ...b, prompt: e.target.value } : b
                        )
                      }
                      className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
                    />
                  </label>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-[#b9a282]">
                      Options ({activeBeat.options.length}/4)
                    </span>
                    <button
                      type="button"
                      disabled={activeBeat.options.length >= 4}
                      onClick={() =>
                        mutateBeat(activeBeat.id, (b) => {
                          if (b.kind !== 'choice') return b;
                          const opt: StoryChoiceOption = {
                            id: makeId('opt'),
                            label: `Choice ${b.options.length + 1}`,
                          };
                          return { ...b, options: [...b.options, opt] };
                        })
                      }
                      className="rpg-btn px-1.5 py-0.5 text-[10px] disabled:opacity-40"
                    >
                      + Option
                    </button>
                  </div>
                  <div className="flex flex-col gap-2">
                    {activeBeat.options.map((opt) => (
                      <div key={opt.id} className="pt-1.5 border-t border-[#4d3c2b]/50 flex flex-col gap-1">
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) =>
                              mutateBeat(activeBeat.id, (b) =>
                                b.kind === 'choice'
                                  ? {
                                      ...b,
                                      options: b.options.map((o) =>
                                        o.id === opt.id ? { ...o, label: e.target.value } : o
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="rpg-well flex-1 min-w-0 px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                          />
                          <button
                            type="button"
                            title="Remove option"
                            onClick={() =>
                              mutateBeat(activeBeat.id, (b) =>
                                b.kind === 'choice'
                                  ? { ...b, options: b.options.filter((o) => o.id !== opt.id) }
                                  : b
                              )
                            }
                            className="rpg-btn p-1"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          <select
                            aria-label="Set flag"
                            value={opt.setFlag ?? ''}
                            onChange={(e) =>
                              mutateBeat(activeBeat.id, (b) =>
                                b.kind === 'choice'
                                  ? {
                                      ...b,
                                      options: b.options.map((o) =>
                                        o.id === opt.id
                                          ? {
                                              ...o,
                                              setFlag: e.target.value || undefined,
                                              setValue: e.target.value ? o.setValue ?? true : undefined,
                                            }
                                          : o
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="rpg-well px-1 py-0.5 text-[10px] text-[#f5ebd1]"
                          >
                            <option value="">No flag set</option>
                            {library.flags.map((f) => (
                              <option key={f.id} value={f.id}>
                                Set {f.id}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Jump to beat"
                            value={opt.targetBeatId ?? ''}
                            onChange={(e) =>
                              mutateBeat(activeBeat.id, (b) =>
                                b.kind === 'choice'
                                  ? {
                                      ...b,
                                      options: b.options.map((o) =>
                                        o.id === opt.id
                                          ? { ...o, targetBeatId: e.target.value || undefined }
                                          : o
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="rpg-well px-1 py-0.5 text-[10px] text-[#f5ebd1]"
                          >
                            <option value="">Next beat</option>
                            {activeScene.beats.map((tb, idx) => (
                              <option key={tb.id} value={tb.id}>
                                #{idx + 1} {STORY_BEAT_META[tb.kind].shortLabel}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          <select
                            aria-label="Jump to scene"
                            value={opt.targetSceneId ?? ''}
                            onChange={(e) =>
                              mutateBeat(activeBeat.id, (b) =>
                                b.kind === 'choice'
                                  ? {
                                      ...b,
                                      options: b.options.map((o) =>
                                        o.id === opt.id
                                          ? { ...o, targetSceneId: e.target.value || undefined }
                                          : o
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="rpg-well px-1 py-0.5 text-[10px] text-[#f5ebd1]"
                          >
                            <option value="">Same scene</option>
                            {library.scenes.map((sc) => (
                              <option key={sc.id} value={sc.id}>
                                → {sc.name}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Require flag"
                            value={opt.conditionFlag ?? ''}
                            onChange={(e) =>
                              mutateBeat(activeBeat.id, (b) =>
                                b.kind === 'choice'
                                  ? {
                                      ...b,
                                      options: b.options.map((o) =>
                                        o.id === opt.id
                                          ? {
                                              ...o,
                                              conditionFlag: e.target.value || undefined,
                                              conditionValue: e.target.value
                                                ? o.conditionValue ?? true
                                                : undefined,
                                            }
                                          : o
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="rpg-well px-1 py-0.5 text-[10px] text-[#f5ebd1]"
                          >
                            <option value="">Always visible</option>
                            {library.flags.map((f) => (
                              <option key={f.id} value={f.id}>
                                If {f.id}
                              </option>
                            ))}
                          </select>
                        </div>
                        {opt.setFlag && (
                          <input
                            type="text"
                            aria-label="Flag value to set"
                            placeholder="Set value (true, false, 1...)"
                            value={String(opt.setValue ?? 'true')}
                            onChange={(e) =>
                              mutateBeat(activeBeat.id, (b) =>
                                b.kind === 'choice'
                                  ? {
                                      ...b,
                                      options: b.options.map((o) =>
                                        o.id === opt.id
                                          ? { ...o, setValue: parseFlagInput(e.target.value) }
                                          : o
                                      ),
                                    }
                                  : b
                              )
                            }
                            className="rpg-well px-1.5 py-0.5 text-[10px] text-[#f5ebd1]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeBeat.kind === 'trigger' && (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Trigger Action
                    <select
                      value={activeBeat.action}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'trigger'
                            ? { ...b, action: e.target.value as StoryTriggerKind }
                            : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    >
                      {(Object.keys(STORY_TRIGGER_LABELS) as StoryTriggerKind[]).map((k) => (
                        <option key={k} value={k}>
                          {STORY_TRIGGER_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(activeBeat.action === 'set_flag' || activeBeat.action === 'add_flag') && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                        Flag
                        <select
                          value={activeBeat.flagId ?? ''}
                          onChange={(e) =>
                            mutateBeat(activeBeat.id, (b) =>
                              b.kind === 'trigger' ? { ...b, flagId: e.target.value } : b
                            )
                          }
                          className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                        >
                          <option value="">Select flag</option>
                          {library.flags.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                        Value
                        <input
                          type="text"
                          value={String(activeBeat.value ?? 'true')}
                          onChange={(e) =>
                            mutateBeat(activeBeat.id, (b) =>
                              b.kind === 'trigger'
                                ? { ...b, value: parseFlagInput(e.target.value) }
                                : b
                            )
                          }
                          className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                        />
                      </label>
                    </div>
                  )}
                  {(activeBeat.action === 'award_coins' || activeBeat.action === 'award_stars') && (
                    <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                      Amount
                      <input
                        type="number"
                        value={activeBeat.amount ?? 10}
                        onChange={(e) =>
                          mutateBeat(activeBeat.id, (b) =>
                            b.kind === 'trigger'
                              ? { ...b, amount: Number(e.target.value) || 0 }
                              : b
                          )
                        }
                        className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                      />
                    </label>
                  )}
                  {(activeBeat.action === 'play_sfx' ||
                    activeBeat.action === 'play_bgm' ||
                    activeBeat.action === 'change_view' ||
                    activeBeat.action === 'emit_signal' ||
                    activeBeat.action === 'custom_event') && (
                    <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                      Target / ID
                      <input
                        type="text"
                        value={activeBeat.target ?? ''}
                        onChange={(e) =>
                          mutateBeat(activeBeat.id, (b) =>
                            b.kind === 'trigger' ? { ...b, target: e.target.value } : b
                          )
                        }
                        className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
                      />
                    </label>
                  )}
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Label / Toast Message
                    <input
                      type="text"
                      placeholder="Optional reward or cue message..."
                      value={activeBeat.label ?? ''}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'trigger' ? { ...b, label: e.target.value } : b
                        )
                      }
                      className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
                    />
                  </label>
                </div>
              )}

              {activeBeat.kind === 'motion' && (
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Speaker / Actor
                    <select
                      value={activeBeat.speakerId ?? ''}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'motion' ? { ...b, speakerId: e.target.value } : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    >
                      <option value="">Default</option>
                      {library.speakers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Motion
                    <select
                      value={activeBeat.motion}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'motion'
                            ? {
                                ...b,
                                motion: e.target.value as 'hop' | 'shake' | 'move' | 'emote' | 'expression',
                              }
                            : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    >
                      <option value="hop">Hop</option>
                      <option value="shake">Shake</option>
                      <option value="move">Move</option>
                      <option value="emote">Emote</option>
                      <option value="expression">Expression</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                    Duration (ms)
                    <input
                      type="number"
                      min={100}
                      max={4000}
                      step={50}
                      value={activeBeat.durationMs ?? 450}
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'motion'
                            ? { ...b, durationMs: Number(e.target.value) || 450 }
                            : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    {activeBeat.motion === 'expression' ? 'Expression' : 'Emote'}
                    <input
                      type="text"
                      placeholder={activeBeat.motion === 'expression' ? 'happy, wink...' : 'heart, star...'}
                      value={
                        activeBeat.motion === 'expression'
                          ? activeBeat.expression ?? ''
                          : activeBeat.emote ?? ''
                      }
                      onChange={(e) =>
                        mutateBeat(activeBeat.id, (b) =>
                          b.kind === 'motion'
                            ? b.motion === 'expression'
                              ? { ...b, expression: e.target.value }
                              : { ...b, emote: e.target.value }
                            : b
                        )
                      }
                      className="rpg-well px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                    />
                  </label>
                </div>
              )}

              {activeBeat.kind === 'wait' && (
                <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282] tabular-nums">
                  Wait Duration (ms)
                  <input
                    type="number"
                    min={100}
                    max={8000}
                    step={100}
                    value={activeBeat.durationMs}
                    onChange={(e) =>
                      mutateBeat(activeBeat.id, (b) =>
                        b.kind === 'wait'
                          ? { ...b, durationMs: Math.max(100, Number(e.target.value) || 500) }
                          : b
                      )
                    }
                    className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
                  />
                </label>
              )}
            </>
          )}
        </section>
      )}

      {/* PREVIEW FLAGS BOX (after Beat Inspector / Camera Beat) */}
      {activeTab === 'beat' && (onToggleFlagsBar || library.flags.length > 0) && (
        <section className="rpg-panel p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#ffe9b3] inline-flex items-center gap-1.5">
              <Flag size={12} />
              <span>Preview Flags</span>
            </span>
            <div className="flex items-center gap-1">
              {onResetPreviewFlags && showFlagsBar && library.flags.length > 0 && (
                <button
                  type="button"
                  title="Reset preview flags to defaults"
                  onClick={onResetPreviewFlags}
                  className="rpg-btn px-1.5 py-0.5 text-[10px] inline-flex items-center gap-1"
                >
                  <RotateCcw size={10} />
                </button>
              )}
              {onToggleFlagsBar && (
                <button
                  type="button"
                  title="Toggle preview flags"
                  aria-pressed={showFlagsBar}
                  onClick={onToggleFlagsBar}
                  className={`rpg-btn px-2 py-0.5 text-[10px] inline-flex items-center gap-1 ${
                    showFlagsBar ? 'rpg-btn-active' : ''
                  }`}
                >
                  <span>{showFlagsBar ? 'On' : 'Off'}</span>
                </button>
              )}
            </div>
          </div>

          {showFlagsBar && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              {library.flags.length === 0 ? (
                <span className="text-[#b9a282] opacity-75">No story flags defined yet.</span>
              ) : (
                library.flags.map((f) => {
                  const val = previewFlags[f.id] ?? f.defaultValue;
                  const isBool = typeof val === 'boolean';
                  return (
                    <button
                      key={f.id}
                      type="button"
                      title={
                        isBool ? 'Click to toggle flag for preview' : `${f.id} = ${String(val)}`
                      }
                      onClick={() => {
                        if (isBool && onTogglePreviewFlag) {
                          onTogglePreviewFlag(f.id);
                        }
                      }}
                      className={`rpg-btn px-2 py-0.5 text-[10px] tabular-nums ${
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
        </section>
      )}

      {/* SCENES TAB */}
      {activeTab === 'scenes' && (
        <section className="rpg-panel p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#ffe9b3]">Scenes</span>
            <button
              type="button"
              onClick={handleAddScene}
              className="rpg-btn px-2 py-0.5 text-[10px] inline-flex items-center gap-1"
            >
              <Plus size={12} />
              <span>New Scene</span>
            </button>
          </div>
          <div className="flex flex-col divide-y divide-[#4d3c2b]/50">
            {library.scenes.map((scene) => (
              <div
                key={scene.id}
                onClick={() => {
                  onSelectScene(scene.id);
                  if (scene.beats[0]) onSelectBeat(scene.beats[0].id);
                }}
                className={`flex items-center gap-1.5 py-1.5 px-1 cursor-pointer ${
                  scene.id === activeScene?.id ? 'bg-[#d29d3f]/18' : 'hover:bg-white/5'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-medium truncate">{scene.name}</div>
                  <div className="text-[9px] text-[#b9a282] tabular-nums">
                    {scene.beats.length} beats
                    {scene.autoStartOnNewGame ? ' · auto-start' : ''}
                  </div>
                </div>
                <button
                  type="button"
                  title="Duplicate scene"
                  onClick={(e) => {
                    e.stopPropagation();
                    const copy: StorySceneDef = {
                      ...(JSON.parse(JSON.stringify(scene)) as StorySceneDef),
                      id: makeId('scene'),
                      name: `${scene.name} Copy`,
                      autoStartOnNewGame: false,
                    };
                    onUpdateLibrary((d) => ({ ...d, scenes: [...d.scenes, copy] }));
                  }}
                  className="rpg-btn p-1"
                >
                  <Copy size={11} />
                </button>
                <button
                  type="button"
                  title="Delete scene"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateLibrary((d) => ({
                      ...d,
                      scenes: d.scenes.filter((s) => s.id !== scene.id),
                    }));
                  }}
                  className="rpg-btn p-1"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>

          {activeScene && (
            <div className="pt-2 border-t border-[#4d3c2b]/60 flex flex-col gap-1.5">
              <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                Scene Name
                <input
                  type="text"
                  value={activeScene.name}
                  onChange={(e) => mutateScene(activeScene.id, (s) => ({ ...s, name: e.target.value }))}
                  className="rpg-well px-2 py-1 text-[11px] text-[#f5ebd1]"
                />
              </label>
              <div className="flex flex-wrap gap-3 text-[10px]">
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(activeScene.autoStartOnNewGame)}
                    onChange={(e) =>
                      mutateScene(activeScene.id, (s) => ({
                        ...s,
                        autoStartOnNewGame: e.target.checked,
                      }))
                    }
                  />
                  <span>Auto-start on New Game</span>
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeScene.skippable}
                    onChange={(e) =>
                      mutateScene(activeScene.id, (s) => ({ ...s, skippable: e.target.checked }))
                    }
                  />
                  <span>Skippable</span>
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeScene.letterbox}
                    onChange={(e) =>
                      mutateScene(activeScene.id, (s) => ({ ...s, letterbox: e.target.checked }))
                    }
                  />
                  <span>Letterbox</span>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                  Stage Backdrop
                  <select
                    value={activeScene.backgroundMode ?? 'live_map'}
                    onChange={(e) =>
                      mutateScene(activeScene.id, (s) => ({
                        ...s,
                        backgroundMode: e.target.value as 'live_map' | 'color' | 'sprite',
                      }))
                    }
                    className="rpg-well px-1.5 py-1 text-[10px] text-[#f5ebd1]"
                  >
                    <option value="live_map">Live World</option>
                    <option value="color">Solid Color</option>
                    <option value="sprite">Sprite</option>
                  </select>
                </label>
                {activeScene.backgroundMode === 'color' && (
                  <label className="flex flex-col gap-0.5 text-[10px] text-[#b9a282]">
                    Backdrop Color
                    <input
                      type="color"
                      value={activeScene.backgroundValue || '#1e2436'}
                      onChange={(e) =>
                        mutateScene(activeScene.id, (s) => ({ ...s, backgroundValue: e.target.value }))
                      }
                      className="w-full h-7 p-0 bg-transparent border border-[#4d3c2b] cursor-pointer"
                    />
                  </label>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* CAST / SPEAKERS TAB */}
      {activeTab === 'cast' && (
        <section className="rpg-panel p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#ffe9b3] inline-flex items-center gap-1">
              <UserRound size={12} />
              <span>Cast</span>
            </span>
            <button type="button" onClick={handleAddSpeaker} className="rpg-btn px-2 py-0.5 text-[10px]">
              + Speaker
            </button>
          </div>
          <div className="flex flex-col gap-2 divide-y divide-[#4d3c2b]/50">
            {library.speakers.map((spk) => (
              <div key={spk.id} className="pt-2 first:pt-0 flex flex-col gap-1.5">
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={spk.name}
                    onChange={(e) =>
                      onUpdateLibrary((d) => ({
                        ...d,
                        speakers: d.speakers.map((s) =>
                          s.id === spk.id ? { ...s, name: e.target.value } : s
                        ),
                      }))
                    }
                    className="rpg-well flex-1 min-w-0 px-1.5 py-1 text-[11px] text-[#f5ebd1]"
                  />
                  <input
                    type="color"
                    aria-label="Speaker accent color"
                    value={spk.accentColor ?? '#ffd859'}
                    onChange={(e) =>
                      onUpdateLibrary((d) => ({
                        ...d,
                        speakers: d.speakers.map((s) =>
                          s.id === spk.id ? { ...s, accentColor: e.target.value } : s
                        ),
                      }))
                    }
                    className="w-6 h-6 p-0 bg-transparent border border-[#4d3c2b] cursor-pointer"
                  />
                  <button
                    type="button"
                    title="Delete speaker"
                    onClick={() =>
                      onUpdateLibrary((d) => ({
                        ...d,
                        speakers: d.speakers.filter((s) => s.id !== spk.id),
                      }))
                    }
                    className="rpg-btn p-1"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <select
                    aria-label="Portrait sprite"
                    value={spk.portraitSpriteKey ?? ''}
                    onChange={(e) =>
                      onUpdateLibrary((d) => ({
                        ...d,
                        speakers: d.speakers.map((s) =>
                          s.id === spk.id
                            ? { ...s, portraitSpriteKey: e.target.value || undefined }
                            : s
                        ),
                      }))
                    }
                    className="rpg-well px-1 py-0.5 text-[10px] text-[#f5ebd1]"
                  >
                    <option value="">No sprite portrait</option>
                    {availableSprites.slice(0, 80).map((sp) => (
                      <option key={sp.key} value={sp.key}>
                        {sp.key}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Linked character rig"
                    value={spk.rigId ?? ''}
                    onChange={(e) =>
                      onUpdateLibrary((d) => ({
                        ...d,
                        speakers: d.speakers.map((s) =>
                          s.id === spk.id ? { ...s, rigId: e.target.value || undefined } : s
                        ),
                      }))
                    }
                    className="rpg-well px-1 py-0.5 text-[10px] text-[#f5ebd1]"
                  >
                    <option value="">Static portrait</option>
                    <option value="$player">Player Avatar</option>
                    {(characterConfig?.rigs ?? []).map((rig) => (
                      <option key={rig.id} value={rig.id}>
                        Rig: {rig.name}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  aria-label="Default expression"
                  placeholder="Default expr (neutral, happy...)"
                  value={spk.defaultExpression ?? ''}
                  onChange={(e) =>
                    onUpdateLibrary((d) => ({
                      ...d,
                      speakers: d.speakers.map((s) =>
                        s.id === spk.id
                          ? { ...s, defaultExpression: e.target.value || undefined }
                          : s
                      ),
                    }))
                  }
                  className="rpg-well px-1.5 py-0.5 text-[10px] text-[#f5ebd1]"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FLAGS TAB */}
      {activeTab === 'flags' && (
        <section className="rpg-panel p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#ffe9b3] inline-flex items-center gap-1">
              <Flag size={12} />
              <span>Story Flags</span>
            </span>
            <span className="text-[10px] text-[#b9a282] tabular-nums">{library.flags.length}</span>
          </div>
          <div className="flex items-center gap-1">
            <input
              type="text"
              placeholder="New flag name..."
              value={newFlagName}
              onChange={(e) => setNewFlagName(e.target.value)}
              className="rpg-well flex-1 min-w-0 px-2 py-1 text-[11px] text-[#f5ebd1]"
            />
            <button type="button" onClick={handleAddFlag} className="rpg-btn px-2 py-1 text-[10px]">
              Add
            </button>
          </div>
          <div className="flex flex-col divide-y divide-[#4d3c2b]/50">
            {library.flags.map((f) => (
              <div key={f.id} className="flex items-center gap-1.5 py-1.5">
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] truncate">{f.label}</div>
                  <div className="text-[9px] text-[#b9a282] truncate">{f.id}</div>
                </div>
                <input
                  type="text"
                  value={String(f.defaultValue)}
                  onChange={(e) =>
                    onUpdateLibrary((d) => ({
                      ...d,
                      flags: d.flags.map((item) =>
                        item.id === f.id
                          ? { ...item, defaultValue: parseFlagInput(e.target.value) }
                          : item
                      ),
                    }))
                  }
                  className="rpg-well w-16 px-1.5 py-0.5 text-[10px] text-right tabular-nums text-[#f5ebd1]"
                />
                <button
                  type="button"
                  title="Delete flag"
                  onClick={() =>
                    onUpdateLibrary((d) => ({
                      ...d,
                      flags: d.flags.filter((item) => item.id !== f.id),
                    }))
                  }
                  className="rpg-btn p-1"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
