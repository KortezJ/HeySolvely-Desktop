import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  SESSION_STATES,
  canTransition,
  isLiveSessionState,
  isSessionState,
} from '../shared/sessionProtocol.js';

const MAX_TRANSCRIPT_CHARS = 250_000;
const MAX_MESSAGES = 500;

function nowIso(now) {
  return new Date(now()).toISOString();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function sanitizeRole(role) {
  return role === 'assistant' || role === 'system' ? role : 'user';
}

function emptySnapshot(now, idFactory) {
  const createdAt = nowIso(now);
  return {
    id: null,
    clientSessionId: null,
    status: 'idle',
    title: 'New session',
    startedAt: null,
    pausedAt: null,
    stoppedAt: null,
    durationMs: 0,
    transcript: '',
    transcriptSegments: [],
    messages: [],
    usage: { aiRequests: 0, screenCaptures: 0, transcriptSegments: 0 },
    lastError: null,
    createdAt,
    updatedAt: createdAt,
    _nextMessageSequence: 0,
    _idFactory: idFactory,
  };
}

function normalizeSnapshot(raw, now, idFactory) {
  const base = emptySnapshot(now, idFactory);
  if (!raw || typeof raw !== 'object') return base;

  const status = isSessionState(raw.status) ? raw.status : 'idle';
  return {
    ...base,
    ...raw,
    status,
    messages: Array.isArray(raw.messages)
      ? raw.messages.slice(-MAX_MESSAGES).map((message, index) => ({
          id: typeof message?.id === 'string' ? message.id : idFactory(),
          sequence: Number.isFinite(Number(message?.sequence)) ? Number(message.sequence) : index,
          role: sanitizeRole(message?.role),
          content: String(message?.content || '').slice(0, 100_000),
          metadata: message?.metadata && typeof message.metadata === 'object' ? message.metadata : {},
          createdAt: typeof message?.createdAt === 'string' ? message.createdAt : nowIso(now),
        }))
      : [],
    transcript: String(raw.transcript || '').slice(-MAX_TRANSCRIPT_CHARS),
    transcriptSegments: Array.isArray(raw.transcriptSegments) ? raw.transcriptSegments.slice(-500) : [],
    usage: raw.usage && typeof raw.usage === 'object' ? raw.usage : base.usage,
    _nextMessageSequence: Math.max(
      Number(raw._nextMessageSequence) || 0,
      ...(Array.isArray(raw.messages) ? raw.messages.map((message) => Number(message?.sequence) || 0) : [0]),
    ) + 1,
    _idFactory: idFactory,
  };
}

/**
 * Small, dependency-free state holder used by Electron and unit tests. It
 * persists only session context, never auth tokens or provider credentials.
 */
export class AssistantSessionManager {
  constructor({ storagePath = null, now = Date.now, idFactory = () => crypto.randomUUID() } = {}) {
    this.storagePath = storagePath;
    this.now = now;
    this.idFactory = idFactory;
    this.snapshot = emptySnapshot(this.now, this.idFactory);
  }

  setStoragePath(storagePath) {
    this.storagePath = typeof storagePath === 'string' && storagePath.trim() ? storagePath : null;
  }

  load() {
    if (!this.storagePath) return this.getSnapshot();
    try {
      if (!fs.existsSync(this.storagePath)) return this.getSnapshot();
      const raw = JSON.parse(fs.readFileSync(this.storagePath, 'utf8'));
      this.snapshot = normalizeSnapshot(raw, this.now, this.idFactory);
      if (isLiveSessionState(this.snapshot.status)) {
        // An overlay can't survive a process exit. Preserve the last recorded
        // activity as the end time so time spent offline isn't counted.
        const lastActivity = Date.parse(this.snapshot.updatedAt);
        const startedAt = Date.parse(this.snapshot.startedAt);
        const endedAt = Number.isFinite(lastActivity) ? lastActivity
          : Number.isFinite(startedAt) ? startedAt : this.now();
        return this.stop({ endedAt });
      }
    } catch (error) {
      console.warn('[assistant-session] Could not load local snapshot:', error?.message || error);
    }
    return this.getSnapshot();
  }

  persist() {
    if (!this.storagePath) return false;
    try {
      fs.mkdirSync(path.dirname(this.storagePath), { recursive: true });
      const serializable = { ...this.snapshot };
      delete serializable._idFactory;
      delete serializable._nextMessageSequence;
      const tempPath = `${this.storagePath}.tmp`;
      const contents = JSON.stringify(serializable, null, 2);
      fs.writeFileSync(tempPath, contents, 'utf8');
      try {
        fs.renameSync(tempPath, this.storagePath);
      } catch (renameError) {
        // Windows sandboxed test runners and a few antivirus products can
        // briefly reject rename-overwrite. Keep the snapshot durable while
        // retaining the atomic path in normal Electron installs.
        fs.writeFileSync(this.storagePath, contents, 'utf8');
        try { fs.unlinkSync(tempPath); } catch { /* best effort cleanup */ }
        if (!fs.existsSync(this.storagePath)) throw renameError;
      }
      return true;
    } catch (error) {
      console.warn('[assistant-session] Could not persist local snapshot:', error?.message || error);
      return false;
    }
  }

  getSnapshot() {
    const result = clone(this.snapshot);
    delete result._idFactory;
    delete result._nextMessageSequence;
    return result;
  }

  discardForAccount(userId) {
    if (!userId || this.snapshot.ownerUserId !== userId) return true;
    this.snapshot = emptySnapshot(this.now, this.idFactory);
    return this.persist();
  }

  transition(nextStatus, patch = {}) {
    const current = this.snapshot.status;
    if (!canTransition(current, nextStatus)) {
      throw new Error(`Invalid assistant session transition: ${current} → ${nextStatus}`);
    }
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      status: nextStatus,
      updatedAt: nowIso(this.now),
    };
    this.persist();
    return this.getSnapshot();
  }

  patch(patch = {}) {
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      updatedAt: nowIso(this.now),
    };
    this.persist();
    return this.getSnapshot();
  }

  start({ clientSessionId = null, sessionId = null, title = null, ownerUserId = null } = {}) {
    const shouldResume = Boolean(
      (sessionId && sessionId === this.snapshot.id) ||
      (clientSessionId && clientSessionId === this.snapshot.clientSessionId),
    );

    if (!shouldResume && ['active', 'capturing', 'thinking', 'responding', 'paused'].includes(this.snapshot.status)) {
      return this.getSnapshot();
    }

    if (!shouldResume && this.snapshot.status !== 'idle') {
      this.snapshot = emptySnapshot(this.now, this.idFactory);
    }

    if (!this.snapshot.id) this.snapshot.id = this.idFactory();
    if (!this.snapshot.clientSessionId) this.snapshot.clientSessionId = clientSessionId || this.idFactory();
    if (title) this.snapshot.title = String(title).slice(0, 200);

    if (this.snapshot.status !== 'starting') {
      if (!canTransition(this.snapshot.status, 'starting')) {
        this.snapshot = emptySnapshot(this.now, this.idFactory);
        this.snapshot.id = sessionId || this.idFactory();
        this.snapshot.clientSessionId = clientSessionId || this.idFactory();
      }
      this.snapshot.status = 'starting';
    }
    if (!this.snapshot.startedAt) this.snapshot.startedAt = nowIso(this.now);
    if (ownerUserId) this.snapshot.ownerUserId = ownerUserId;
    this.snapshot.pausedAt = null;
    this.snapshot.stoppedAt = null;
    this.snapshot.lastError = null;
    this.snapshot.updatedAt = nowIso(this.now);
    this.persist();
    return this.getSnapshot();
  }

  activate() {
    if (this.snapshot.status === 'active') return this.getSnapshot();
    return this.transition('active');
  }

  pause() {
    if (this.snapshot.status === 'paused') return this.getSnapshot();
    return this.transition('paused', { pausedAt: nowIso(this.now) });
  }

  resume() {
    const started = this.start({
      sessionId: this.snapshot.id,
      clientSessionId: this.snapshot.clientSessionId,
    });
    if (started.status === 'starting') return this.transition('active', { pausedAt: null, lastError: null });
    if (started.status === 'active') return started;
    return this.getSnapshot();
  }

  stop({ error = null, endedAt = this.now() } = {}) {
    if (this.snapshot.status === 'stopped') return this.getSnapshot();
    if (!canTransition(this.snapshot.status, 'stopped')) {
      this.snapshot = { ...this.snapshot, status: 'active' };
    }
    const startedAt = Date.parse(this.snapshot.startedAt);
    const stoppedAt = Number.isFinite(startedAt) ? Math.max(endedAt, startedAt) : endedAt;
    const durationMs = Number.isFinite(startedAt) ? stoppedAt - startedAt : 0;
    this.snapshot = {
      ...this.snapshot,
      status: 'stopped',
      stoppedAt: new Date(stoppedAt).toISOString(),
      durationMs,
      lastError: error ? String(error).slice(0, 2000) : this.snapshot.lastError,
      updatedAt: nowIso(this.now),
    };
    this.persist();
    return this.getSnapshot();
  }

  addMessage(role, content, metadata = {}) {
    const text = String(content || '').trim();
    if (!text) return this.getSnapshot();
    const message = {
      id: this.idFactory(),
      sequence: this.snapshot._nextMessageSequence++,
      role: sanitizeRole(role),
      content: text.slice(0, 100_000),
      metadata: metadata && typeof metadata === 'object' ? metadata : {},
      createdAt: nowIso(this.now),
    };
    this.snapshot.messages = [...this.snapshot.messages, message].slice(-MAX_MESSAGES);
    this.snapshot.updatedAt = nowIso(this.now);
    this.persist();
    return this.getSnapshot();
  }

  appendTranscript(text, segment = null) {
    const next = String(text || '').trim();
    if (!next) return this.getSnapshot();
    this.snapshot.transcript = `${this.snapshot.transcript} ${next}`.trim().slice(-MAX_TRANSCRIPT_CHARS);
    if (segment && typeof segment === 'object') {
      this.snapshot.transcriptSegments = [...this.snapshot.transcriptSegments, segment].slice(-500);
    }
    this.snapshot.usage = {
      ...this.snapshot.usage,
      transcriptSegments: (Number(this.snapshot.usage.transcriptSegments) || 0) + 1,
    };
    this.snapshot.updatedAt = nowIso(this.now);
    this.persist();
    return this.getSnapshot();
  }

  recordUsage(key) {
    this.snapshot.usage = {
      ...this.snapshot.usage,
      [key]: (Number(this.snapshot.usage[key]) || 0) + 1,
    };
    this.snapshot.updatedAt = nowIso(this.now);
    this.persist();
    return this.getSnapshot();
  }

  clearMessages() {
    this.snapshot.messages = [];
    this.snapshot.updatedAt = nowIso(this.now);
    this.persist();
    return this.getSnapshot();
  }

  markError(error) {
    const message = String(error?.message || error || 'Assistant session error').slice(0, 2000);
    if (this.snapshot.status === 'error') return this.patch({ lastError: message });
    if (canTransition(this.snapshot.status, 'error')) return this.transition('error', { lastError: message });
    return this.patch({ lastError: message });
  }
}

export { SESSION_STATES };

