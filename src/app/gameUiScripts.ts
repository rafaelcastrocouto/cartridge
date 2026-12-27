import {
  extractGameUiFlow,
  isValidUiFlowGraph,
  UiFlowGraph,
  UiScreenNodeDef,
} from './uiFlow';

const SCRIPTS_FOLDER_PREFIX = 'game-scripts/';

export const GAME_UI_SCRIPT_FILENAME = 'ui_screens.js';
export const GAME_UI_SCRIPT_PATH = `${SCRIPTS_FOLDER_PREFIX}${GAME_UI_SCRIPT_FILENAME}`;

const FLOW_MARKER_START = '// @moba-ui-flow:start';
const FLOW_MARKER_END = '// @moba-ui-flow:end';

function materializeScreenWithDom(screen: UiScreenNodeDef): UiScreenNodeDef {
  const next: UiScreenNodeDef = {
    ...screen,
    scope: 'game',
  };
  if (Array.isArray(screen.elements) && screen.elements.length > 0) {
    next.elements = JSON.parse(JSON.stringify(screen.elements));
  } else if (Array.isArray(screen.elements)) {
    next.elements = [];
  } else {
    delete next.elements;
  }
  return next;
}

export function serializeGameUiFlowToScript(graph: UiFlowGraph): string {
  const mapOnly = extractGameUiFlow(graph);
  const normalized: UiFlowGraph = {
    screens: mapOnly.screens.map(materializeScreenWithDom),
    connections: mapOnly.connections.map((c) => ({ ...c })),
  };
  const jsonBlock = JSON.stringify(normalized, null, 2);

  return `// Map Gameplay UI Screens & Signal Handlers (${GAME_UI_SCRIPT_FILENAME})
// Auto-synced with UI Mode for map-specific gameplay screens:
//   - choose_hero, choose_faction, choose_stage, in_game, shop_drawer, buyback_banner, pause_modal, game_over_modal
// Edit classes, element order, text, or custom signal hooks below.

${FLOW_MARKER_START}
export const GAME_UI_FLOW = ${jsonBlock};
${FLOW_MARKER_END}

export function getGameUiScreens() {
  return GAME_UI_FLOW.screens;
}

export function getGameUiConnections() {
  return GAME_UI_FLOW.connections;
}

export function findGameUiScreen(screenId) {
  return GAME_UI_FLOW.screens.find((screen) => screen.id === screenId) ?? null;
}

export function onGameUiSignal(api, sourceId, signal, payload) {
  // Optional custom map script hook triggered when gameplay UI emits signals.
  if (!sourceId || !signal) return;
  if (signal === 'back_to_editor_pressed') {
    api?.log?.('Returning to Editor from ' + sourceId);
  }
}
`;
}

export function parseGameUiFlowFromScript(code: string): UiFlowGraph | null {
  if (!code || typeof code !== 'string') return null;

  const startIdx = code.indexOf(FLOW_MARKER_START);
  const endIdx = code.indexOf(FLOW_MARKER_END);
  const slice =
    startIdx >= 0 && endIdx > startIdx
      ? code.slice(startIdx + FLOW_MARKER_START.length, endIdx)
      : code;

  const assignMatch = /GAME_UI_FLOW\s*=\s*(\{[\s\S]*\})\s*;?/.exec(slice);
  if (!assignMatch) return null;

  try {
    const parsed = JSON.parse(assignMatch[1]) as unknown;
    if (!isValidUiFlowGraph(parsed)) return null;
    return extractGameUiFlow(parsed);
  } catch {
    return null;
  }
}

export function ensureUiScriptEntry(
  scripts: Record<string, string> | undefined,
  uiFlow: UiFlowGraph
): Record<string, string> {
  const next: Record<string, string> = { ...(scripts ?? {}) };
  if (!next[GAME_UI_SCRIPT_FILENAME]) {
    next[GAME_UI_SCRIPT_FILENAME] = serializeGameUiFlowToScript(uiFlow);
  }
  return next;
}
