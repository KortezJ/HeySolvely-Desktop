import { useCallback, useEffect, useRef, useState } from 'react';
import SettingsPane, { ContactSupportDialog, SettingsNavigation, UserIcon, getAccountName } from './SettingsModal.jsx';
import PrimaryButtonChevron from './PrimaryButtonChevron.jsx';
import { SessionSummary, SessionTranscript } from './SessionReviewText.jsx';
import { sampleSession } from './sampleSession.js';
import {
  deleteAssistantSession,
  getAssistantSession,
  groupAssistantSessions,
  listAssistantSessions,
  mapAssistantSession,
  appendAssistantMessages,
  persistAssistantSnapshot,
  updateAssistantSummary,
} from '../lib/assistantSessions.js';
import './Dashboard.css';

function SidebarToggleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m17,12v2c0,1.657-1.343,3-3,3h-2" />
      <path d="m3,8v-2c0-1.657,1.343-3,3-3h2" />
      <polyline points="17 8 17 3 12 3" />
      <polyline points="3 12 3 17 8 17" />
      <line x1="12" x2="17" y1="8" y2="3" />
      <line x1="8" x2="3" y1="12" y2="17" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M9 21v-7h6v7" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" />
      <polyline points="21 3 21 8 16 8" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeClosedIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function LaunchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
    </svg>
  );
}

function LegacySendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g transform="translate(3 3)" fill="currentColor">
        <path d="m11.544.458c-.413-.414-1.016-.562-1.573-.381L1.078,2.935C.486,3.125.077,3.627.01,4.244c-.068.618.224,1.197.761,1.511l2.784,1.63,2.74-2.74c.293-.293.768-.293 1.061,0 .293.293.293.768,0 1.061L4.62,8.442l1.626,2.789c.283.486.784.771,1.334.771.058,0,.116-.003.175-.01.618-.067,1.12-.476,1.311-1.068l2.858-8.894c.179-.557.033-1.159-.38-1.572Z" />
      </g>
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g transform="translate(3 3)" fill="currentColor">
        <path
          d="m11.544.458c-.413-.414-1.016-.562-1.573-.381L1.078,2.935C.486,3.125.077,3.627.01,4.244c-.068.618.224,1.197.761,1.511l2.784,1.63,2.74-2.74c.293-.293.768-.293 1.061,0 .293.293.293.768,0,1.061l-2.736,2.736,1.626,2.789c.283.486.784.771,1.334.771.058,0,.116-.003.175-.01.618-.067,1.12-.476,1.311-1.068l2.858-8.894c.179-.557.033-1.159-.38-1.572Z"
        />
      </g>
    </svg>
  );
}

function TrashFilled({ title = 'Delete session', size = 16, color = 'currentColor', ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" {...props}>
      <title>{title}</title>
      <g fill={color}>
        <rect height="2" width="4" fill={color} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" x="8" y="3" />
        <path d="m4.299,8l.358,7.149c.079,1.599,1.396,2.851,2.996,2.851h4.695c1.601,0,2.917-1.252,2.996-2.851l.358-7.149H4.299Z" fill={color} strokeWidth="0" />
        <line fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" x1="17" x2="3" y1="5" y2="5" />
      </g>
    </svg>
  );
}

function MeetingDetail({
  session,
  date,
  activeTab,
  onTabChange,
  notes,
  onNotesChange,
  question,
  onQuestionChange,
  onResume,
  onAsk,
  onCopyTranscript,
  onSummaryCommit,
  isAsking,
  isResuming,
  errorMessage,
}) {
  const [editingSummary, setEditingSummary] = useState(false);
  const questionInputRef = useRef(null);
  const dateLabel = session.dateLabel || date.replace(/^[^,]+,\s*/, '');
  const hasSummary = Boolean(notes.trim());

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard?.writeText(notes);
    } catch {
      // Clipboard access can be unavailable in the desktop shell.
    }
  };

  const handleAsk = (event) => {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || isAsking) return;
    onTabChange('conversation');
    void onAsk?.(trimmed);
  };

  const handleTabChange = (value) => {
    onTabChange(value);
    if (value === 'conversation') {
      window.setTimeout(() => questionInputRef.current?.focus(), 0);
    }
  };

  const startSummaryEdit = () => setEditingSummary(true);
  const handleSummaryKeyDown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    startSummaryEdit();
  };
  const handleSummaryBlur = () => {
    setEditingSummary(false);
    void onSummaryCommit?.(notes);
  };

  return (
    <div className="meeting-detail-view">
      <header className="meeting-detail-header">
        <div className="meeting-detail-heading">
          {dateLabel && <p className="meeting-detail-date">{dateLabel}</p>}
          <h1 className="meeting-detail-title">{session.title}</h1>

          <div className="meeting-detail-toolbar">
            <div className="meeting-tabs" role="tablist" aria-label="Lecture details">
              {[
                ['summary', 'Summary'],
                ['transcript', 'Transcript'],
                ['conversation', 'Conversation'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === value}
                  className={`meeting-tab ${activeTab === value ? 'is-active' : ''}`}
                  onClick={() => handleTabChange(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'summary' && <div className="meeting-detail-actions">
              <button type="button" className="meeting-action-btn" onClick={handleCopySummary} disabled={!hasSummary}>
                <CopyIcon />
                <span>Copy summary</span>
              </button>
            </div>}
            {activeTab === 'transcript' && session.transcript?.trim() && (
              <div className="meeting-detail-actions">
                <button type="button" className="meeting-action-btn" onClick={onCopyTranscript}>
                  <CopyIcon />
                  <span>Copy transcript</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="meeting-detail-scroll" tabIndex={0} role="region" aria-label="Saved session content">
        <div className="meeting-detail-inner">
          {activeTab === 'summary' && (
            <div className="meeting-content-panel">
              {editingSummary ? (
                <textarea
                  autoFocus
                  className="meeting-notes"
                  dir="auto"
                  value={notes}
                  onChange={(event) => onNotesChange(event.target.value)}
                  onBlur={handleSummaryBlur}
                  placeholder="Write your session notes…"
                  aria-label="Session notes"
                />
              ) : hasSummary ? (
                <div
                  className="meeting-summary-editable"
                  role="button"
                  tabIndex={0}
                  onClick={startSummaryEdit}
                  onKeyDown={handleSummaryKeyDown}
                  aria-label="Click to edit session summary"
                  title="Click to edit"
                >
                  <SessionSummary text={notes} />
                </div>
              ) : (
                <p
                  className="meeting-empty-copy meeting-summary-editable"
                  role="button"
                  tabIndex={0}
                  onClick={startSummaryEdit}
                  onKeyDown={handleSummaryKeyDown}
                  aria-label="Click to add session notes"
                >
                  No summary yet. Click here to add notes.
                </p>
              )}
            </div>
          )}

          {activeTab === 'transcript' && (
            <div className="meeting-content-panel">
              {session.transcript?.trim() ? (
                <SessionTranscript session={session} />
              ) : (
                <p className="meeting-empty-copy">No transcript is available for this session yet.</p>
              )}
            </div>
          )}

          {activeTab === 'conversation' && (
            <div className="meeting-content-panel meeting-conversation">
              {session.messages?.length ? session.messages.map((message) => (
                <article key={message.id ?? message.sequence} className="meeting-message">
                  <strong>{message.role === 'user' ? 'You' : 'HeySolvely'}</strong>
                  <p dir="auto">{message.content}</p>
                </article>
              )) : <p className="meeting-empty-copy">No conversation was saved for this session.</p>}
            </div>
          )}
        </div>
      </div>

      <footer className="meeting-composer-footer">
        <div className="meeting-composer">
          {errorMessage && <p className="meeting-composer-error" role="alert" aria-live="polite">{errorMessage}</p>}
          <button
            type="button"
            className="meeting-resume-btn"
            onClick={onResume}
            disabled={isResuming}
            aria-busy={isResuming}
          >
            <LaunchIcon />
            <span>{isResuming ? 'Resuming…' : 'Resume Session'}</span>
          </button>
          <form className="meeting-question-form" onSubmit={handleAsk}>
            <input
              ref={questionInputRef}
              type="text"
              value={question}
              onChange={(event) => onQuestionChange(event.target.value)}
              placeholder="Ask about this session..."
              aria-label="Ask about this session"
            />
            <button type="submit" className={`meeting-send-btn${isAsking ? ' is-loading' : ''}`} aria-label="Ask about this session" aria-busy={isAsking} disabled={isAsking}>
              {isAsking ? <span className="meeting-send-loading">…</span> : <SendIcon />}
            </button>
          </form>
        </div>
      </footer>
    </div>
  );
}

function displaySessionFromSnapshot(snapshot) {
  if (!snapshot?.clientSessionId) return null;
  return mapAssistantSession({
    id: snapshot.id,
    client_session_id: snapshot.clientSessionId,
    title: snapshot.title,
    status: snapshot.status,
    started_at: snapshot.startedAt,
    paused_at: snapshot.pausedAt,
    stopped_at: snapshot.stoppedAt,
    duration_ms: snapshot.durationMs,
    transcript: snapshot.transcript,
    transcript_segments: snapshot.transcriptSegments,
    usage: snapshot.usage,
    last_error: snapshot.lastError,
    created_at: snapshot.createdAt,
    updated_at: snapshot.updatedAt,
  }, (snapshot.messages || []).map((message) => ({
    id: message.id,
    sequence: message.sequence,
    role: message.role,
    content: message.content,
    metadata: message.metadata,
    created_at: message.createdAt,
  })));
}

export default function Dashboard({ onStart, starting = false, onSignOut, userSession }) {
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);
  const accountMetadata = userSession?.user?.user_metadata;
  const avatarUrl = [accountMetadata?.avatar_url, accountMetadata?.picture]
    .find((url) => typeof url === 'string' && url.startsWith('https://'));
  const [detectable, setDetectable] = useState(false);
  const [restartRequired, setRestartRequired] = useState(false);
  const [trayAvailable, setTrayAvailable] = useState(true);
  const [restartConfirmOpen, setRestartConfirmOpen] = useState(false);
  const [relaunching, setRelaunching] = useState(false);
  const [sessionInProgress, setSessionInProgress] = useState(false);
  const [sessionStatus, setSessionStatus] = useState('idle');
  const [sessionGroups, setSessionGroups] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const sessionDetailRequest = useRef(0);
  const [meetingTab, setMeetingTab] = useState('summary');
  const [meetingNotes, setMeetingNotes] = useState('');
  const [meetingQuestion, setMeetingQuestion] = useState('');
  const [isQuestionLoading, setIsQuestionLoading] = useState(false);
  const [settingsTab, setSettingsTab] = useState(null);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const win = window.app?.win;
  const [isMaximized, setIsMaximized] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  useEffect(() => win?.onMaximizedChange?.(setIsMaximized), [win]);

  useEffect(() => {
    void (async () => {
      try {
        const isProtected = await window.app?.overlay?.getProtection?.();
        if (typeof isProtected === 'boolean') {
          setDetectable(!isProtected);
        }
      } catch {
        // fallback
      }
    })();
    const unsub = window.app?.overlay?.onProtectionChanged?.((isProtected) => {
      setDetectable(!isProtected);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const applyVisibilityState = (state) => {
      if (!mounted || !state) return;
      if (typeof state.restartRequired === 'boolean') setRestartRequired(state.restartRequired);
      if (typeof state.trayAvailable === 'boolean') setTrayAvailable(state.trayAvailable);
    };

    void (async () => {
      try {
        applyVisibilityState(await window.app?.privacy?.getVisibility?.());
      } catch {
        // Older preload builds do not expose the visibility API.
      }
    })();

    const unsub = window.app?.privacy?.onVisibilityChanged?.(applyVisibilityState);
    return () => {
      mounted = false;
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  useEffect(() => {
    if (!restartConfirmOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setRestartConfirmOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [restartConfirmOpen]);

  const userId = userSession?.user?.id || null;

  const mergeSession = useCallback((session) => {
    if (!session?.id && !session?.clientSessionId) return;
    setSessionGroups((previous) => {
      const existing = previous.flatMap((group) => group.sessions);
      const dedupeKey = session.clientSessionId || session.id;
      const next = [
        session,
        ...existing.filter((item) => (item.clientSessionId || item.id) !== dedupeKey),
      ];
      return groupAssistantSessions(next);
    });
  }, []);

  const refreshSessions = useCallback(async () => {
    if (!userId) {
      setSessionGroups([]);
      setSessionsLoading(false);
      return;
    }

    setSessionsLoading(true);
    setSessionsError('');
    try {
      const localSnapshot = await window.app?.session?.get?.();
      if (localSnapshot?.status) {
        setSessionStatus(localSnapshot.status);
        setSessionInProgress(['starting', 'active', 'capturing', 'thinking', 'responding', 'paused'].includes(localSnapshot.status));
      }
      let localSession = displaySessionFromSnapshot(localSnapshot);
      if (localSnapshot?.status && localSnapshot.status !== 'idle' && localSnapshot.clientSessionId) {
        const saved = await persistAssistantSnapshot(userId, localSnapshot);
        if (saved.ok && saved.data) localSession = saved.data;
      }

      const remote = await listAssistantSessions(userId);
      if (remote.error) throw remote.error;
      const remoteSessions = remote.data || [];
      const combined = localSession
        ? [localSession, ...remoteSessions.filter((item) => item.clientSessionId !== localSession.clientSessionId)]
        : remoteSessions;
      setSessionGroups(groupAssistantSessions(combined));
    } catch (error) {
      console.error('[dashboard] Could not load assistant sessions:', error);
      setSessionsError(
        navigator.onLine === false
          ? 'You appear to be offline. Local session recovery is still available.'
          : 'Your saved sessions could not be loaded. You can try again in a moment.',
      );
      // A local Electron snapshot is still useful while offline or before a
      // migration has been applied.
      try {
        const localSnapshot = await window.app?.session?.get?.();
        const localSession = displaySessionFromSnapshot(localSnapshot);
        setSessionGroups(localSession ? groupAssistantSessions([localSession]) : []);
      } catch {
        setSessionGroups([]);
      }
    } finally {
      setSessionsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let mounted = true;
    void refreshSessions();
    const unsubscribe = window.app?.session?.onState?.((snapshot) => {
      if (!mounted) return;
      const status = snapshot?.status || 'idle';
      setSessionStatus(status);
      setSessionInProgress(['starting', 'active', 'capturing', 'thinking', 'responding', 'paused'].includes(status));
      const mapped = displaySessionFromSnapshot(snapshot);
      if (mapped) {
        mergeSession(mapped);
        if (userId && snapshot.status !== 'idle') {
          void persistAssistantSnapshot(userId, snapshot).then((result) => {
            if (result.ok && result.data) mergeSession(result.data);
          });
        }
        setSelectedSession((current) => {
          if (current && current.clientSessionId === mapped.clientSessionId) {
            return { ...current, ...mapped };
          }
          return current;
        });
      }
    });
    return () => {
      mounted = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [mergeSession, refreshSessions, userId]);

  const handleToggleDetectable = () => {
    const previousDetectable = detectable;
    const nextDetectable = !detectable;
    setDetectable(nextDetectable);
    Promise.resolve(window.app?.overlay?.setProtection?.(!nextDetectable)).catch(() => {
      setDetectable(previousDetectable);
    });
  };

  const performRelaunch = async () => {
    if (relaunching) return;
    setRestartConfirmOpen(false);
    setRelaunching(true);
    try {
      // Persist and close an active session before the process exits so the
      // conversation is recoverable from history after the restart.
      if (sessionInProgress) {
        await window.app?.session?.stop?.();
        await window.app?.overlay?.close?.();
      }
    } catch (error) {
      console.warn('[app] Could not stop the session before restart:', error);
    }
    try {
      const result = await window.app?.relaunch?.();
      if (result && result.ok === false) setRelaunching(false);
    } catch {
      setRelaunching(false);
    }
  };

  const handleRelaunch = () => {
    if (relaunching) return;
    if (sessionInProgress) {
      setRestartConfirmOpen(true);
      return;
    }
    void performRelaunch();
  };

  const handleToggleSession = async () => {
    if (sessionStatus === 'paused') {
      const resumed = await window.app?.session?.resume?.();
      if (resumed?.ok) {
        setSessionInProgress(true);
        setSessionStatus('active');
        await window.app?.overlay?.open?.();
      }
      return;
    }
    if (sessionInProgress) {
      setSessionInProgress(false);
      setSessionStatus('stopped');
      await window.app?.session?.stop?.();
      await window.app?.overlay?.close?.();
    } else {
      setSessionInProgress(true);
      try {
        await onStart?.();
      } catch {
        setSessionInProgress(false);
        setSessionStatus('error');
      }
    }
  };

  const handleBackToSessions = () => {
    sessionDetailRequest.current += 1;
    setSelectedSessionId(null);
    setSelectedSession(null);
    setMeetingTab('summary');
    setMeetingQuestion('');
  };

  const handleDeleteSession = async (sessionId) => {
    if (selectedSessionId === sessionId) handleBackToSessions();
    setSessionGroups((prev) =>
      prev
        .map((group) => ({
          ...group,
          sessions: group.sessions.filter((s) => s.id !== sessionId),
        }))
        .filter((group) => group.sessions.length > 0)
    );
    const result = await deleteAssistantSession(sessionId, userId);
    if (!result.ok) {
      setSessionsError(result.error?.message || 'The session could not be deleted.');
      void refreshSessions();
    }
  };

  const handleOpenSession = async (session) => {
    const requestId = ++sessionDetailRequest.current;
    setSelectedSessionId(session.id);
    setSelectedSession(session);
    setMeetingTab('summary');
    setMeetingNotes(session.summary || '');
    setMeetingQuestion('');
    if (session.isSample) return;
    const detail = await getAssistantSession(session.id, userId);
    if (requestId === sessionDetailRequest.current && detail.data) {
      setSelectedSession(detail.data);
      setMeetingNotes(detail.data.summary || '');
    }
  };

  const selectedSessionGroup = sessionGroups.find((group) =>
    group.sessions.some((session) => session.id === selectedSessionId)
  );

  const handleResumeSession = async () => {
    if (!selectedSession) return;
    setSessionInProgress(true);
    setSessionStatus('starting');
    setSessionsError('');
    try {
      const result = await window.app?.session?.resume?.({
        ...(selectedSession.isSample ? {} : {
          sessionId: selectedSession.id,
          clientSessionId: selectedSession.clientSessionId,
        }),
        title: selectedSession.title,
        restore: {
          title: selectedSession.title,
          transcript: selectedSession.transcript,
          transcriptSegments: selectedSession.transcriptSegments,
          messages: selectedSession.messages,
        },
      });
      if (!result?.ok) throw new Error(result?.error || 'The session could not be resumed.');

      const snapshot = result.snapshot;
      const overlayResult = await window.app?.overlay?.open?.({
        resumeSessionId: snapshot?.clientSessionId || selectedSession.clientSessionId,
        sessionId: snapshot?.id || selectedSession.id,
      });
      if (!overlayResult?.ok) throw new Error(overlayResult?.error || 'The overlay could not be opened.');

      setSessionStatus(snapshot?.status || 'active');
      setSessionInProgress(true);
    } catch (error) {
      setSessionInProgress(false);
      setSessionStatus('error');
      setSessionsError(error?.message || 'The session could not be resumed.');
    }
  };

  const handleSummaryCommit = async (summary) => {
    if (!selectedSession) return;
    const nextSummary = String(summary || '');
    setSelectedSession((current) => current ? { ...current, summary: nextSummary } : current);
    setMeetingNotes(nextSummary);
    if (selectedSession.isSample) return;

    const result = await updateAssistantSummary(selectedSession.id, userId, nextSummary);
    if (!result.ok) {
      setSessionsError(result.error?.message || 'The summary could not be saved.');
      return;
    }
    setSessionGroups((groups) => groups.map((group) => ({
      ...group,
      sessions: group.sessions.map((session) => (
        session.id === selectedSession.id ? { ...session, summary: nextSummary } : session
      )),
    })));
  };

  const handleAskAboutSession = async (question) => {
    if (!selectedSession || isQuestionLoading) return;
    setIsQuestionLoading(true);
    setSessionsError('');
    try {
      const result = await window.app?.session?.ask?.({
        ...(selectedSession.isSample ? {} : {
          sessionId: selectedSession.id,
          clientSessionId: selectedSession.clientSessionId,
        }),
        question,
        transcriptData: selectedSession.transcript,
        messages: selectedSession.messages,
      });
      if (!result?.ok) throw new Error(result?.error || result?.message || 'The assistant could not answer.');
      const currentMessages = selectedSession.messages || [];
      const nextSequence = currentMessages.reduce((max, message) => Math.max(max, Number(message.sequence) || 0), -1) + 1;
      const nextMessages = [
        ...currentMessages,
        { id: `dashboard-${Date.now()}-q`, sequence: nextSequence, role: 'user', content: question, createdAt: new Date().toISOString() },
        { id: `dashboard-${Date.now()}-a`, sequence: nextSequence + 1, role: 'assistant', content: result.answer || '', createdAt: new Date().toISOString() },
      ];
      setSelectedSession((current) => current ? { ...current, messages: nextMessages } : current);
      setMeetingQuestion('');
      if (!selectedSession.isSample) {
        await appendAssistantMessages(selectedSession.id, userId, nextMessages.slice(-2));
      }
    } catch (error) {
      setSessionsError(error?.message || 'The assistant could not answer.');
    } finally {
      setIsQuestionLoading(false);
    }
  };

  const handleCopyTranscript = async () => {
    if (!selectedSession?.transcript) return;
    try {
      await navigator.clipboard?.writeText(selectedSession.transcript);
    } catch {
      // Clipboard access can be unavailable in the desktop shell.
    }
  };

  const closeSettings = useCallback(() => setSettingsTab(null), []);
  const accountName = getAccountName(userSession?.user);
  const showTopbarProfile = !isSidebarOpen && !settingsTab && !selectedSession;
  const profileAvatar = avatarUrl && avatarUrl !== failedAvatarUrl ? (
    <img src={avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setFailedAvatarUrl(avatarUrl)} />
  ) : (
    <UserIcon />
  );
  const query = searchQuery.trim().toLowerCase();
  const visibleGroups = query
    ? sessionGroups.map((group) => ({
      ...group,
      sessions: group.sessions.filter((session) => session.title?.toLowerCase().includes(query)),
    })).filter((group) => group.sessions.length > 0)
    : sessionGroups;

  return (
    <main className={`dashboard-root${isSidebarOpen ? ' is-sidebar-open' : ''}`} aria-label="Dashboard">
      <div className="dashboard-canvas-wrap">
        <nav
          id="dashboard-sidebar"
          className="dashboard-sidebar"
          aria-label="Dashboard navigation"
          inert={!isSidebarOpen}
        >
          <div className="dashboard-sidebar-inner">
            {isSidebarOpen && (
              <div className="dashboard-sidebar-profile">
                <span className="dashboard-sidebar-avatar" aria-hidden="true">{profileAvatar}</span>
                <span className="dashboard-sidebar-profile-name" title={accountName}>{accountName}</span>
              </div>
            )}
            <button
              type="button"
              className="dashboard-sidebar-link"
              aria-current={selectedSession || settingsTab ? undefined : 'page'}
              onClick={() => {
                closeSettings();
                handleBackToSessions();
              }}
            >
              <HomeIcon />
              <span className="dashboard-sidebar-label">Home</span>
            </button>

            <SettingsNavigation
              activeTab={settingsTab}
              onContactSupport={() => setIsSupportOpen(true)}
              onTabChange={(tab) => {
                setSettingsTab(tab);
              }}
              onSignOut={() => {
                closeSettings();
                onSignOut?.();
              }}
            />
          </div>
        </nav>
        <section
          className={`dashboard-canvas ${settingsTab ? 'has-settings-tab' : ''} ${!settingsTab && selectedSession ? 'is-session-view' : ''} ${!settingsTab && !detectable && !selectedSession ? 'is-undetectable' : ''}`}
          aria-label={settingsTab ? 'Dashboard settings' : selectedSession ? 'Lecture breakdown' : 'Main canvas'}
        >
          <div className="dashboard-topbar">
            <div className="dashboard-navigation-controls">
              <button
                type="button"
                className={showTopbarProfile ? 'topbar-sidebar-toggle has-profile' : 'topbar-sidebar-toggle'}
                aria-label={isSidebarOpen ? 'Close dashboard sidebar' : 'Open dashboard sidebar'}
                title={isSidebarOpen ? 'Close dashboard sidebar' : 'Open dashboard sidebar'}
                aria-controls="dashboard-sidebar"
                aria-expanded={isSidebarOpen}
                onClick={() => setIsSidebarOpen((open) => !open)}
              >
                {showTopbarProfile ? (
                  <span className="topbar-profile-icon" aria-hidden="true">{profileAvatar}</span>
                ) : (
                  <SidebarToggleIcon />
                )}
              </button>
              {showTopbarProfile && (
                <span className="canvas-account-name">{accountName}</span>
              )}
            </div>
            {!settingsTab && selectedSession && (
              <button
                type="button"
                className="win-btn session-back-btn"
                aria-label="Back to sessions"
                title="Back to sessions"
                onClick={handleBackToSessions}
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="17" x2="3" y1="10" y2="10" />
                  <polyline points="8 5 3 10 8 15" />
                </svg>
              </button>
            )}
            {!settingsTab && !selectedSession && (
              <label className="dashboard-session-search">
                <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <circle cx="8.5" cy="8.5" r="4.5" />
                  <path d="m12 12 4 4" strokeLinecap="round" />
                </svg>
                <input type="search" aria-label="Search sessions" placeholder="Search sessions…" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
              </label>
            )}
            <div className="dashboard-win-controls" role="group" aria-label="Window controls">
              <button
                type="button"
                className="win-btn win-btn-minimize"
                aria-label="Minimize"
                title="Minimize"
                onClick={() => win?.minimize()}
              >
                <svg width="11" height="1" viewBox="0 0 11 1" fill="currentColor" aria-hidden="true">
                  <rect width="11" height="1" rx="0.5" />
                </svg>
              </button>
              <button
                type="button"
                className="win-btn"
                aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
                title={isMaximized ? 'Restore window' : 'Maximize window'}
                onClick={() => win?.toggleMaximize?.()}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
                  {isMaximized ? (
                    <path d="M4.5 3.5v-2h6v6h-2 M1.5 4.5h6v6h-6z" />
                  ) : (
                    <rect x="1.5" y="1.5" width="9" height="9" />
                  )}
                </svg>
              </button>
              <button
                type="button"
                className="win-btn win-btn-close"
                aria-label="Close"
                title="Close"
                onClick={() => win?.close()}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
                  <path d="M1 1l8 8M9 1L1 9" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
        <SettingsPane
          activeTab={settingsTab}
          onClose={closeSettings}
          session={userSession}
          detectable={detectable}
          onToggleDetectable={handleToggleDetectable}
          trayAvailable={trayAvailable}
          restartRequired={restartRequired}
          onRestart={handleRelaunch}
          relaunching={relaunching}
        />
        {!settingsTab && (selectedSession ? (
          <MeetingDetail
            key={selectedSession.id}
            session={selectedSession}
            date={selectedSessionGroup?.date || selectedSession.date || ''}
            activeTab={meetingTab}
            onTabChange={setMeetingTab}
            notes={meetingNotes}
            onNotesChange={setMeetingNotes}
            question={meetingQuestion}
            onQuestionChange={setMeetingQuestion}
            onResume={handleResumeSession}
            onAsk={handleAskAboutSession}
            onCopyTranscript={handleCopyTranscript}
            onSummaryCommit={handleSummaryCommit}
            isAsking={isQuestionLoading}
            isResuming={sessionStatus === 'starting'}
            errorMessage={sessionsError}
          />
        ) : (
          <>
          {/* Inner top bar styled like reference image */}
          <header className="canvas-topbar">
            <div className="canvas-topbar-inner">
              <div className="canvas-hero-row">
                <div className="canvas-brand-group">
                  <div className="canvas-brand-actions">
                    <h1 className="canvas-title">HeySolvely</h1>
                    <button
                      type="button"
                      className={`canvas-toggle-pill ${!detectable ? 'is-active' : ''}`}
                      onClick={handleToggleDetectable}
                      aria-label={`Toggle screen-share protection (currently ${detectable ? 'off' : 'on'})`}
                    >
                      {detectable ? <EyeIcon /> : <EyeClosedIcon />}
                      <span className="toggle-label">{detectable ? 'Detectable' : 'Undetectable'}</span>
                      <span className={`toggle-track ${!detectable ? 'is-on' : ''}`}>
                        <span className="toggle-thumb" />
                      </span>
                    </button>
                  </div>

                  <p className="canvas-subtitle">
                    <button type="button" className="canvas-subtitle-link" onClick={onStart}>
                      Take a screenshot
                    </button>{' '}
                    or record your screen to get started.
                  </p>
                </div>

                <div className="canvas-start-group">
                  <button
                    type="button"
                    className={sessionInProgress ? 'btn-primary is-in-progress' : 'btn-primary'}
                    onClick={handleToggleSession}
                    disabled={starting}
                    aria-label={sessionInProgress ? 'Session in progress' : starting ? 'Starting...' : 'Start Solvely'}
                  >
                    {sessionInProgress ? 'Session in progress' : starting ? 'Starting...' : 'Start Solvely'}
                    {!sessionInProgress && <PrimaryButtonChevron />}
                  </button>
                  {sessionInProgress && (
                    <span className="canvas-start-note">
                      {sessionStatus === 'paused' ? 'Paused · click to resume' : 'Click to stop'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </header>

          {/* Canvas body content */}
          <div className="canvas-body">
            {import.meta.env.DEV && (
              <button type="button" className="meeting-action-btn" onClick={() => void handleOpenSession(sampleSession)}>
                Preview sample session
              </button>
            )}
            {sessionsLoading ? (
              <div className="session-empty-state">
                <p className="session-empty-title">Loading sessions…</p>
                <p className="session-empty-subtitle">Syncing your saved assistant sessions.</p>
              </div>
            ) : sessionsError && sessionGroups.length === 0 ? (
              <div className="session-empty-state">
                <p className="session-empty-title">Sessions are temporarily unavailable</p>
                <p className="session-empty-subtitle">{sessionsError}</p>
                <button type="button" className="meeting-action-btn" onClick={() => void refreshSessions()}>
                  <RefreshIcon />
                  <span>Try again</span>
                </button>
              </div>
            ) : query && visibleGroups.length === 0 ? (
              <div className="session-empty-state">
                <p className="session-empty-title">No matching sessions</p>
              </div>
            ) : sessionGroups.length === 0 ? (
              <div className="session-empty-state">
                <p className="session-empty-title">No sessions recorded yet</p>
                <p className="session-empty-subtitle">
                      Start a session or take a screenshot to begin solving. Your past sessions, questions, and solutions will appear here.
                </p>
              </div>
            ) : (
              <div className="session-groups">
                {visibleGroups.map((group) => (
                  <section key={group.date} className="session-group" aria-label={group.date}>
                    <h2 className="session-group-date">{group.date}</h2>
                    <div className="session-list" role="list">
                      {group.sessions.map((session) => (
                        <div
                          key={session.id}
                          className="session-row"
                          role="listitem"
                          tabIndex={0}
                          onClick={() => handleOpenSession(session)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              handleOpenSession(session);
                            }
                          }}
                        >
                          <span className="session-title">{session.title}</span>
                          <div className="session-meta">
                            <span className="session-duration-badge">{session.duration}</span>
                            <span className="session-time">{session.time}</span>
                            <button
                              type="button"
                              className="session-action-btn session-trash-btn"
                              aria-label="Delete session"
                              title="Delete session"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSession(session.id);
                              }}
                            >
                              <TrashFilled />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
          </>
        ))}
        </section>
      </div>

      {isSupportOpen && (
        <ContactSupportDialog onClose={() => setIsSupportOpen(false)} />
      )}

      {restartRequired && (
        <div className="restart-toast" role="status" aria-live="polite">
          <span className="restart-toast-dot" aria-hidden="true" />
          <div className="restart-toast-text">
            <strong>Restart required</strong>
            <span>Your display and window settings will apply on the next launch.</span>
          </div>
          <button
            type="button"
            className="restart-toast-btn"
            onClick={handleRelaunch}
            disabled={relaunching}
          >
            {relaunching ? 'Restarting…' : 'Restart now'}
          </button>
        </div>
      )}

      {restartConfirmOpen && (
        <div
          className="restart-confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restart-confirm-title"
          onClick={() => setRestartConfirmOpen(false)}
        >
          <div className="restart-confirm-card" onClick={(event) => event.stopPropagation()}>
            <div className="restart-confirm-title" id="restart-confirm-title">Restart HeySolvely?</div>
            <p className="restart-confirm-text">
              A session is in progress. Restarting will stop it and close the overlay. Your
              conversation is saved to history.
            </p>
            <div className="restart-confirm-actions">
              <button
                type="button"
                className="restart-confirm-btn is-secondary"
                onClick={() => setRestartConfirmOpen(false)}
                disabled={relaunching}
              >
                Cancel
              </button>
              <button
                type="button"
                className="restart-confirm-btn is-primary"
                onClick={performRelaunch}
                disabled={relaunching}
              >
                {relaunching ? 'Restarting…' : 'Restart anyway'}
              </button>
            </div>
          </div>
        </div>
      )}

    </main>
  );
}
