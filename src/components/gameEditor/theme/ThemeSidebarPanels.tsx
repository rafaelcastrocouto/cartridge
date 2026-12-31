import React, { useEffect, useRef, useState } from 'react';
import { css } from '@codemirror/lang-css';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorState } from '@codemirror/state';
import { basicSetup, EditorView } from 'codemirror';
import { Link2, Plus, RotateCcw, Trash2, Unlink2 } from 'lucide-react';
import {
  PIXEL_FONT_BY_ID,
  PIXEL_FONT_CATALOG,
  THEME_ELEMENT_BY_ID,
  THEME_ELEMENT_TARGETS,
  THEME_PRESET_LIST,
  THEME_PRESETS,
  resolveThemeToken,
  type GameThemeConfig,
  type GameThemeDeclarationOverride,
  type GameThemeFontRoleConfig,
  type PixelFontId,
  type ThemeElementTarget,
  type ThemeFontRole,
  type ThemePresetId,
} from '../../../app/gameTheme';
import { CompoundCssEditor, getCompoundPropKind } from './CompoundCssEditor';
import { restoreElementScroll, setSavedScroll } from '../shared/usePersistedScroll';

export type ThemeSubTab = 'studio' | 'badges';
export type ThemeInspectorTab = 'styles' | 'css';

const ROLE_LABELS: Array<{ role: ThemeFontRole; label: string }> = [
  { role: 'body', label: 'Body / UI' },
  { role: 'title', label: 'Title' },
  { role: 'numeric', label: 'Numeric' },
];

function extractHexForColorInput(raw: string): string {
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const rgbaMatch = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbaMatch) {
    const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
    return `#${toHex(Number(rgbaMatch[1]))}${toHex(Number(rgbaMatch[2]))}${toHex(Number(rgbaMatch[3]))}`;
  }
  return '#403044';
}

function parseNumericLength(raw: string, fallback: number): number {
  const m = raw.trim().match(/^-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : fallback;
}

const CSS_PROP_RE = /^(--[a-zA-Z0-9-_]+|[a-zA-Z][a-zA-Z0-9-]*)$/;

function formatElementCssBlock(config: GameThemeConfig, target: ThemeElementTarget): string {
  const selector = target.selector || ':scope';
  const overrides = config.elementRules[target.id] ?? {};
  const seen = new Set<string>();
  const lines: string[] = [];

  for (const spec of target.suggestedProps) {
    seen.add(spec.prop);
    const ov = overrides[spec.prop];
    if (ov) {
      lines.push(ov.enabled ? `  ${spec.prop}: ${ov.value};` : `  /* ${spec.prop}: ${ov.value}; */`);
    } else if (spec.tokenKey) {
      const baseValue = resolveThemeToken(config, spec.tokenKey);
      if (baseValue) {
        lines.push(`  ${spec.prop}: ${baseValue};`);
      }
    }
  }

  for (const [prop, ov] of Object.entries(overrides)) {
    if (seen.has(prop)) continue;
    lines.push(ov.enabled ? `  ${prop}: ${ov.value};` : `  /* ${prop}: ${ov.value}; */`);
  }

  return `${selector} {\n${lines.join('\n')}\n}`;
}

function parseElementCssDeclarations(
  rawCss: string
): Record<string, GameThemeDeclarationOverride> {
  const openIdx = rawCss.indexOf('{');
  const closeIdx = rawCss.lastIndexOf('}');
  const body =
    openIdx >= 0 && closeIdx > openIdx
      ? rawCss.slice(openIdx + 1, closeIdx)
      : rawCss;

  const result: Record<string, GameThemeDeclarationOverride> = {};

  // Walk body extracting commented declarations `/* prop: val; */` as disabled
  // and live declarations `prop: val;` as enabled.
  const tokenRe = /\/\*([\s\S]*?)\*\/|([^;]+)/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(body)) !== null) {
    const isComment = match[1] !== undefined;
    const chunk = (isComment ? match[1] : match[2]).trim();
    if (!chunk) continue;

    if (isComment) {
      const cleaned = chunk.replace(/;+\s*$/, '').trim();
      const colonIdx = cleaned.indexOf(':');
      if (colonIdx <= 0) continue;
      const prop = cleaned.slice(0, colonIdx).trim().toLowerCase();
      const value = cleaned.slice(colonIdx + 1).trim();
      if (CSS_PROP_RE.test(prop) && value) {
        result[prop] = { value, enabled: false };
      }
      continue;
    }

    const colonIdx = chunk.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = chunk.slice(0, colonIdx).trim().toLowerCase();
    const value = chunk.slice(colonIdx + 1).trim();
    if (CSS_PROP_RE.test(prop) && value) {
      result[prop] = { value, enabled: true };
    }
  }

  return result;
}

const CssCodeEditor: React.FC<{
  value: string;
  scrollKey: string;
  height?: string;
  onChange: (next: string) => void;
}> = ({ value, scrollKey, height = '240px', onChange }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const syncingRef = useRef(false);
  const restoringRef = useRef(false);
  const cancelRestoreRef = useRef<(() => void) | null>(null);
  const scrollKeyRef = useRef(scrollKey);
  scrollKeyRef.current = scrollKey;

  useEffect(() => {
    if (!containerRef.current) return;
    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        css(),
        oneDark,
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !syncingRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          '&': { fontSize: '11px', height, backgroundColor: '#140e1a' },
          '.cm-scroller': { overflow: 'auto', fontFamily: 'ui-monospace, monospace' },
          '.cm-content': { padding: '6px 0' },
        }),
      ],
    });
    const view = new EditorView({ state, parent: containerRef.current });
    viewRef.current = view;

    const scroller = view.scrollDOM;
    const handleScroll = () => {
      if (restoringRef.current || !scroller.isConnected) return;
      setSavedScroll(`theme-css::${scrollKeyRef.current}`, scroller.scrollTop, scroller.scrollLeft);
    };
    scroller.addEventListener('scroll', handleScroll, { passive: true });

    cancelRestoreRef.current?.();
    cancelRestoreRef.current = restoreElementScroll(
      scroller,
      `theme-css::${scrollKeyRef.current}`,
      (flag) => {
        restoringRef.current = flag;
      }
    );

    return () => {
      cancelRestoreRef.current?.();
      cancelRestoreRef.current = null;
      scroller.removeEventListener('scroll', handleScroll);
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    cancelRestoreRef.current?.();
    cancelRestoreRef.current = restoreElementScroll(
      view.scrollDOM,
      `theme-css::${scrollKey}`,
      (flag) => {
        restoringRef.current = flag;
      }
    );
    return () => {
      cancelRestoreRef.current?.();
      cancelRestoreRef.current = null;
    };
  }, [scrollKey]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      const prevTop = view.scrollDOM.scrollTop;
      const prevLeft = view.scrollDOM.scrollLeft;
      const prevHead = Math.min(view.state.selection.main.head, value.length);
      syncingRef.current = true;
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
        selection: { anchor: prevHead },
      });
      syncingRef.current = false;
      requestAnimationFrame(() => {
        if (viewRef.current) {
          viewRef.current.scrollDOM.scrollTop = prevTop;
          viewRef.current.scrollDOM.scrollLeft = prevLeft;
        }
      });
    }
  }, [value]);

  return (
    <div
      ref={containerRef}
      className="w-full overflow-hidden rounded border border-[#4d3c2b]"
    />
  );
};

export interface ThemeSubTabBarProps {
  subTab: ThemeSubTab;
  onChangeSubTab: (tab: ThemeSubTab) => void;
  badgesCount: number;
}

export const ThemeSubTabBar: React.FC<ThemeSubTabBarProps> = ({
  subTab,
  onChangeSubTab,
  badgesCount,
}) => (
  <div
    className="grid grid-cols-2 gap-2"
    data-gamepad-scope="theme-subtabs"
  >
    <button
      type="button"
      data-gamepad-focusable="true"
      aria-pressed={subTab === 'studio'}
      onClick={() => onChangeSubTab('studio')}
      className={`rpg-btn py-1.5 px-2 text-[9px] whitespace-nowrap ${
        subTab === 'studio' ? 'rpg-btn-active' : ''
      }`}
    >
      Theme Studio
    </button>
    <button
      type="button"
      data-gamepad-focusable="true"
      aria-pressed={subTab === 'badges'}
      onClick={() => onChangeSubTab('badges')}
      className={`rpg-btn py-1.5 px-2 text-[9px] whitespace-nowrap ${
        subTab === 'badges' ? 'rpg-btn-active' : ''
      }`}
    >
      HUD Icons ({badgesCount})
    </button>
  </div>
);

export interface ThemeInspectorPanelProps {
  config: GameThemeConfig;
  selectedElementId: string;
  inspectorTab: ThemeInspectorTab;
  onSelectElement: (elementId: string) => void;
  onChangeInspectorTab: (tab: ThemeInspectorTab) => void;
  onSetElementProp: (elementId: string, prop: string, value: string, enabled?: boolean) => void;
  onReplaceElementRules?: (
    elementId: string,
    rules: Record<string, GameThemeDeclarationOverride>
  ) => void;
  onToggleElementProp: (elementId: string, prop: string) => void;
  onRemoveElementProp: (elementId: string, prop: string) => void;
  onResetElement: (elementId: string) => void;
  onSetCustomCss: (cssText: string) => void;
}

export const ThemeInspectorPanel: React.FC<ThemeInspectorPanelProps> = ({
  config,
  selectedElementId,
  inspectorTab,
  onSelectElement,
  onChangeInspectorTab,
  onSetElementProp,
  onReplaceElementRules,
  onToggleElementProp,
  onRemoveElementProp,
  onResetElement,
  onSetCustomCss,
}) => {
  const [newPropName, setNewPropName] = useState('');
  const [newPropVal, setNewPropVal] = useState('');
  const [showGlobalCss, setShowGlobalCss] = useState(false);

  const target = THEME_ELEMENT_BY_ID[selectedElementId] ?? THEME_ELEMENT_TARGETS[0];
  const elementOverrides = config.elementRules[target.id] ?? {};
  const overrideKeys = Object.keys(elementOverrides);
  const suggestedSet = new Set(target.suggestedProps.map((s) => s.prop));
  const extraCustomKeys = overrideKeys.filter((k) => !suggestedSet.has(k));

  const generatedElementCss = formatElementCssBlock(config, target);
  const [elementCssDraft, setElementCssDraft] = useState(generatedElementCss);
  const editingCssLocallyRef = useRef(false);
  const lastTargetIdRef = useRef(target.id);

  // Sync draft automatically whenever selected element, preset, fonts, or Styles tab values change
  useEffect(() => {
    if (lastTargetIdRef.current !== target.id) {
      lastTargetIdRef.current = target.id;
      editingCssLocallyRef.current = false;
      setElementCssDraft(generatedElementCss);
      return;
    }
    if (editingCssLocallyRef.current) {
      editingCssLocallyRef.current = false;
      return;
    }
    setElementCssDraft(generatedElementCss);
  }, [target.id, generatedElementCss]);

  const handleElementCssChange = (nextText: string) => {
    setElementCssDraft(nextText);
    const parsed = parseElementCssDeclarations(nextText);
    const baseByProp = new Map<string, string>();
    for (const spec of target.suggestedProps) {
      if (spec.tokenKey) {
        baseByProp.set(spec.prop, resolveThemeToken(config, spec.tokenKey));
      }
    }

    const nextRules: Record<string, GameThemeDeclarationOverride> = {};
    for (const [prop, decl] of Object.entries(parsed)) {
      const baseVal = baseByProp.get(prop);
      const hadOverride = Boolean(elementOverrides[prop]);
      if (!decl.enabled || hadOverride || baseVal === undefined || decl.value !== baseVal) {
        nextRules[prop] = decl;
      }
    }

    editingCssLocallyRef.current = true;
    if (onReplaceElementRules) {
      onReplaceElementRules(target.id, nextRules);
    } else {
      for (const [prop, decl] of Object.entries(nextRules)) {
        const cur = elementOverrides[prop];
        if (!cur || cur.value !== decl.value || cur.enabled !== decl.enabled) {
          onSetElementProp(target.id, prop, decl.value, decl.enabled);
        }
      }
      for (const oldProp of Object.keys(elementOverrides)) {
        if (!nextRules[oldProp]) {
          onRemoveElementProp(target.id, oldProp);
        }
      }
    }
  };

  const handleAddCustomProp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanProp = newPropName.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    const cleanVal = newPropVal.trim();
    if (!cleanProp || !cleanVal) return;
    onSetElementProp(target.id, cleanProp, cleanVal, true);
    setNewPropName('');
    setNewPropVal('');
  };

  const handleInsertSelectorSnippet = () => {
    const sel = target.selector || ':scope';
    const snippet = `\n${sel} {\n  \n}\n`;
    onSetCustomCss((config.customCss ? `${config.customCss.trimEnd()}\n` : '') + snippet.trimStart());
    setShowGlobalCss(true);
  };

  return (
    <div
      className="flex flex-col gap-2"
      data-gamepad-scope="theme-inspector"
    >
      {/* Inspector Sub-Tabs: Styles vs CSS */}
      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          data-gamepad-focusable="true"
          aria-pressed={inspectorTab === 'styles'}
          onClick={() => onChangeInspectorTab('styles')}
          className={`rpg-btn py-1 text-[9px] whitespace-nowrap ${
            inspectorTab === 'styles' ? 'rpg-btn-active' : ''
          }`}
        >
          Styles
        </button>
        <button
          type="button"
          data-gamepad-focusable="true"
          aria-pressed={inspectorTab === 'css'}
          onClick={() => onChangeInspectorTab('css')}
          className={`rpg-btn py-1 text-[9px] whitespace-nowrap ${
            inspectorTab === 'css' ? 'rpg-btn-active' : ''
          }`}
        >
          CSS Editor
        </button>
      </div>

      {/* Element Selector */}
      <div className="flex items-center gap-1.5">
        <select
          aria-label="Inspect UI element"
          value={target.id}
          onChange={(e) => onSelectElement(e.target.value)}
          className="rpg-well min-w-0 flex-1 px-2 py-1 text-[10px] text-[#f5ebd1]"
        >
          {THEME_ELEMENT_TARGETS.map((el) => (
            <option key={el.id} value={el.id}>
              {el.label}
              {el.selector ? ` (${el.selector})` : ''}
            </option>
          ))}
        </select>
        {overrideKeys.length > 0 && inspectorTab === 'styles' && (
          <button
            type="button"
            title="Reset overrides for this element"
            onClick={() => onResetElement(target.id)}
            className="rpg-btn inline-flex h-7 w-7 shrink-0 items-center justify-center p-0 text-[#fca5a5]"
          >
            <RotateCcw size={12} />
          </button>
        )}
      </div>

      <p className="m-0 text-[9px] leading-snug text-[#a89882]">
        {target.description}
      </p>

      {inspectorTab === 'styles' ? (
        <div className="flex flex-col gap-2">
          {/* Suggested DevTools Property Rows */}
          <div className="flex flex-col divide-y divide-[#4d3c2b]/50 rounded border border-[#4d3c2b] bg-[#18111d]">
            {target.suggestedProps.map((spec) => {
              const ov = elementOverrides[spec.prop];
              const baseValue = spec.tokenKey
                ? resolveThemeToken(config, spec.tokenKey)
                : '';
              const displayValue = ov ? ov.value : baseValue;
              const isOverridden = Boolean(ov);
              const isEnabled = ov ? ov.enabled : true;

              return (
                <div
                  key={spec.prop}
                  className={`flex flex-col gap-1 px-2 py-1.5 ${
                    isOverridden && !isEnabled ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {isOverridden && (
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={() => onToggleElementProp(target.id, spec.prop)}
                          aria-label={`Toggle ${spec.prop}`}
                          className="h-3 w-3 shrink-0 accent-[#d29d3f]"
                        />
                      )}
                      <span
                        className={`truncate font-mono text-[9px] ${
                          isOverridden ? 'text-[#fae39c]' : 'text-[#c7baaa]'
                        }`}
                      >
                        {spec.prop}
                      </span>
                    </div>
                    {isOverridden && (
                      <button
                        type="button"
                        aria-label={`Reset ${spec.prop}`}
                        title="Remove override"
                        onClick={() => onRemoveElementProp(target.id, spec.prop)}
                        className="text-[10px] text-[#fca5a5] hover:text-white"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {spec.kind === 'color' ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={extractHexForColorInput(displayValue)}
                        onChange={(e) => onSetElementProp(target.id, spec.prop, e.target.value, true)}
                        className="h-6 w-7 shrink-0 cursor-pointer rounded border border-[#4d3c2b] bg-transparent p-0"
                      />
                      <input
                        type="text"
                        value={displayValue}
                        placeholder="rgba(...) or #hex"
                        onChange={(e) => onSetElementProp(target.id, spec.prop, e.target.value, true)}
                        className="rpg-well min-w-0 flex-1 px-1.5 py-0.5 font-mono text-[9px] text-[#f5ebd1]"
                      />
                    </div>
                  ) : spec.kind === 'length' ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={spec.min ?? 0}
                        max={Math.min(spec.max ?? 48, 64)}
                        step={spec.step ?? 1}
                        value={Math.min(
                          spec.max ?? 64,
                          Math.max(spec.min ?? 0, parseNumericLength(displayValue, spec.min ?? 0))
                        )}
                        onChange={(e) =>
                          onSetElementProp(
                            target.id,
                            spec.prop,
                            `${e.target.value}${spec.unit ?? 'px'}`,
                            true
                          )
                        }
                        className="min-w-0 flex-1 accent-[#d29d3f]"
                      />
                      <input
                        type="text"
                        value={displayValue}
                        placeholder={`0${spec.unit ?? 'px'}`}
                        onChange={(e) => onSetElementProp(target.id, spec.prop, e.target.value, true)}
                        className="rpg-well w-14 shrink-0 px-1 py-0.5 text-center font-mono text-[9px] text-[#f5ebd1] tabular-nums"
                      />
                    </div>
                  ) : spec.kind === 'number' ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={spec.min ?? 0}
                        max={spec.max ?? 2}
                        step={spec.step ?? 0.05}
                        value={parseNumericLength(displayValue, 1)}
                        onChange={(e) =>
                          onSetElementProp(target.id, spec.prop, e.target.value, true)
                        }
                        className="min-w-0 flex-1 accent-[#d29d3f]"
                      />
                      <span className="w-10 shrink-0 text-right font-mono text-[9px] text-[#ffe9b3] tabular-nums">
                        {displayValue || '1'}
                      </span>
                    </div>
                  ) : spec.kind === 'fontWeight' ? (
                    <select
                      value={displayValue || '400'}
                      onChange={(e) => onSetElementProp(target.id, spec.prop, e.target.value, true)}
                      className="rpg-well w-full px-1.5 py-0.5 font-mono text-[9px] text-[#f5ebd1]"
                    >
                      {[400, 500, 600, 700, 800, 900].map((w) => (
                        <option key={w} value={String(w)}>
                          {w}
                        </option>
                      ))}
                    </select>
                  ) : getCompoundPropKind(spec.prop) ? (
                    <CompoundCssEditor
                      prop={spec.prop}
                      value={displayValue}
                      placeholder={spec.placeholder}
                      onChange={(next) => onSetElementProp(target.id, spec.prop, next, true)}
                    />
                  ) : (
                    <input
                      type="text"
                      value={displayValue}
                      placeholder={spec.placeholder ?? 'value'}
                      onChange={(e) => onSetElementProp(target.id, spec.prop, e.target.value, true)}
                      className="rpg-well w-full px-1.5 py-0.5 font-mono text-[9px] text-[#f5ebd1]"
                    />
                  )}
                </div>
              );
            })}

            {/* Extra User-Added Custom Declarations */}
            {extraCustomKeys.map((prop) => {
              const ov = elementOverrides[prop];
              const isCompound = Boolean(getCompoundPropKind(prop));
              return (
                <div
                  key={prop}
                  className={`flex flex-col gap-1 px-2 py-1.5 ${
                    !ov.enabled ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={ov.enabled}
                      onChange={() => onToggleElementProp(target.id, prop)}
                      className="h-3 w-3 shrink-0 accent-[#d29d3f]"
                    />
                    <span className="min-w-0 flex-1 truncate font-mono text-[9px] text-[#7dd3fc]">
                      {prop}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveElementProp(target.id, prop)}
                      className="text-[#fca5a5] hover:text-white"
                      title="Delete rule"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                  {isCompound ? (
                    <CompoundCssEditor
                      prop={prop}
                      value={ov.value}
                      onChange={(next) => onSetElementProp(target.id, prop, next, true)}
                    />
                  ) : (
                    <input
                      type="text"
                      value={ov.value}
                      onChange={(e) => onSetElementProp(target.id, prop, e.target.value, true)}
                      className="rpg-well w-full px-1.5 py-0.5 font-mono text-[9px] text-[#f5ebd1]"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Custom Property Form */}
          <form onSubmit={handleAddCustomProp} className="flex flex-col gap-1">
            <span className="text-[9px] text-[#a89882]">Add CSS Declaration</span>
            <div className="flex items-center gap-1">
              <input
                type="text"
                placeholder="property"
                value={newPropName}
                onChange={(e) => setNewPropName(e.target.value)}
                className="rpg-well w-[42%] px-1.5 py-1 font-mono text-[9px] text-[#f5ebd1]"
              />
              <input
                type="text"
                placeholder="value"
                value={newPropVal}
                onChange={(e) => setNewPropVal(e.target.value)}
                className="rpg-well min-w-0 flex-1 px-1.5 py-1 font-mono text-[9px] text-[#f5ebd1]"
              />
              <button
                type="submit"
                title="Add CSS declaration"
                className="rpg-btn inline-flex h-7 w-7 shrink-0 items-center justify-center p-0"
              >
                <Plus size={12} />
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[9px] text-[#fae39c]">
              {target.selector || ':scope'}
            </span>
            <button
              type="button"
              onClick={() => setElementCssDraft(generatedElementCss)}
              title="Reformat CSS from current Styles"
              className="rpg-btn px-1.5 py-0.5 text-[8px] whitespace-nowrap"
            >
              Sync
            </button>
          </div>
          <CssCodeEditor
            value={elementCssDraft}
            scrollKey={`el-${target.id}`}
            onChange={handleElementCssChange}
          />
          <p className="m-0 text-[8px] leading-snug text-[#a89882]">
            Live-synced with Styles inputs. Edit or comment out declarations above to update the theme immediately.
          </p>

          <div className="border-t border-[#4d3c2b]/60 pt-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={showGlobalCss}
                onClick={() => setShowGlobalCss((v) => !v)}
                className="text-[9px] text-[#c5b593] hover:text-[#ffe9b3] text-left"
              >
                {showGlobalCss ? '▾' : '▸'} Global Custom CSS{config.customCss.trim() ? ' •' : ''}
              </button>
              <button
                type="button"
                onClick={handleInsertSelectorSnippet}
                className="rpg-btn px-2 py-0.5 text-[8px] whitespace-nowrap"
              >
                + {target.selector || 'Root'}
              </button>
            </div>
            {showGlobalCss && (
              <CssCodeEditor
                value={config.customCss}
                scrollKey="global-custom"
                height="160px"
                onChange={onSetCustomCss}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export interface ThemePresetsAndFontsPanelProps {
  config: GameThemeConfig;
  onChangePreset: (preset: ThemePresetId) => void;
  onToggleSyncRoles: () => void;
  onUpdateFontRole: (role: ThemeFontRole, next: GameThemeFontRoleConfig) => void;
}

export const ThemePresetsAndFontsPanel: React.FC<ThemePresetsAndFontsPanelProps> = ({
  config,
  onChangePreset,
  onToggleSyncRoles,
  onUpdateFontRole,
}) => {
  const [activeFontRole, setActiveFontRole] = useState<ThemeFontRole>('body');
  const shownRole: ThemeFontRole = config.fonts.syncRoles ? 'body' : activeFontRole;
  const roleCfg = config.fonts[shownRole];
  const fontMeta = PIXEL_FONT_BY_ID[roleCfg.familyId] ?? PIXEL_FONT_CATALOG[0];

  const handleSelectFamily = (familyId: PixelFontId) => {
    const nextMeta = PIXEL_FONT_BY_ID[familyId];
    const nextAxes: Record<string, number> = {};
    if (nextMeta?.isVariable) {
      for (const ax of nextMeta.axes) {
        nextAxes[ax.tag] = ax.default;
      }
    }
    onUpdateFontRole(shownRole, {
      familyId,
      weight: nextMeta?.staticWeights?.[0] ?? 400,
      ...(Object.keys(nextAxes).length > 0 ? { axes: nextAxes } : {}),
    });
  };

  const handleAxisChange = (tag: string, value: number) => {
    onUpdateFontRole(shownRole, {
      ...roleCfg,
      axes: {
        ...(roleCfg.axes ?? {}),
        [tag]: value,
      },
    });
  };

  return (
    <div
      className="flex flex-col gap-3"
      data-gamepad-scope="theme-presets-fonts"
    >
      {/* 3 Preset Themes */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[9px] uppercase tracking-wider text-[#c5b593]">
          Presets
        </span>
        <div className="flex flex-col gap-1">
          {THEME_PRESET_LIST.map((preset) => {
            const active = config.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-gamepad-focusable="true"
                aria-pressed={active}
                onClick={() => onChangePreset(preset.id)}
                className={`rpg-btn flex w-full flex-col gap-1 px-2 py-1.5 text-left ${
                  active ? 'rpg-btn-active' : ''
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-[10px] font-bold">{preset.label}</span>
                  <span className="inline-flex items-center overflow-hidden rounded-[2px] border border-black/40">
                    {preset.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="block h-2.5 w-3"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                </div>
                <span className="text-[8px] font-normal leading-snug text-[#c7baaa]">
                  {preset.summary}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Offline Local Pixel Fonts & Variable Axes */}
      <div className="flex flex-col gap-2 border-t border-[#4d3c2b]/60 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[9px] uppercase tracking-wider text-[#c5b593]">
            Pixel Fonts (Offline)
          </span>
          <button
            type="button"
            onClick={onToggleSyncRoles}
            title="Use the same font across Body, Title, and Numeric roles"
            className={`rpg-btn inline-flex items-center gap-1 px-1.5 py-0.5 text-[8px] whitespace-nowrap ${
              config.fonts.syncRoles ? 'rpg-btn-active' : ''
            }`}
          >
            {config.fonts.syncRoles ? <Link2 size={10} /> : <Unlink2 size={10} />}
            <span>{config.fonts.syncRoles ? 'Synced' : 'Per Role'}</span>
          </button>
        </div>

        {!config.fonts.syncRoles && (
          <div className="grid grid-cols-3 gap-1">
            {ROLE_LABELS.map(({ role, label }) => (
              <button
                key={role}
                type="button"
                aria-pressed={activeFontRole === role}
                onClick={() => setActiveFontRole(role)}
                className={`rpg-btn px-1 py-1 text-[8px] truncate ${
                  activeFontRole === role ? 'rpg-btn-active' : ''
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <select
          aria-label="Select local pixel font"
          value={roleCfg.familyId}
          onChange={(e) => handleSelectFamily(e.target.value as PixelFontId)}
          className="rpg-well w-full px-2 py-1 text-[10px] text-[#f5ebd1]"
        >
          {PIXEL_FONT_CATALOG.map((font) => (
            <option key={font.id} value={font.id}>
              {font.label}
              {font.isVariable ? ' (Var)' : ''}
            </option>
          ))}
        </select>

        {fontMeta.note && (
          <p className="m-0 text-[8px] leading-snug text-[#a89882]">
            {fontMeta.note}
          </p>
        )}

        {/* Static Multi-Weight Cut Selector (e.g. Silkscreen 400 / 700) */}
        {!fontMeta.isVariable && fontMeta.staticWeights && fontMeta.staticWeights.length > 1 && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] text-[#c7baaa]">Cut Weight</span>
            <div className="flex items-center gap-1">
              {fontMeta.staticWeights.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onUpdateFontRole(shownRole, { ...roleCfg, weight: w })}
                  className={`rpg-btn px-2 py-0.5 text-[8px] tabular-nums ${
                    (roleCfg.weight ?? 400) === w ? 'rpg-btn-active' : ''
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Real Variable Font Axis Sliders */}
        {fontMeta.isVariable && fontMeta.axes.length > 0 && (
          <div className="flex flex-col gap-2 rounded border border-[#4d3c2b] bg-[#18111d] p-2">
            <div className="flex items-center justify-between">
              <span className="text-[8px] uppercase tracking-wider text-[#fae39c]">
                Variable Axes
              </span>
              <button
                type="button"
                onClick={() => handleSelectFamily(fontMeta.id)}
                className="text-[8px] text-[#a89882] hover:text-[#ffe9b3]"
              >
                Reset
              </button>
            </div>
            {fontMeta.axes.map((axis) => {
              const current = roleCfg.axes?.[axis.tag] ?? axis.default;
              return (
                <div key={axis.tag} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 text-[9px]">
                    <span className="text-[#c7baaa]">
                      {axis.label} <span className="font-mono text-[#7dd3fc]">{axis.tag}</span>
                    </span>
                    <span className="font-mono text-[#ffe9b3] tabular-nums">{current}</span>
                  </div>
                  <input
                    type="range"
                    min={axis.min}
                    max={axis.max}
                    step={axis.step}
                    value={current}
                    onChange={(e) => handleAxisChange(axis.tag, Number(e.target.value))}
                    className="w-full accent-[#d29d3f]"
                  />
                  {axis.presets && axis.presets.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {axis.presets.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => handleAxisChange(axis.tag, p.value)}
                          className={`rpg-btn px-1.5 py-0.5 text-[7px] ${
                            Math.abs(current - p.value) < 0.01 ? 'rpg-btn-active' : ''
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-0.5 text-[8px] text-[#8d7d6a]">
          Active preset default: {THEME_PRESETS[config.preset].label}
        </div>
      </div>
    </div>
  );
};
