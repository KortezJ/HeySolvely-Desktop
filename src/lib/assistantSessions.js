import { supabase } from './supabase.js';

export const SESSION_STATUS_VALUES = [
  'idle',
  'starting',
  'active',
  'capturing',
  'thinking',
  'responding',
  'paused',
  'stopped',
  'error',
];

const SUPABASE_USER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isPersistableUserId(value) {
  return typeof value === 'string' && SUPABASE_USER_ID_PATTERN.test(value);
}

function durationLabel(durationMs) {
  const totalSeconds = Math.max(0, Math.floor((Number(durationMs) || 0) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function dateParts(value) {
  const date = value ? new Date(value) : new Date();
  return {
    date: date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    dateLabel: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    time: date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).toLowerCase(),
  };
}

export function mapAssistantSession(row, messages = []) {
  const parts = dateParts(row?.started_at || row?.created_at || row?.updated_at);
  const status = SESSION_STATUS_VALUES.includes(row?.status) ? row.status : 'stopped';
  return {
    id: row?.id || null,
    clientSessionId: row?.client_session_id || null,
    title: row?.title || 'New session',
    status,
    source: row?.source || 'desktop_overlay',
    startedAt: row?.started_at || row?.created_at || null,
    pausedAt: row?.paused_at || null,
    stoppedAt: row?.stopped_at || null,
    durationMs: Number(row?.duration_ms) || 0,
    duration: durationLabel(row?.duration_ms),
    transcript: row?.transcript || '',
    transcriptSegments: Array.isArray(row?.transcript_segments) ? row.transcript_segments : [],
    summary: row?.summary || '',
    contextMetadata: row?.context_metadata || {},
    usage: row?.usage || {},
    lastError: row?.last_error || null,
    messages: messages.map((message) => ({
      id: message.id,
      sequence: Number(message.sequence) || 0,
      role: message.role,
      content: message.content || '',
      metadata: message.metadata || {},
      createdAt: message.created_at,
    })),
    createdAt: row?.created_at || null,
    updatedAt: row?.updated_at || row?.created_at || null,
    ...parts,
  };
}

function durationMsFromLegacy(value) {
  if (typeof value === 'number') return Math.max(0, value);
  const parts = String(value || '').split(':').map((part) => Number(part));
  if (parts.some((part) => !Number.isFinite(part))) return 0;
  if (parts.length === 2) return Math.max(0, (parts[0] * 60 + parts[1]) * 1000);
  if (parts.length === 3) return Math.max(0, (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000);
  return 0;
}

function mapLegacyTranscript(row) {
  const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata : {};
  const legacyChat = Array.isArray(metadata.lecture_chat) ? metadata.lecture_chat : [];
  return mapAssistantSession({
    id: row.id,
    client_session_id: `legacy-${row.id}`,
    title: row.title || 'Saved session',
    status: 'stopped',
    source: 'desktop_overlay',
    duration_ms: durationMsFromLegacy(row.duration),
    transcript: row.content || '',
    transcript_segments: Array.isArray(metadata.transcript_segments) ? metadata.transcript_segments : [],
    summary: row.summary || '',
    usage: metadata.usage || {},
    created_at: row.created_at,
    updated_at: row.updated_at || row.created_at,
  }, legacyChat.map((message, index) => ({
    id: `legacy-${row.id}-${index}`,
    sequence: index,
    role: message.role === 'assistant' ? 'assistant' : 'user',
    content: message.content || '',
    metadata: { legacy: true },
    created_at: row.created_at,
  })));
}

export async function listAssistantSessions(userId) {
  if (!supabase || !isPersistableUserId(userId)) return { data: [], error: null };
  const { data, error } = await supabase
    .from('assistant_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(100);
  const { data: legacyRows, error: legacyError } = await supabase
    .from('transcripts')
    .select('id,title,content,duration,summary,metadata,created_at,updated_at')
    .eq('profile_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error && legacyError) return { data: [], error };
  const current = (data || []).map((row) => mapAssistantSession(row));
  const legacy = (legacyRows || []).map(mapLegacyTranscript);
  return { data: [...current, ...legacy], error: null };
}

export async function getAssistantSession(sessionId, userId) {
  if (!supabase || !sessionId || !isPersistableUserId(userId)) return { data: null, error: null };
  const { data: row, error } = await supabase
    .from('assistant_sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !row) {
    const legacy = await supabase
      .from('transcripts')
      .select('id,title,content,duration,summary,metadata,created_at,updated_at')
      .eq('id', sessionId)
      .eq('profile_id', userId)
      .maybeSingle();
    return legacy.data
      ? { data: mapLegacyTranscript(legacy.data), error: null }
      : { data: null, error: error || legacy.error || new Error('Session not found.') };
  }

  const { data: messages, error: messagesError } = await supabase
    .from('assistant_session_messages')
    .select('*')
    .eq('session_id', sessionId)
    .eq('user_id', userId)
    .order('sequence', { ascending: true });
  if (messagesError) return { data: mapAssistantSession(row), error: messagesError };
  return { data: mapAssistantSession(row, messages || []), error: null };
}

function snapshotRow(userId, snapshot, summary) {
  return {
    ...(snapshot.id ? { id: snapshot.id } : {}),
    user_id: userId,
    client_session_id: snapshot.clientSessionId || snapshot.id,
    title: String(snapshot.title || 'New session').slice(0, 200),
    status: SESSION_STATUS_VALUES.includes(snapshot.status) ? snapshot.status : 'stopped',
    source: 'desktop_overlay',
    started_at: snapshot.startedAt,
    paused_at: snapshot.pausedAt,
    stopped_at: snapshot.stoppedAt,
    duration_ms: Math.max(0, Number(snapshot.durationMs) || 0),
    transcript: String(snapshot.transcript || '').slice(-250_000),
    transcript_segments: Array.isArray(snapshot.transcriptSegments) ? snapshot.transcriptSegments.slice(-500) : [],
    ...(typeof summary === 'string' ? { summary } : {}),
    context_metadata: {},
    usage: snapshot.usage || {},
    last_error: snapshot.lastError || null,
    updated_at: snapshot.updatedAt || new Date().toISOString(),
  };
}

export async function persistAssistantSnapshot(userId, snapshot, summary) {
  if (!supabase || !isPersistableUserId(userId) || !snapshot?.clientSessionId) {
    return { ok: true, error: null, data: null };
  }

  const { data: row, error } = await supabase
    .from('assistant_sessions')
    .upsert(snapshotRow(userId, snapshot, summary), { onConflict: 'user_id,client_session_id' })
    .select('*')
    .single();
  if (error || !row) return { ok: false, error: error || new Error('Could not save assistant session.') };

  const messages = Array.isArray(snapshot.messages) ? snapshot.messages.slice(-500) : [];
  if (messages.length > 0) {
    const { error: messageError } = await supabase
      .from('assistant_session_messages')
      .upsert(messages.map((message) => ({
        ...(message.id ? { id: message.id } : {}),
        session_id: row.id,
        user_id: userId,
        sequence: Number(message.sequence) || 0,
        role: message.role === 'ai' ? 'assistant' : (message.role || 'system'),
        content: String(message.content || '').slice(0, 100_000),
        metadata: message.metadata || {},
        ...(message.createdAt ? { created_at: message.createdAt } : {}),
      })), { onConflict: 'session_id,sequence' });
    if (messageError) return { ok: false, error: messageError, data: mapAssistantSession(row) };
  }

  return { ok: true, error: null, data: mapAssistantSession(row, messages) };
}

export async function deleteAssistantSession(sessionId, userId) {
  if (!supabase || !sessionId || !isPersistableUserId(userId)) return { ok: true, error: null };
  const { error } = await supabase
    .from('assistant_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', userId);
  return { ok: !error, error };
}

export async function updateAssistantSummary(sessionId, userId, summary) {
  if (!supabase || !sessionId || !isPersistableUserId(userId)) return { ok: true, error: null, data: null };
  const { data, error } = await supabase
    .from('assistant_sessions')
    .update({ summary: String(summary || '').slice(0, 100_000), updated_at: new Date().toISOString() })
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select('*')
    .maybeSingle();
  return { ok: !error, error, data: data ? mapAssistantSession(data) : null };
}

export async function appendAssistantMessages(sessionId, userId, messages) {
  if (!supabase || !sessionId || !isPersistableUserId(userId) || !Array.isArray(messages) || messages.length === 0) {
    return { ok: true, error: null };
  }
  const { error } = await supabase
    .from('assistant_session_messages')
    .upsert(messages.map((message) => ({
      ...(message.id ? { id: message.id } : {}),
      session_id: sessionId,
      user_id: userId,
      sequence: Number(message.sequence) || 0,
      role: message.role === 'ai' ? 'assistant' : message.role,
      content: String(message.content || '').slice(0, 100_000),
      metadata: message.metadata || {},
    })), { onConflict: 'session_id,sequence' });
  return { ok: !error, error };
}

export function groupAssistantSessions(sessions) {
  const groups = new Map();
  for (const session of sessions || []) {
    const key = session.date || dateParts(session.startedAt).date;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(session);
  }
  return Array.from(groups.entries()).map(([date, grouped]) => ({ date, sessions: grouped }));
}

