import React from 'react';
import { Plus, Trash2 } from 'lucide-react';

/**
 * Splits a CSS value string by a single-character separator (' ' or ',')
 * while keeping parenthesized expressions (rgba(), hsla(), var(), calc())
 * and quoted strings intact.
 */
export function splitCssTopLevel(raw: string, sep: ' ' | ','): string[] {
  const tokens: string[] = [];
  let buf = '';
  let depth = 0;
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      buf += ch;
      if (ch === quote && raw[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === '(') {
      depth++;
      buf += ch;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      buf += ch;
      continue;
    }
    const isSep = sep === ' ' ? /\s/.test(ch) : ch === ',';
    if (isSep && depth === 0) {
      const trimmed = buf.trim();
      if (trimmed) tokens.push(trimmed);
      buf = '';
      continue;
    }
    buf += ch;
  }
  const tail = buf.trim();
  if (tail) tokens.push(tail);
  return tokens;
}

const LENGTH_UNITS = ['px', 'rem', 'em', '%', 'vw', 'vh'] as const;
const BORDER_STYLES = ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'none'] as const;

export function parseLengthToken(token: string, fallbackNum = 0, fallbackUnit = 'px'): { num: string; unit: string } {
  const t = token.trim();
  const m = t.match(/^(-?\d+(?:\.\d+)?)([a-z%]*)$/i);
  if (!m) return { num: String(fallbackNum), unit: fallbackUnit };
  return { num: m[1], unit: m[2] || (Number(m[1]) === 0 ? fallbackUnit : fallbackUnit) };
}

function formatLength(num: string, unit: string): string {
  const cleanNum = num.trim() === '' || num.trim() === '-' ? '0' : num.trim();
  return `${cleanNum}${unit || 'px'}`;
}

function isColorLikeToken(token: string): boolean {
  const t = token.trim().toLowerCase();
  if (!t) return false;
  if (t.startsWith('#') || t.startsWith('rgb') || t.startsWith('hsl') || t.startsWith('var(') || t.startsWith('color-mix(')) {
    return true;
  }
  return ['transparent', 'currentcolor', 'black', 'white', 'red', 'green', 'blue', 'gold', 'yellow', 'none'].includes(t);
}

function isLengthLikeToken(token: string): boolean {
  return /^-?\d+(?:\.\d+)?(px|rem|em|%|vw|vh)?$/i.test(token.trim());
}

export function extractSwatchHex(raw: string): string {
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const rgba = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgba) {
    const h = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
    return `#${h(Number(rgba[1]))}${h(Number(rgba[2]))}${h(Number(rgba[3]))}`;
  }
  return '#000000';
}

export type CompoundPropKind =
  | 'box-shadow'
  | 'text-shadow'
  | 'border'
  | 'quad'
  | 'pair'
  | null;

export function getCompoundPropKind(prop: string): CompoundPropKind {
  const p = prop.trim().toLowerCase();
  if (p === 'box-shadow') return 'box-shadow';
  if (p === 'text-shadow') return 'text-shadow';
  if (
    p === 'border' ||
    p === 'outline' ||
    p === 'border-top' ||
    p === 'border-right' ||
    p === 'border-bottom' ||
    p === 'border-left'
  ) {
    return 'border';
  }
  if (p === 'padding' || p === 'margin' || p === 'border-radius') return 'quad';
  if (p === 'gap' || p === 'background-size' || p === 'background-position') return 'pair';
  return null;
}

interface ParsedShadowLayer {
  inset: boolean;
  x: string;
  y: string;
  blur: string;
  spread: string;
  color: string;
}

export function parseShadowLayers(raw: string, isBoxShadow: boolean): ParsedShadowLayer[] {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'none') return [];
  const layerStrings = splitCssTopLevel(trimmed, ',');
  return layerStrings.map((layerStr) => {
    const parts = splitCssTopLevel(layerStr, ' ');
    let inset = false;
    const lengths: string[] = [];
    let color = 'rgba(0, 0, 0, 0.45)';
    for (const part of parts) {
      if (isBoxShadow && part.toLowerCase() === 'inset') {
        inset = true;
      } else if (isLengthLikeToken(part)) {
        lengths.push(part);
      } else if (isColorLikeToken(part)) {
        color = part;
      }
    }
    return {
      inset,
      x: lengths[0] ?? '0px',
      y: lengths[1] ?? '4px',
      blur: lengths[2] ?? '0px',
      spread: lengths[3] ?? '0px',
      color,
    };
  });
}

export function serializeShadowLayers(layers: ParsedShadowLayer[], isBoxShadow: boolean): string {
  if (layers.length === 0) return 'none';
  return layers
    .map((l) => {
      const parts: string[] = [];
      if (isBoxShadow && l.inset) parts.push('inset');
      parts.push(l.x || '0px', l.y || '0px', l.blur || '0px');
      if (isBoxShadow) parts.push(l.spread || '0px');
      parts.push(l.color || 'rgba(0, 0, 0, 0.45)');
      return parts.join(' ');
    })
    .join(', ');
}

function expandQuadValues(raw: string, fallback = '0px'): [string, string, string, string] {
  const trimmed = raw.trim();
  if (!trimmed) return [fallback, fallback, fallback, fallback];
  const parts = splitCssTopLevel(trimmed, ' ');
  if (parts.length === 1) return [parts[0], parts[0], parts[0], parts[0]];
  if (parts.length === 2) return [parts[0], parts[1], parts[0], parts[1]];
  if (parts.length === 3) return [parts[0], parts[1], parts[2], parts[1]];
  return [parts[0], parts[1], parts[2], parts[3]];
}

function compactQuadValues(vals: [string, string, string, string]): string {
  const [a, b, c, d] = vals;
  if (a === b && b === c && c === d) return a;
  if (a === c && b === d) return `${a} ${b}`;
  if (b === d) return `${a} ${b} ${c}`;
  return `${a} ${b} ${c} ${d}`;
}

function parsePairValues(raw: string, fallbackA = '0px', fallbackB?: string): [string, string] {
  const parts = splitCssTopLevel(raw.trim(), ' ');
  if (parts.length === 0) return [fallbackA, fallbackB ?? fallbackA];
  if (parts.length === 1) return [parts[0], fallbackB ?? parts[0]];
  return [parts[0], parts[1]];
}

function parseBorderValues(raw: string): { width: string; style: string; color: string } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'none') {
    return { width: '0px', style: 'none', color: 'transparent' };
  }
  const parts = splitCssTopLevel(trimmed, ' ');
  let width = '2px';
  let style = 'solid';
  let color = '#4d3c2b';
  for (const part of parts) {
    const low = part.toLowerCase();
    if ((BORDER_STYLES as readonly string[]).includes(low)) {
      style = low;
    } else if (isLengthLikeToken(part)) {
      width = part;
    } else if (isColorLikeToken(part)) {
      color = part;
    }
  }
  return { width, style, color };
}

const LengthInputCell: React.FC<{
  label: string;
  value: string;
  allowNegative?: boolean;
  onChange: (next: string) => void;
}> = ({ label, value, allowNegative = true, onChange }) => {
  const isKeyword = value.trim().length > 0 && !isLengthLikeToken(value);
  const parsed = parseLengthToken(value, 0, 'px');
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <span className="text-[7px] uppercase tracking-wider text-[#a89882]">{label}</span>
      {isKeyword ? (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="rpg-well w-full px-1 py-0.5 font-mono text-[9px] text-[#f5ebd1]"
        />
      ) : (
        <div className="flex items-center gap-0.5 min-w-0">
          <input
            type="number"
            step="1"
            min={allowNegative ? undefined : 0}
            value={parsed.num}
            onChange={(e) => onChange(formatLength(e.target.value, parsed.unit))}
            className="rpg-well min-w-0 flex-1 px-1 py-0.5 font-mono text-[9px] text-[#f5ebd1] tabular-nums"
          />
          <select
            aria-label={`${label} unit`}
            value={(LENGTH_UNITS as readonly string[]).includes(parsed.unit) ? parsed.unit : 'px'}
            onChange={(e) => onChange(formatLength(parsed.num, e.target.value))}
            className="rpg-well w-[34px] shrink-0 px-0.5 py-0.5 font-mono text-[8px] text-[#c5b593]"
          >
            {LENGTH_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};

const ColorTokenInput: React.FC<{
  label?: string;
  value: string;
  onChange: (next: string) => void;
}> = ({ label, value, onChange }) => (
  <div className="flex flex-col gap-0.5 min-w-0">
    {label && <span className="text-[7px] uppercase tracking-wider text-[#a89882]">{label}</span>}
    <div className="flex items-center gap-1 min-w-0">
      <input
        type="color"
        aria-label={label || 'Color'}
        value={extractSwatchHex(value)}
        onChange={(e) => onChange(e.target.value)}
        className="h-5 w-6 shrink-0 cursor-pointer rounded border border-[#4d3c2b] bg-transparent p-0"
      />
      <input
        type="text"
        value={value}
        placeholder="rgba(...) or #hex"
        onChange={(e) => onChange(e.target.value)}
        className="rpg-well min-w-0 flex-1 px-1.5 py-0.5 font-mono text-[9px] text-[#f5ebd1]"
      />
    </div>
  </div>
);

export interface CompoundCssEditorProps {
  prop: string;
  value: string;
  placeholder?: string;
  onChange: (nextValue: string) => void;
}

export const CompoundCssEditor: React.FC<CompoundCssEditorProps> = ({
  prop,
  value,
  placeholder,
  onChange,
}) => {
  const kind = getCompoundPropKind(prop);
  const propLower = prop.trim().toLowerCase();

  if (kind === 'box-shadow' || kind === 'text-shadow') {
    const isBox = kind === 'box-shadow';
    const layers = parseShadowLayers(value, isBox);
    const updateLayer = (idx: number, patch: Partial<ParsedShadowLayer>) => {
      const next = layers.map((l, i) => (i === idx ? { ...l, ...patch } : l));
      onChange(serializeShadowLayers(next, isBox));
    };
    const removeLayer = (idx: number) => {
      const next = layers.filter((_, i) => i !== idx);
      onChange(serializeShadowLayers(next, isBox));
    };
    const addLayer = () => {
      const next: ParsedShadowLayer[] = [
        ...layers,
        {
          inset: false,
          x: '0px',
          y: isBox ? '4px' : '2px',
          blur: isBox ? '8px' : '0px',
          spread: '0px',
          color: 'rgba(0, 0, 0, 0.45)',
        },
      ];
      onChange(serializeShadowLayers(next, isBox));
    };

    return (
      <div className="flex flex-col gap-1.5">
        {layers.length === 0 ? (
          <div className="flex items-center justify-between gap-2 rounded border border-[#4d3c2b]/60 bg-[#140e1a] px-2 py-1 text-[8px] text-[#a89882]">
            <span>none</span>
            <button
              type="button"
              onClick={addLayer}
              className="rpg-btn inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[8px]"
            >
              <Plus size={9} />
              <span>Layer</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {layers.map((layer, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-1.5 rounded border border-[#4d3c2b]/70 bg-[#140e1a] p-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[7px] uppercase tracking-wider text-[#fae39c]">
                    Layer {idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    {isBox && (
                      <label className="inline-flex cursor-pointer items-center gap-1 text-[8px] text-[#c5b593]">
                        <input
                          type="checkbox"
                          checked={layer.inset}
                          onChange={(e) => updateLayer(idx, { inset: e.target.checked })}
                          className="h-2.5 w-2.5 accent-[#d29d3f]"
                        />
                        <span>Inset</span>
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => removeLayer(idx)}
                      title="Remove shadow layer"
                      className="text-[#fca5a5] hover:text-white"
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                </div>
                <div className={`grid gap-1 ${isBox ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  <LengthInputCell
                    label="X"
                    value={layer.x}
                    onChange={(v) => updateLayer(idx, { x: v })}
                  />
                  <LengthInputCell
                    label="Y"
                    value={layer.y}
                    onChange={(v) => updateLayer(idx, { y: v })}
                  />
                  <LengthInputCell
                    label="Blur"
                    value={layer.blur}
                    allowNegative={false}
                    onChange={(v) => updateLayer(idx, { blur: v })}
                  />
                  {isBox && (
                    <LengthInputCell
                      label="Spread"
                      value={layer.spread}
                      onChange={(v) => updateLayer(idx, { spread: v })}
                    />
                  )}
                </div>
                <ColorTokenInput
                  label="Color"
                  value={layer.color}
                  onChange={(v) => updateLayer(idx, { color: v })}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={addLayer}
              className="rpg-btn inline-flex items-center justify-center gap-1 py-0.5 text-[8px]"
            >
              <Plus size={9} />
              <span>Add Layer</span>
            </button>
          </div>
        )}
        <input
          type="text"
          value={value}
          placeholder={placeholder ?? (isBox ? '0px 4px 0px 0px rgba(0,0,0,0.4)' : '0px 2px 0px #000')}
          onChange={(e) => onChange(e.target.value)}
          className="rpg-well w-full px-1.5 py-0.5 font-mono text-[8px] text-[#a89882]"
          title="Raw CSS value"
        />
      </div>
    );
  }

  if (kind === 'border') {
    const parsed = parseBorderValues(value);
    const update = (patch: Partial<typeof parsed>) => {
      const next = { ...parsed, ...patch };
      if (next.style === 'none') {
        onChange('none');
      } else {
        onChange(`${next.width || '0px'} ${next.style} ${next.color || '#4d3c2b'}`);
      }
    };
    return (
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-1">
          <LengthInputCell
            label="Width"
            value={parsed.width}
            allowNegative={false}
            onChange={(w) => update({ width: w, style: parsed.style === 'none' ? 'solid' : parsed.style })}
          />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[7px] uppercase tracking-wider text-[#a89882]">Style</span>
            <select
              value={parsed.style}
              onChange={(e) => update({ style: e.target.value })}
              className="rpg-well w-full px-1 py-0.5 font-mono text-[9px] text-[#f5ebd1]"
            >
              {BORDER_STYLES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>
        <ColorTokenInput
          label="Color"
          value={parsed.color}
          onChange={(c) => update({ color: c, style: parsed.style === 'none' ? 'solid' : parsed.style })}
        />
        <input
          type="text"
          value={value}
          placeholder={placeholder ?? '2px solid #4d3c2b'}
          onChange={(e) => onChange(e.target.value)}
          className="rpg-well w-full px-1.5 py-0.5 font-mono text-[8px] text-[#a89882]"
          title="Raw CSS value"
        />
      </div>
    );
  }

  if (kind === 'quad') {
    const labels =
      propLower === 'border-radius'
        ? (['TL', 'TR', 'BR', 'BL'] as const)
        : (['Top', 'Right', 'Bottom', 'Left'] as const);
    const quad = expandQuadValues(value, '0px');
    const updateIdx = (i: number, v: string) => {
      const next: [string, string, string, string] = [...quad];
      next[i] = v;
      onChange(compactQuadValues(next));
    };
    return (
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-1">
          {labels.map((lbl, i) => (
            <LengthInputCell
              key={lbl}
              label={lbl}
              value={quad[i]}
              allowNegative={propLower === 'margin'}
              onChange={(v) => updateIdx(i, v)}
            />
          ))}
        </div>
        <input
          type="text"
          value={value}
          placeholder={placeholder ?? '0px'}
          onChange={(e) => onChange(e.target.value)}
          className="rpg-well w-full px-1.5 py-0.5 font-mono text-[8px] text-[#a89882]"
          title="Raw CSS value"
        />
      </div>
    );
  }

  if (kind === 'pair') {
    const labels =
      propLower === 'gap'
        ? (['Row', 'Col'] as const)
        : (['X', 'Y'] as const);
    const [a, b] = parsePairValues(value, '0px');
    const updatePair = (na: string, nb: string) => {
      onChange(na === nb ? na : `${na} ${nb}`);
    };
    return (
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-1">
          <LengthInputCell
            label={labels[0]}
            value={a}
            allowNegative={propLower === 'background-position'}
            onChange={(na) => updatePair(na, b)}
          />
          <LengthInputCell
            label={labels[1]}
            value={b}
            allowNegative={propLower === 'background-position'}
            onChange={(nb) => updatePair(a, nb)}
          />
        </div>
        <input
          type="text"
          value={value}
          placeholder={placeholder ?? '0px'}
          onChange={(e) => onChange(e.target.value)}
          className="rpg-well w-full px-1.5 py-0.5 font-mono text-[8px] text-[#a89882]"
          title="Raw CSS value"
        />
      </div>
    );
  }

  return (
    <input
      type="text"
      value={value}
      placeholder={placeholder ?? 'value'}
      onChange={(e) => onChange(e.target.value)}
      className="rpg-well w-full px-1.5 py-0.5 font-mono text-[9px] text-[#f5ebd1]"
    />
  );
};
