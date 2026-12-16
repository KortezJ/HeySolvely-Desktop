/**
 * The assistant session protocol is deliberately plain JavaScript so the
 * Electron main process and both Vite renderers can share the same runtime
 * vocabulary. TypeScript consumers add the static types at their boundary.
 */

export const SESSION_STATES = Object.freeze([
  'idle',
  'starting',
  'active',
  'capturing',
  'thinking',
  'responding',
  'paused',
  'stopped',
  'error',
]);

export const SESSION_EVENTS = Object.freeze({
  STATE: 'assistant:session-state',
  STARTED: 'assistant:session-started',
  PAUSED: 'assistant:session-paused',
  RESUMED: 'assistant:session-resumed',
  SCREEN_CAPTURED: 'assistant:screen-captured',
  AUDIO_TRANSCRIPT: 'assistant:audio-transcript',
  AI_STARTED: 'assistant:ai-request-started',
  AI_DELTA: 'assistant:ai-response-delta',
  AI_RESPONSE: 'assistant:ai-response',
  AI_COMPLETED: 'assistant:ai-request-completed',
  STOPPED: 'assistant:session-stopped',
  ERROR: 'assistant:session-error',
});

export const SESSION_COMMANDS = Object.freeze({
  START: 'assistant:session-start',
  PAUSE: 'assistant:session-pause',
  RESUME: 'assistant:session-resume',
  STOP: 'assistant:session-stop',
  TRANSCRIPT: 'assistant:transcript',
  CLEAR_CHAT: 'assistant:clear-chat',
  GET: 'assistant:get-session',
  ASK: 'assistant:ask',
  REGENERATE_SUMMARY: 'assistant:regenerate-summary',
  CANCEL_AI: 'overlay:cancelAI',
});

export const SESSION_TRANSITIONS = Object.freeze({
  idle: ['starting'],
  starting: ['active', 'error', 'stopped'],
  active: ['capturing', 'thinking', 'paused', 'stopped', 'error'],
  capturing: ['active', 'thinking', 'paused', 'stopped', 'error'],
  thinking: ['responding', 'active', 'paused', 'stopped', 'error'],
  responding: ['active', 'paused', 'stopped', 'error'],
  paused: ['starting', 'active', 'stopped', 'error'],
  stopped: ['starting'],
  error: ['starting', 'active', 'stopped'],
});

export function isSessionState(value) {
  return typeof value === 'string' && SESSION_STATES.includes(value);
}

export function isLiveSessionState(status) {
  return ['starting', 'active', 'capturing', 'thinking', 'responding', 'paused'].includes(status);
}

export function canTransition(from, to) {
  if (!isSessionState(from) || !isSessionState(to)) return false;
  if (from === to) return true;
  return SESSION_TRANSITIONS[from]?.includes(to) === true;
}

