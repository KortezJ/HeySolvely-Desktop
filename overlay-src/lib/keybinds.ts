/**
 * Shared keybind definitions for the main app and study overlay.
 * Persisted in localStorage by the dashboard/overlay; synced to main process IPC.
 */

export const KEYBINDS_STORAGE_KEY = 'heysolvely-keybinds-v1';
export const KEYBIND_DOWN_ARROW = '↓';

export type KeybindActionId =
  | 'toggleOverlay'
  | 'askAi'
  | 'clearChat'
  | 'toggleSession'
  | 'scrollUp'
  | 'scrollDown'
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight';

export type KeybindMap = Record<KeybindActionId, string>;

export interface KeybindActionDef {
  id: KeybindActionId;
  label: string;
  description: string;
  category: 'general' | 'navigation' | 'scrolling';
}

export const KEYBIND_ACTIONS: KeybindActionDef[] = [
  {
    id: 'toggleOverlay',
    label: 'Summon / Hide Overlay',
    description: 'Toggle the floating overlay globally from anywhere',
    category: 'general',
  },
  {
    id: 'askAi',
    label: 'Ask AI',
    description: 'Submit prompt or analyze current screen',
    category: 'general',
  },
  {
    id: 'clearChat',
    label: 'Clear Chat',
    description: 'Instantly clear message history',
    category: 'general',
  },
  {
    id: 'moveUp',
    label: 'Move Up',
    description: 'Nudge overlay upward on your screen',
    category: 'navigation',
  },
  {
    id: 'moveDown',
    label: 'Move Down',
    description: 'Nudge overlay downward on your screen',
    category: 'navigation',
  },
  {
    id: 'moveLeft',
    label: 'Move Left',
    description: 'Nudge overlay to the left',
    category: 'navigation',
  },
  {
    id: 'moveRight',
    label: 'Move Right',
    description: 'Nudge overlay to the right',
    category: 'navigation',
  },
  {
    id: 'scrollUp',
    label: 'Scroll Chat Up',
    description: 'Scroll upward through chat history',
    category: 'scrolling',
  },
  {
    id: 'scrollDown',
    label: 'Scroll Chat Down',
    description: 'Scroll downward through chat history',
    category: 'scrolling',
  },
];

export const DEFAULT_KEYBINDS: KeybindMap = {
  toggleOverlay: 'CommandOrControl+Shift+Space',
  askAi: 'CommandOrControl+Enter',
  clearChat: 'CommandOrControl+R',
  toggleSession: 'CommandOrControl+Shift+\\',
  scrollUp: 'CommandOrControl+Shift+Up',
  scrollDown: 'CommandOrControl+Shift+Down',
  moveUp: 'CommandOrControl+Up',
  moveDown: 'CommandOrControl+Down',
  moveLeft: 'CommandOrControl+Left',
  moveRight: 'CommandOrControl+Right',
};

export function loadKeybinds(): KeybindMap {
  try {
    const raw = localStorage.getItem(KEYBINDS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEYBINDS };
    const parsed = JSON.parse(raw) as Partial<KeybindMap>;
    const merged = { ...DEFAULT_KEYBINDS, ...parsed };
    // Restore classic shortcuts if an older build stored Slash-only Ask AI.
    if (merged.askAi === 'Slash') merged.askAi = DEFAULT_KEYBINDS.askAi;
    // Ensure all actions remain configured
    for (const def of KEYBIND_ACTIONS) {
      if (!merged[def.id]) merged[def.id] = DEFAULT_KEYBINDS[def.id];
    }
    return merged;
  } catch {
    return { ...DEFAULT_KEYBINDS };
  }
}

export function saveKeybinds(map: KeybindMap): void {
  localStorage.setItem(KEYBINDS_STORAGE_KEY, JSON.stringify(map));
}

export function isDefaultKeybind(action: KeybindActionId, value: string): boolean {
  return normalizeAcceleratorForCompare(value) === normalizeAcceleratorForCompare(DEFAULT_KEYBINDS[action]);
}

export function resetKeybind(action: KeybindActionId, current: KeybindMap): KeybindMap {
  const updated = { ...current, [action]: DEFAULT_KEYBINDS[action] };
  saveKeybinds(updated);
  return updated;
}

export function resetAllKeybinds(): KeybindMap {
  const defaults = { ...DEFAULT_KEYBINDS };
  saveKeybinds(defaults);
  return defaults;
}

export function isDarwinPlatform(): boolean {
  if (typeof process !== 'undefined' && process.platform) return process.platform === 'darwin';
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/i.test(navigator.platform);
}

export function humanizeToken(token: string): string {
  if (token === 'CommandOrControl' || token === 'CmdOrCtrl') {
    return isDarwinPlatform() ? 'Cmd' : 'Ctrl';
  }
  if (token === 'Command') return 'Cmd';
  if (token === 'Control') return 'Ctrl';
  if (token === 'ArrowUp' || token === 'Up') return '↑';
  if (token === 'ArrowDown' || token === 'Down') return KEYBIND_DOWN_ARROW;
  if (token === 'ArrowLeft' || token === 'Left') return '←';
  if (token === 'ArrowRight' || token === 'Right') return '→';
  if (token === 'Escape') return 'Esc';
  if (token === 'Delete') return 'Del';
  if (token === 'Slash') return '/';
  if (token === 'Backslash') return '\\';
  return token;
}

/** Display string for menus (e.g. "Ctrl + Shift + Space"). */
export function humanizeAcceleratorPretty(acc: string): string {
  if (!acc) return '';
  return acc
    .split('+')
    .map((p) => humanizeToken(p))
    .join(' + ');
}

export function normalizeKeyToken(token: string): string {
  if (token === 'CommandOrControl' || token === 'CmdOrCtrl') {
    return isDarwinPlatform() ? 'Command' : 'Control';
  }
  if (token === 'Meta' || token === 'Super') {
    return isDarwinPlatform() ? 'Command' : 'Super';
  }
  if (token === 'Up' || token === 'ArrowUp') return 'ArrowUp';
  if (token === 'Down' || token === 'ArrowDown') return 'ArrowDown';
  if (token === 'Left' || token === 'ArrowLeft') return 'ArrowLeft';
  if (token === 'Right' || token === 'ArrowRight') return 'ArrowRight';
  return token;
}

export function normalizeAcceleratorForCompare(acc: string): string {
  if (!acc) return '';
  return acc.split('+').map(normalizeKeyToken).join('+');
}

export function physicalKeyToken(e: KeyboardEvent): string | null {
  const c = e.code;
  if (c.startsWith('Key')) return c.slice(3).toUpperCase();
  if (c.startsWith('Digit')) return c.slice(5);
  if (c === 'Space') return 'Space';
  if (c === 'Slash' || c === 'NumpadDivide') return 'Slash';
  if (c === 'Period' || c === 'NumpadDecimal') return '.';
  if (c === 'Comma') return ',';
  if (c === 'Minus' || c === 'NumpadSubtract') return 'Minus';
  if (c === 'Equal' || c === 'NumpadAdd') return 'Plus';
  if (c === 'Backquote') return '`';
  if (c === 'Backslash') return '\\';
  if (c === 'BracketLeft') return '[';
  if (c === 'BracketRight') return ']';
  if (c === 'Semicolon') return ';';
  if (c === 'Quote') return "'";
  if (c === 'Tab') return 'Tab';
  if (c === 'Enter' || c === 'NumpadEnter') return 'Enter';
  if (c === 'Escape') return 'Escape';
  if (c === 'Backspace') return 'Backspace';
  if (c === 'Delete') return 'Delete';
  if (c === 'Insert') return 'Insert';
  if (c === 'Home') return 'Home';
  if (c === 'End') return 'End';
  if (c === 'PageUp') return 'PageUp';
  if (c === 'PageDown') return 'PageDown';
  if (c === 'ArrowUp') return 'ArrowUp';
  if (c === 'ArrowDown') return 'ArrowDown';
  if (c === 'ArrowLeft') return 'ArrowLeft';
  if (c === 'ArrowRight') return 'ArrowRight';
  if (/^F\d{1,2}$/.test(c)) return c;
  return null;
}

export function keyboardEventToAccelerator(e: KeyboardEvent, useCommandOrControl = true): string | null {
  if (e.repeat) return null;
  const keyTok = physicalKeyToken(e);
  if (!keyTok) return null;
  
  const modifierOnlyKeys = new Set([
    'Control', 'Shift', 'Alt', 'Meta', 'Super', 'OS', 'Command',
    'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight',
    'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'
  ]);
  if (modifierOnlyKeys.has(e.code) || modifierOnlyKeys.has(keyTok)) return null;

  const parts: string[] = [];
  const hasCmdOrCtrl = e.metaKey || e.ctrlKey;
  if (useCommandOrControl && hasCmdOrCtrl) {
    parts.push('CommandOrControl');
  } else {
    if (e.metaKey) parts.push(isDarwinPlatform() ? 'Command' : 'Super');
    if (e.ctrlKey) parts.push('Control');
  }
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  parts.push(keyTok);
  return parts.join('+');
}

export function eventMatchesAccelerator(e: KeyboardEvent, accelerator: string): boolean {
  const eventAcc = keyboardEventToAccelerator(e, false);
  if (!eventAcc) return false;
  return normalizeAcceleratorForCompare(eventAcc) === normalizeAcceleratorForCompare(accelerator);
}

const KEY_TOKENS = new Set([
  'Up', 'Down', 'Left', 'Right',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'Tab', 'Enter', 'Escape', 'Backspace', 'Delete', 'Insert',
  'Home', 'End', 'PageUp', 'PageDown', 'Slash', 'Backslash',
  'Period', 'Comma', 'Minus', 'Plus', 'Backquote', 'BracketLeft', 'BracketRight',
  'Semicolon', 'Quote',
  ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`),
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  ...Array.from({ length: 10 }, (_, i) => String(i)),
]);

function modifierPrefixPretty(acc: string): string | null {
  const parts = acc.split('+').filter((p) => !KEY_TOKENS.has(p));
  if (parts.length === 0) return null;
  return parts.map((p) => humanizeToken(p)).join(' + ');
}

function sameModifierPrefix(...accs: string[]): string | null {
  if (accs.length === 0) return null;
  const prefixes = accs.map((a) => modifierPrefixPretty(a));
  const first = prefixes[0];
  if (!first || prefixes.some((p) => p !== first)) return null;
  return first;
}

/** Compact label for move arrows in the dots menu (e.g. "Ctrl + ↑↓←→"). */
export function formatMoveKeybinds(binds: KeybindMap): string {
  const prefix = sameModifierPrefix(binds.moveUp, binds.moveDown, binds.moveLeft, binds.moveRight);
  if (prefix) return `${prefix} + ↑${KEYBIND_DOWN_ARROW}←→`;
  const single = modifierPrefixPretty(binds.moveUp);
  if (single) return `${single} + ↑${KEYBIND_DOWN_ARROW}←→`;
  return humanizeAcceleratorPretty(binds.moveUp);
}

/** Compact label for scroll arrows in the dots menu. */
export function formatScrollKeybinds(binds: KeybindMap): string {
  const prefix = sameModifierPrefix(binds.scrollUp, binds.scrollDown);
  if (prefix) return `${prefix} + ↑${KEYBIND_DOWN_ARROW}`;
  return humanizeAcceleratorPretty(binds.scrollUp);
}

export function findKeybindDuplicate(action: KeybindActionId, acc: string, map?: KeybindMap): KeybindActionId | null {
  const all = map ?? loadKeybinds();
  const targetNorm = normalizeAcceleratorForCompare(acc);
  for (const id of Object.keys(all) as KeybindActionId[]) {
    if (id !== action && normalizeAcceleratorForCompare(all[id]) === targetNorm) {
      return id;
    }
  }
  return null;
}
