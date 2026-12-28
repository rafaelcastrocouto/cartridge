import { BUILT_IN_GAMES, type GameData } from './constants';
import { resolveGameScripts } from './gameScriptsZip';

export const TRUSTED_SCRIPTS_STORAGE_KEY = 'cardridge_trusted_scripts_v1';

const BUILT_IN_GAME_IDS = new Set(BUILT_IN_GAMES.map((game) => game.id));

function hashStringPair(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function isBuiltInTrustedGame(gameId: string): boolean {
  return BUILT_IN_GAME_IDS.has(gameId);
}

export function getExecutableScriptNames(gameData: GameData): string[] {
  const scripts = resolveGameScripts(gameData);
  if (!scripts) return [];
  return Object.entries(scripts)
    .filter(([name, source]) => {
      if (typeof source !== 'string' || source.trim().length === 0) return false;
      const lower = name.toLowerCase();
      return !lower.endsWith('.json') && !lower.endsWith('.md');
    })
    .map(([name]) => name)
    .sort((a, b) => a.localeCompare(b));
}

export function getGameScriptTrustKey(gameData: GameData): string | null {
  const names = getExecutableScriptNames(gameData);
  if (names.length === 0) return null;
  if (typeof gameData.scriptsZip === 'string' && gameData.scriptsZip.length > 0) {
    return `${gameData.id}:${hashStringPair(gameData.scriptsZip)}`;
  }
  const scripts = resolveGameScripts(gameData) ?? {};
  const payload = names.map((name) => `${name}\0${scripts[name] ?? ''}`).join('\n---\n');
  return `${gameData.id}:${hashStringPair(payload)}`;
}

function loadTrustedScriptKeys(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(TRUSTED_SCRIPTS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string' && item.length > 0));
  } catch {
    return new Set();
  }
}

function saveTrustedScriptKeys(keys: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRUSTED_SCRIPTS_STORAGE_KEY, JSON.stringify(Array.from(keys)));
  } catch {
    // Ignore storage quota or restricted-context errors
  }
}

export function isGameScriptsTrusted(gameData: GameData): boolean {
  if (isBuiltInTrustedGame(gameData.id)) return true;
  const key = getGameScriptTrustKey(gameData);
  if (!key) return true;
  return loadTrustedScriptKeys().has(key);
}

export function trustGameScripts(gameData: GameData): void {
  if (isBuiltInTrustedGame(gameData.id)) return;
  const key = getGameScriptTrustKey(gameData);
  if (!key) return;
  const keys = loadTrustedScriptKeys();
  keys.add(key);
  saveTrustedScriptKeys(keys);
}
