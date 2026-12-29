import type {
  GameHudBadgesConfig,
  HeroEntity,
  HeroStatusBadge,
  HudBadgeCondition,
  HudBadgeRule,
  HudBadgeSourceField,
  HudPassiveRule,
} from './types';

export interface HudBadgeFieldMeta {
  value: HudBadgeSourceField;
  label: string;
  unitHint: string;
  defaultCondition: HudBadgeCondition;
  defaultValue: number;
}

export const HUD_BADGE_SOURCE_FIELDS: HudBadgeFieldMeta[] = [
  { value: 'jungleBuffTimer', label: 'Jungle Buff Timer', unitHint: 'seconds', defaultCondition: 'gt_zero', defaultValue: 18 },
  { value: 'shieldTimer', label: 'Shield Timer', unitHint: 'seconds', defaultCondition: 'has_shield', defaultValue: 4 },
  { value: 'buffSpeedTimer', label: 'Speed Buff Timer', unitHint: 'seconds', defaultCondition: 'gt_zero', defaultValue: 3 },
  { value: 'passiveStacks', label: 'Passive Stacks', unitHint: 'stacks', defaultCondition: 'has_stacks', defaultValue: 3 },
  { value: 'autoCounter', label: 'Auto Attack Counter', unitHint: 'count', defaultCondition: 'mod_eq', defaultValue: 2 },
  { value: 'wineCharges', label: 'Empowered Charges', unitHint: 'charges', defaultCondition: 'gt_zero', defaultValue: 3 },
  { value: 'voidStacks', label: 'Secondary Stacks', unitHint: 'stacks', defaultCondition: 'gt_zero', defaultValue: 4 },
  { value: 'recallTimer', label: 'Recall Timer', unitHint: 'seconds', defaultCondition: 'gt_zero', defaultValue: 2.5 },
  { value: 'stunTimer', label: 'Stun Timer', unitHint: 'seconds', defaultCondition: 'gt_zero', defaultValue: 1.2 },
  { value: 'rootTimer', label: 'Root Timer', unitHint: 'seconds', defaultCondition: 'gt_zero', defaultValue: 1.5 },
  { value: 'slowTimer', label: 'Slow Timer', unitHint: 'seconds', defaultCondition: 'gt_zero', defaultValue: 2.0 },
  { value: 'poisonStacks', label: 'Poison Stacks', unitHint: 'stacks', defaultCondition: 'has_stacks', defaultValue: 3 },
];

export const HUD_BADGE_CONDITIONS: Array<{ value: HudBadgeCondition; label: string }> = [
  { value: 'gt_zero', label: 'Greater than 0' },
  { value: 'has_shield', label: 'Shield > 0 & Timer > 0' },
  { value: 'has_stacks', label: 'Stacks > 0 & Timer > 0' },
  { value: 'mod_eq', label: 'Modulo equals value' },
];

export const HUD_BADGE_TEMPLATE_TOKENS = [
  '{timer}',
  '{timer1}',
  '{ad}',
  '{armor}',
  '{shield}',
  '{speedPct}',
  '{slowPct}',
  '{stacks}',
  '{atkSpdPct}',
  '{charges}',
  '{value}',
] as const;

export const HUD_PASSIVE_TEMPLATE_TOKENS = ['{value}', '{max}'] as const;

export type HudBadgeEntitySample = Pick<
  HeroEntity,
  | 'heroId'
  | 'jungleBuffTimer'
  | 'jungleBuffAd'
  | 'jungleBuffArmor'
  | 'shield'
  | 'shieldTimer'
  | 'buffSpeedTimer'
  | 'buffSpeedFactor'
  | 'passiveStacks'
  | 'passiveTimer'
  | 'autoCounter'
  | 'wineCharges'
  | 'voidStacks'
  | 'recallTimer'
  | 'stunTimer'
  | 'rootTimer'
  | 'slowTimer'
  | 'slowFactor'
  | 'poisonStacks'
  | 'poisonTimer'
>;

export function cloneGameHudBadgesConfig(
  cfg?: GameHudBadgesConfig | null
): GameHudBadgesConfig | undefined {
  if (!cfg) return undefined;
  return {
    passives: Array.isArray(cfg.passives) ? cfg.passives.map((p) => ({ ...p })) : [],
    statuses: Array.isArray(cfg.statuses) ? cfg.statuses.map((s) => ({ ...s })) : [],
  };
}

export function createEmptyHudBadgesConfig(): GameHudBadgesConfig {
  return { passives: [], statuses: [] };
}

function getSourceFieldValue(entity: HudBadgeEntitySample, field: HudBadgeSourceField): number {
  switch (field) {
    case 'jungleBuffTimer':
      return entity.jungleBuffTimer || 0;
    case 'shieldTimer':
      return entity.shieldTimer || 0;
    case 'buffSpeedTimer':
      return entity.buffSpeedTimer || 0;
    case 'passiveStacks':
      return entity.passiveStacks || 0;
    case 'autoCounter':
      return entity.autoCounter || 0;
    case 'wineCharges':
      return entity.wineCharges || 0;
    case 'voidStacks':
      return entity.voidStacks || 0;
    case 'recallTimer':
      return entity.recallTimer || 0;
    case 'stunTimer':
      return entity.stunTimer || 0;
    case 'rootTimer':
      return entity.rootTimer || 0;
    case 'slowTimer':
      return entity.slowTimer || 0;
    case 'poisonStacks':
      return entity.poisonStacks || 0;
  }
}

function buildTokenMap(
  entity: HudBadgeEntitySample,
  field: HudBadgeSourceField,
  extra?: { max?: number; valueOverride?: number }
): Record<string, string> {
  const rawValue = extra?.valueOverride ?? getSourceFieldValue(entity, field);
  const timerSource =
    field === 'passiveStacks'
      ? entity.passiveTimer || 0
      : field === 'poisonStacks'
        ? entity.poisonTimer || 0
        : rawValue;
  const stacks =
    field === 'poisonStacks' ? entity.poisonStacks || 0 : entity.passiveStacks || 0;
  return {
    value: String(rawValue),
    count: String(rawValue),
    max: extra?.max !== undefined ? String(extra.max) : '',
    timer: String(Math.ceil(Math.max(0, timerSource))),
    timer1: Math.max(0, timerSource).toFixed(1),
    ad: String(Math.round(entity.jungleBuffAd || 0)),
    armor: String(Math.round(entity.jungleBuffArmor || 0)),
    shield: String(Math.round(entity.shield || 0)),
    speedPct: String(Math.round((entity.buffSpeedFactor || 0) * 100)),
    slowPct: String(Math.round((entity.slowFactor || 0) * 100)),
    stacks: String(Math.round(stacks)),
    atkSpdPct: String(Math.round((entity.passiveStacks || 0) * 8)),
    passiveSpdPct: String(Math.round((entity.passiveStacks || 0) * 5)),
    charges: String(Math.round(entity.wineCharges || 0)),
  };
}

export function interpolateHudTemplate(
  template: string,
  tokens: Record<string, string>
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(tokens, key) ? tokens[key] : match
  );
}

function matchesBadgeRule(rule: HudBadgeRule, entity: HudBadgeEntitySample): boolean {
  if (rule.heroId && rule.heroId.trim().length > 0 && rule.heroId !== entity.heroId) {
    return false;
  }
  const value = getSourceFieldValue(entity, rule.sourceField);
  switch (rule.condition) {
    case 'has_shield':
      return (entity.shield || 0) > 0 && value > 0;
    case 'has_stacks': {
      const timer =
        rule.sourceField === 'poisonStacks'
          ? entity.poisonTimer || 0
          : entity.passiveTimer || 0;
      return value > 0 && timer > 0;
    }
    case 'mod_eq': {
      const mod = rule.conditionMod && rule.conditionMod > 0 ? Math.floor(rule.conditionMod) : 1;
      const target = rule.conditionValue ?? 0;
      return Math.floor(value) % mod === Math.floor(target);
    }
    case 'gt_zero':
    default:
      return value > 0;
  }
}

export function evaluateHudPassiveDisplay(
  cfg: GameHudBadgesConfig | undefined,
  entity: HudBadgeEntitySample,
  scriptOverride?: string
): string {
  if (typeof scriptOverride === 'string' && scriptOverride.length > 0) {
    return scriptOverride;
  }
  const passives = cfg?.passives ?? [];
  if (passives.length === 0) return '0';
  const exact = passives.find((p) => p.heroId && p.heroId === entity.heroId);
  const wildcard = passives.find((p) => !p.heroId || p.heroId.trim().length === 0);
  const rule: HudPassiveRule | undefined = exact ?? wildcard;
  if (!rule) return '0';
  let value = getSourceFieldValue(entity, rule.sourceField);
  if (rule.modulo && rule.modulo > 0) {
    value = Math.floor(value) % Math.floor(rule.modulo);
  }
  const tokens = buildTokenMap(entity, rule.sourceField, {
    max: rule.max,
    valueOverride: value,
  });
  return interpolateHudTemplate(rule.formatTemplate || '{value}', tokens);
}

export function evaluateHudStatusBadges(
  cfg: GameHudBadgesConfig | undefined,
  entity: HudBadgeEntitySample,
  scriptStatuses?: HeroStatusBadge[]
): HeroStatusBadge[] {
  const result: HeroStatusBadge[] = [];
  const rules = cfg?.statuses ?? [];
  const indexed = rules.map((rule, index) => ({ rule, index }));
  indexed.sort((a, b) => (a.rule.priority ?? a.index) - (b.rule.priority ?? b.index));

  for (const { rule } of indexed) {
    if (!matchesBadgeRule(rule, entity)) continue;
    const tokens = buildTokenMap(entity, rule.sourceField);
    result.push({
      id: rule.id,
      label: rule.label,
      detail: interpolateHudTemplate(rule.detailTemplate || '', tokens),
      icon: rule.icon,
      kind: rule.kind,
      badgeText: rule.badgeTextTemplate
        ? interpolateHudTemplate(rule.badgeTextTemplate, tokens)
        : undefined,
    });
  }

  if (Array.isArray(scriptStatuses) && scriptStatuses.length > 0) {
    for (const st of scriptStatuses) {
      if (!st || !st.id) continue;
      result.push({ ...st });
    }
  }
  return result;
}

export function buildMockHudBadgeEntity(
  heroId: string,
  active: boolean,
  overrides?: Partial<Record<HudBadgeSourceField, number>>
): HudBadgeEntitySample {
  if (!active) {
    return {
      heroId,
      jungleBuffTimer: 0,
      jungleBuffAd: 0,
      jungleBuffArmor: 0,
      shield: 0,
      shieldTimer: 0,
      buffSpeedTimer: 0,
      buffSpeedFactor: 0,
      passiveStacks: 0,
      passiveTimer: 0,
      autoCounter: 0,
      wineCharges: 0,
      voidStacks: 0,
      recallTimer: 0,
      stunTimer: 0,
      rootTimer: 0,
      slowTimer: 0,
      slowFactor: 0,
      poisonStacks: 0,
      poisonTimer: 0,
    };
  }
  return {
    heroId,
    jungleBuffTimer: overrides?.jungleBuffTimer ?? 18,
    jungleBuffAd: 28,
    jungleBuffArmor: 16,
    shield: 180,
    shieldTimer: overrides?.shieldTimer ?? 4,
    buffSpeedTimer: overrides?.buffSpeedTimer ?? 3,
    buffSpeedFactor: 0.3,
    passiveStacks: overrides?.passiveStacks ?? 3,
    passiveTimer: 4,
    autoCounter: overrides?.autoCounter ?? 2,
    wineCharges: overrides?.wineCharges ?? 3,
    voidStacks: overrides?.voidStacks ?? 4,
    recallTimer: overrides?.recallTimer ?? 2.5,
    stunTimer: overrides?.stunTimer ?? 1.2,
    rootTimer: overrides?.rootTimer ?? 1.5,
    slowTimer: overrides?.slowTimer ?? 2.0,
    slowFactor: 0.35,
    poisonStacks: overrides?.poisonStacks ?? 3,
    poisonTimer: 3,
  };
}
