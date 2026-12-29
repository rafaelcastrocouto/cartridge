import { HudSnapshot } from '../components/GameHud';
import { GAME_DATA, HERO_CONFIGS } from './constants';
import { Engine } from './engine';
import { evaluateHudPassiveDisplay, evaluateHudStatusBadges } from './hudBadges';
import { UserOptionsPrefs } from './keybindings';
import { sfx } from './sound';
import { ScriptHudState } from './types';

export function syncAudioPrefs(prefs: UserOptionsPrefs) {
  sfx.muted = prefs.muted;
  sfx.masterVolume = prefs.masterVolume;
  sfx.sfxVolume = prefs.sfxVolume;
  sfx.musicVolume = prefs.musicVolume;
}

export function buildHudSnapshot(engine: Engine): HudSnapshot {
  const rawScriptHud = engine.scriptState?.__hud;
  const scriptHud =
    rawScriptHud && typeof rawScriptHud === 'object'
      ? (rawScriptHud as ScriptHudState)
      : undefined;

  const p = engine.getPlayer();
  if (!p) {
    const heroId = engine.playerHeroId;
    const cfg = HERO_CONFIGS[heroId];
    return {
      phase: engine.phase,
      matchTime: engine.matchTime,
      hasHero: false,
      heroId,
      level: 1,
      gold: scriptHud?.resources?.gold ?? 0,
      totalGold: scriptHud?.resources?.gold ?? 0,
      kills: 0,
      deaths: 0,
      cs: 0,
      towerDamage: 0,
      hp: cfg?.baseHp ?? 100,
      maxHp: cfg?.baseHp ?? 100,
      mana: cfg?.baseMana ?? 0,
      maxMana: cfg?.baseMana ?? 0,
      ad: cfg?.baseAd ?? 0,
      armor: cfg?.armor ?? 0,
      attackSpeed: cfg?.attackSpeed ?? 1,
      items: [],
      cooldowns: { Q: 0, W: 0, E: 0, R: 0 },
      passiveDisplay: scriptHud?.passiveDisplay ?? '0',
      jungleBuffTimer: 0,
      recallTimer: 0,
      respawnTimer: 0,
      buybackCost: 135,
      nearShop: false,
      canShop: false,
      statuses: scriptHud?.statuses ? [...scriptHud.statuses] : [],
      killFeed: engine.killFeed.map((k) => ({ ...k })),
      endTitle: engine.endTitle,
      endReason: engine.endReason,
      scriptHud,
    };
  }
  const st = engine.getEffectiveStats(p);

  const passiveDisplay = evaluateHudPassiveDisplay(
    GAME_DATA.hudBadges,
    p,
    scriptHud?.passiveDisplay
  );
  const statuses =
    p.respawnTimer <= 0 && p.hp > 0
      ? evaluateHudStatusBadges(GAME_DATA.hudBadges, p, scriptHud?.statuses)
      : scriptHud?.statuses
        ? [...scriptHud.statuses]
        : [];

  return {
    phase: engine.phase,
    matchTime: engine.matchTime,
    hasHero: true,
    heroId: p.heroId,
    level: p.level,
    gold: p.gold,
    totalGold: p.totalGold,
    kills: p.kills,
    deaths: p.deaths,
    cs: p.cs,
    towerDamage: p.towerDamage,
    hp: p.hp,
    maxHp: p.maxHp,
    mana: p.mana,
    maxMana: p.maxMana,
    ad: st.ad,
    armor: st.armor,
    attackSpeed: st.attackSpeed,
    items: [...p.items],
    cooldowns: { ...p.cooldowns },
    passiveDisplay,
    jungleBuffTimer: p.jungleBuffTimer,
    recallTimer: p.recallTimer,
    respawnTimer: p.respawnTimer,
    buybackCost: engine.getBuybackCost(p),
    nearShop: engine.isNearShop(p),
    canShop: engine.canUseShop(p),
    statuses,
    killFeed: engine.killFeed.map((k) => ({ ...k })),
    endTitle: engine.endTitle,
    endReason: engine.endReason,
    scriptHud,
  };
}
