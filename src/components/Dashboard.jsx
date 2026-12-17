import { useCallback, useEffect, useRef, useState } from 'react';
import SettingsPane, { ContactSupportDialog, SETTINGS_TABS, SettingsNavigation, UserIcon, getAccountName } from './SettingsModal.jsx';
import { useAppLanguage } from '../../shared/AppLanguageProvider.jsx';
import PrimaryButtonChevron from './PrimaryButtonChevron.jsx';
import { SessionSummary, SessionTranscript } from './SessionReviewText.jsx';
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

function Magnifier() {
  return (
    <svg width="15" height="15" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
      <path d="M11.1083 11.1083a.75.75 0 0 1 1.0606 0l4.1114 4.1114a.75.75 0 0 1-1.0606 1.0606l-4.1114-4.1114a.75.75 0 0 1 0-1.0606Z" />
      <path fillRule="evenodd" d="M1.5 7.75a6.25 6.25 0 1 1 12.5 0 6.25 6.25 0 0 1-12.5 0ZM7.75 3a4.75 4.75 0 1 0 0 9.5 4.75 4.75 0 0 0 0-9.5Z" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="m10 6.105-7 4.648v3.246c0 2.206 1.794 4 4 4h2v-3a1 1 0 0 1 2 0v3h2c2.206 0 4-1.794 4-4v-3.217z" />
      <path d="m17.499 8.5c-.19 0-.383-.054-.554-.168L10 3.702l-6.945 4.63a1 1 0 0 1-1.11-1.664l7.5-5a1 1 0 0 1 1.109 0l7.5 5a1 1 0 0 1-.555 1.832Z" />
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
    <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
      <path d="M15.008,6.083l.881-1.441c.216-.354,.105-.815-.248-1.031-.354-.215-.815-.105-1.031,.248l-.907,1.482c-.678-.331-1.388-.588-2.124-.769l.333-1.655c.082-.406-.182-.802-.587-.883-.405-.078-.802,.181-.883,.587l-.339,1.685c-.364-.037-.732-.057-1.103-.057s-.739,.02-1.103,.057l-.339-1.685c-.082-.406-.48-.666-.883-.587-.406,.082-.669,.477-.587,.883l.333,1.655c-.736,.181-1.446,.438-2.124,.769l-.907-1.482c-.215-.353-.677-.463-1.031-.248-.353,.216-.464,.678-.248,1.031l.881,1.441c-.594,.402-1.154,.867-1.668,1.392-.29,.295-.285,.771,.011,1.061,.295,.29,.77,.285,1.061-.011,1.754-1.789,4.1-2.774,6.605-2.774s4.851,.985,6.605,2.774c.147,.15,.341,.225,.536,.225,.189,0,.379-.071,.525-.214,.296-.29,.301-.765,.011-1.061-.515-.525-1.074-.99-1.668-1.392Z" />
      <circle cx="9" cy="10.5" r="3.5" />
    </svg>
  );
}

function EyeClosedIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
      <path d="M16.666,6.734c-.295-.29-.77-.285-1.061,.011-1.754,1.789-4.1,2.774-6.605,2.774s-4.851-.985-6.605-2.774c-.29-.295-.765-.3-1.061-.011-.296,.29-.301,.765-.011,1.061,.515,.525,1.074,.99,1.669,1.393l-.881,1.441c-.216,.353-.105,.815,.249,1.031,.122,.075,.257,.11,.391,.11,.252,0,.499-.127,.64-.359l.906-1.482c.678,.331,1.388,.588,2.124,.769l-.333,1.655c-.082,.406,.182,.802,.587,.883,.05,.01,.1,.015,.149,.015,.35,0,.663-.246,.734-.602l.339-1.685c.364,.037,.732,.057,1.103,.057s.739-.02,1.103-.057l.339,1.685c.072,.356,.385,.602,.734,.602,.049,0,.099-.005,.149-.015,.406-.082,.669-.477,.587-.883l-.333-1.655c.736-.181,1.446-.438,2.124-.769l.906,1.482c.141,.231,.388,.359,.64,.359,.134,0,.269-.036,.391-.11,.354-.216,.465-.678,.249-1.031l-.881-1.441c.594-.403,1.154-.867,1.669-1.393,.29-.295,.285-.771-.011-1.061Z" />
    </svg>
  );
}

function StartWindowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d="m14,3H6c-1.657,0-3,1.343-3,3v2h14v-2c0-1.657-1.343-3-3-3Zm-8,3c-.552,0-1-.448-1-1s.448-1,1-1,1,.448,1,1-.448,1-1,1Zm3,0c-.552,0-1-.448-1-1s.448-1,1-1,1,.448,1,1-.448,1-1,1Z" />
      <rect x="3" y="3" width="14" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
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
  const { locale, t } = useAppLanguage();
  const [editingSummary, setEditingSummary] = useState(false);
  const questionInputRef = useRef(null);
  const dateLabel = session.startedAt
    ? new Date(session.startedAt).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' })
    : session.dateLabel || date.replace(/^[^,]+,\s*/, '');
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
            <div className="meeting-tabs" role="tablist" aria-label={t('Lecture details')}>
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
                  {t(label)}
                </button>
              ))}
            </div>

            {activeTab === 'summary' && <div className="meeting-detail-actions">
              <button type="button" className="meeting-action-btn" onClick={handleCopySummary} disabled={!hasSummary}>
                <CopyIcon />
                <span>{t('Copy summary')}</span>
              </button>
            </div>}
            {activeTab === 'transcript' && session.transcript?.trim() && (
              <div className="meeting-detail-actions">
                <button type="button" className="meeting-action-btn" onClick={onCopyTranscript}>
                  <CopyIcon />
                  <span>{t('Copy transcript')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="meeting-detail-scroll" tabIndex={0} role="region" aria-label={t('Saved session content')}>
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
                  placeholder={t('Write your session notes…')}
                  aria-label={t('Session notes')}
                />
              ) : hasSummary ? (
                <div
                  className="meeting-summary-editable"
                  role="button"
                  tabIndex={0}
                  onClick={startSummaryEdit}
                  onKeyDown={handleSummaryKeyDown}
                  aria-label={t('Click to edit session summary')}
                  title={t('Click to edit')}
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
                  aria-label={t('Click to add session notes')}
                >
                  {t('No summary yet. Click here to add notes.')}
                </p>
              )}
            </div>
          )}

          {activeTab === 'transcript' && (
            <div className="meeting-content-panel">
              {session.transcript?.trim() ? (
                <SessionTranscript session={session} />
              ) : (
                <p className="meeting-empty-copy">{t('No transcript is available for this session yet.')}</p>
              )}
            </div>
          )}

          {activeTab === 'conversation' && (
            <div className="meeting-content-panel meeting-conversation">
              {session.messages?.length ? session.messages.map((message) => (
                <article key={message.id ?? message.sequence} className="meeting-message">
                  <strong>{message.role === 'user' ? t('You') : 'HeySolvely'}</strong>
                  <p dir="auto">{message.content}</p>
                </article>
              )) : <p className="meeting-empty-copy">{t('No conversation was saved for this session.')}</p>}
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
            <span>{t(isResuming ? 'Resuming…' : 'Resume Session')}</span>
          </button>
          <form className="meeting-question-form" onSubmit={handleAsk}>
            <input
              ref={questionInputRef}
              type="text"
              value={question}
              onChange={(event) => onQuestionChange(event.target.value)}
              placeholder={t('Ask about this session...')}
              aria-label={t('Ask about this session')}
            />
            <button type="submit" className={`meeting-send-btn${isAsking ? ' is-loading' : ''}`} aria-label={t('Ask about this session')} aria-busy={isAsking} disabled={isAsking}>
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

export default function Dashboard({ onStart, starting = false, onSignOut, onAccountDeleted, userSession }) {
  const { locale, t } = useAppLanguage();
  const [deletePrompt, setDeletePrompt] = useState(null);
  const [deleteSeconds, setDeleteSeconds] = useState(8);
  const deleteDialog = useRef(null);

  useEffect(() => {
    if (!deletePrompt) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deletePrompt.deadline - Date.now()) / 1000));
      setDeleteSeconds(seconds);
      if (!seconds) window.clearInterval(timer);
    }, 100);
    return () => window.clearInterval(timer);
  }, [deletePrompt]);

  useEffect(() => {
    if (deletePrompt && deleteSeconds === 0 && !deleteDialog.current?.open) {
      deleteDialog.current?.showModal();
    }
  }, [deletePrompt, deleteSeconds]);
  const [overlayShortcut, setOverlayShortcut] = useState('');

  useEffect(() => {
    const keybinds = window.app?.keybinds;
    if (!keybinds) return;
    let current = true;
    const update = (bindings) => {
      if (current) setOverlayShortcut(bindings?.toggleOverlay || '');
    };
    const unsubscribe = keybinds.onUpdated(update);
    void keybinds.get().then(update).catch(() => {});
    return () => {
      current = false;
      unsubscribe();
    };
  }, []);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);
  const [hasVerifiedProSubscription, setHasVerifiedProSubscription] = useState(false);
  const accountMetadata = userSession?.user?.user_metadata;
  const avatarUrl = [accountMetadata?.avatar_url, accountMetadata?.picture]
    .find((url) => typeof url === 'string' && url.startsWith('https://'));
  const [detectable, setDetectable] = useState(false);
  const [visibilityBusy, setVisibilityBusy] = useState(false);
  const [visibilityError, setVisibilityError] = useState('');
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
  const searchDialog = useRef(null);
  useEffect(() => win?.onMaximizedChange?.(setIsMaximized), [win]);

  useEffect(() => {
    let mounted = true;
    let receivedUpdate = false;

    const applyVisibilityState = (state) => {
      if (!mounted || !state) return;
      if (typeof state.undetectable === 'boolean') setDetectable(!state.undetectable);
      if (typeof state.restartRequired === 'boolean') setRestartRequired(state.restartRequired);
      if (typeof state.trayAvailable === 'boolean') setTrayAvailable(state.trayAvailable);
    };

    const unsub = window.app?.privacy?.onVisibilityChanged?.((state) => {
      receivedUpdate = true;
      applyVisibilityState(state);
    });
    void (async () => {
      try {
        const state = await window.app?.privacy?.getVisibility?.();
        if (!receivedUpdate) applyVisibilityState(state);
      } catch {
        // Older preload builds do not expose the visibility API.
      }
    })();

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

  const handleToggleDetectable = async () => {
    if (visibilityBusy) return;
    setVisibilityBusy(true);
    setVisibilityError('');
    try {
      const result = await window.app?.overlay?.setProtection?.(detectable);
      if (!result?.ok || typeof result.undetectable !== 'boolean') throw new Error('Visibility update unavailable');
      setDetectable(!result.undetectable);
    } catch {
      setVisibilityError('Could not change window visibility.');
    } finally {
      setVisibilityBusy(false);
    }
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

  const requestSessionDeletion = (sessionId) => {
    if (deletePrompt?.sessionId === sessionId) return;
    setDeleteSeconds(8);
    setDeletePrompt({ sessionId, deadline: Date.now() + 8000 });
  };

  const confirmSessionDeletion = async () => {
    if (!deletePrompt) return;
    if (Date.now() < deletePrompt.deadline || deleteSeconds > 0) return;
    const { sessionId } = deletePrompt;
    deleteDialog.current?.close();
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
    let resumed = false;
    setSessionInProgress(true);
    setSessionStatus('starting');
    setSessionsError('');
    try {
      const result = await window.app?.session?.resume?.({
        sessionId: selectedSession.id,
        clientSessionId: selectedSession.clientSessionId,
        title: selectedSession.title,
        restore: {
          title: selectedSession.title,
          transcript: selectedSession.transcript,
          transcriptSegments: selectedSession.transcriptSegments,
          messages: selectedSession.messages,
        },
      });
      if (!result?.ok) throw new Error(result?.error || 'The session could not be resumed.');
      resumed = true;

      const snapshot = result.snapshot;
      const overlayResult = await window.app?.overlay?.open?.({
        resumeSessionId: snapshot?.clientSessionId || selectedSession.clientSessionId,
        sessionId: snapshot?.id || selectedSession.id,
      });
      if (!overlayResult?.ok) throw new Error(overlayResult?.error || 'The overlay could not be opened.');

      setSessionStatus(snapshot?.status || 'active');
      setSessionInProgress(true);
    } catch (error) {
      if (resumed) await window.app?.session?.stop?.().catch(() => {});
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
        sessionId: selectedSession.id,
        clientSessionId: selectedSession.clientSessionId,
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
      await appendAssistantMessages(selectedSession.id, userId, nextMessages.slice(-2));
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

  useEffect(() => {
    let active = true;
    const request = window.app?.settings?.getProAccess?.();
    if (!request) {
      setHasVerifiedProSubscription(false);
      return () => { active = false; };
    }
    request.then((value) => { if (active) setHasVerifiedProSubscription(value === true); })
      .catch(() => { if (active) setHasVerifiedProSubscription(false); });
    return () => { active = false; };
  }, [userSession?.access_token]);

  const closeSettings = useCallback(() => setSettingsTab(null), []);
  const accountName = getAccountName(userSession?.user);
  const metadataPlan = String(accountMetadata?.plan || accountMetadata?.subscription_plan || '').toLowerCase();
  const metadataSubscriptionStatus = String(accountMetadata?.subscription_status || accountMetadata?.subscriptionStatus || '').toLowerCase();
  const hasProSubscription = hasVerifiedProSubscription || (
    ['active', 'trialing'].includes(metadataSubscriptionStatus)
    && metadataPlan !== ''
    && !['free', 'basic', 'none'].includes(metadataPlan)
  );
  const profileAvatar = avatarUrl && avatarUrl !== failedAvatarUrl ? (
    <img src={avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setFailedAvatarUrl(avatarUrl)} />
  ) : (
    <UserIcon />
  );
  const normalizeSearch = (value) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const query = normalizeSearch(searchQuery.trim());
  const matchesSearch = (label) => normalizeSearch(label).includes(query);
  const searchSections = [
    { label: t('Actions'), items: [
      { label: t('View sessions'), Icon: HomeIcon, run: () => { closeSettings(); handleBackToSessions(); } },
      ...(!starting && !sessionInProgress ? [{ label: t('Start Solvely'), Icon: StartWindowIcon, run: handleToggleSession }] : []),
    ].filter(({ label }) => matchesSearch(label)) },
    { label: t('Settings'), items: SETTINGS_TABS.filter(({ label }) => matchesSearch(t(label)) || matchesSearch(label))
      .map(({ label, id, Icon }) => ({ label: t(label), id, Icon, run: () => setSettingsTab(id) })) },
    { label: t('Saved sessions'), items: sessionGroups.flatMap(({ sessions }) => sessions)
      .filter(({ title }) => matchesSearch(title)).slice(0, 12)
      .map((session) => ({ label: session.title, id: session.id, Icon: Magnifier, run: () => {
        closeSettings();
        void handleOpenSession(session);
      } })) },
  ].filter(({ items }) => items.length);
  const startLabel = t(sessionInProgress ? 'Session in progress' : starting ? 'Starting...' : 'Start Solvely');
  const formatSessionDate = (timestamp, fallback) => timestamp
    ? new Date(timestamp).toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    : fallback;

  return (
    <main className={`dashboard-root${isSidebarOpen ? ' is-sidebar-open' : ''}`} aria-label={t('Dashboard')}>
      <dialog
        ref={deleteDialog}
        className="dashboard-search-dialog session-delete-dialog"
        aria-labelledby="session-delete-title"
        onClose={() => setDeletePrompt(null)}
      >
        <h2 id="session-delete-title">{t('Do you want to delete this session?')}</h2>
        <div className="session-delete-actions">
          <button type="button" onClick={() => deleteDialog.current?.close()}>{t('Cancel')}</button>
          <button type="button" className="btn-primary" onClick={() => void confirmSessionDeletion()}>{t('Delete')}</button>
        </div>
      </dialog>
      <dialog
        ref={searchDialog}
        className="dashboard-search-dialog"
        aria-label={t('Search Solvely')}
        onClose={() => setSearchQuery('')}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
          if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
            event.currentTarget.close();
          }
        }}
      >
        <form method="dialog" className="dashboard-search-field" onSubmit={(event) => {
          event.preventDefault();
          const first = searchSections[0]?.items[0];
          if (!first) return;
          searchDialog.current?.close();
          void first.run();
        }}>
          <Magnifier />
          <input type="search" aria-label={t('Search sessions and settings')} placeholder={t('Search sessions and settings…')} autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
        </form>
        <div className="dashboard-search-results">
          {searchSections.map(({ label, items }) => (
            <section key={label}>
              <h2>{label}</h2>
              {items.map(({ label, id, Icon, run }) => (
                <button type="button" className="dashboard-search-result" key={id ?? label} onClick={() => {
                  searchDialog.current?.close();
                  void run();
                }}>
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </section>
          ))}
          {!searchSections.length && <p role="status">{t('No matching sessions, settings, or actions.')}</p>}
        </div>
      </dialog>
      <div className="dashboard-canvas-wrap">
        <nav
          id="dashboard-sidebar"
          className="dashboard-sidebar"
          aria-label={t('Dashboard navigation')}
        >
          <div className="dashboard-sidebar-inner">
            <div className="dashboard-sidebar-profile">
              <button
                type="button"
                className="dashboard-sidebar-avatar"
                aria-label={t(isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar')}
                title={t(isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar')}
                aria-expanded={isSidebarOpen}
                aria-controls="dashboard-sidebar"
                onClick={() => setIsSidebarOpen((open) => !open)}
              >
                {profileAvatar}
              </button>
              {isSidebarOpen && (
                <span className="dashboard-sidebar-profile-name" title={accountName}>
                  {accountName}
                  {hasProSubscription && <span className="dashboard-sidebar-pro-badge">Pro</span>}
                </span>
              )}
            </div>
            <button
              type="button"
              className="dashboard-sidebar-link"
              title={t('Home')}
              aria-current={selectedSession || settingsTab ? undefined : 'page'}
              onClick={() => {
                closeSettings();
                handleBackToSessions();
              }}
            >
              <HomeIcon />
              <span className="dashboard-sidebar-label">{t('Home')}</span>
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
          aria-label={t(settingsTab ? 'Dashboard settings' : selectedSession ? 'Lecture breakdown' : 'Main canvas')}
        >
          <div className="dashboard-topbar">
            {!settingsTab && selectedSession && (
              <button
                type="button"
                className="win-btn session-back-btn"
                aria-label={t('Back to sessions')}
                title={t('Back to sessions')}
                onClick={handleBackToSessions}
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="17" x2="3" y1="10" y2="10" />
                  <polyline points="8 5 3 10 8 15" />
                </svg>
              </button>
            )}
            <button type="button" className="dashboard-session-search" aria-haspopup="dialog" onClick={() => searchDialog.current?.showModal()}>
              <Magnifier />
              <span>{t('Search Solvely…')}</span>
            </button>
            <div className="dashboard-win-controls" role="group" aria-label={t('Window controls')}>
              <button
                type="button"
                className="win-btn win-btn-minimize"
                aria-label={t('Minimize')}
                title={t('Minimize')}
                onClick={() => win?.minimize()}
              >
                <svg width="11" height="1" viewBox="0 0 11 1" fill="currentColor" aria-hidden="true">
                  <rect width="11" height="1" rx="0.5" />
                </svg>
              </button>
              <button
                type="button"
                className="win-btn"
                aria-label={t(isMaximized ? 'Restore window' : 'Maximize window')}
                title={t(isMaximized ? 'Restore window' : 'Maximize window')}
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
                aria-label={t('Close')}
                title={t('Close')}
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
          onOpenBilling={() => setSettingsTab('billing')}
          onClose={closeSettings}
          session={userSession}
          onAccountDeleted={onAccountDeleted}
          detectable={detectable}
          visibilityBusy={visibilityBusy}
          visibilityError={visibilityError}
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
            date={formatSessionDate(selectedSession.startedAt, selectedSessionGroup?.date || selectedSession.date || '')}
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
                      disabled={visibilityBusy}
                      aria-pressed={!detectable}
                      aria-label={t(detectable ? 'Turn on screen-share protection' : 'Turn off screen-share protection')}
                    >
                      {detectable ? <EyeIcon /> : <EyeClosedIcon />}
                      <span className="toggle-label">{t(detectable ? 'Detectable' : 'Undetectable')}</span>
                      <span className={`toggle-track ${!detectable ? 'is-on' : ''}`}>
                        <span className="toggle-thumb" />
                      </span>
                    </button>
                  </div>
                  {visibilityError && <p className="settings-inline-error" role="status">{visibilityError}</p>}

                  <p className="canvas-subtitle">
                    {t('Overlay shortcut')}
                    {overlayShortcut && (
                      <kbd className="canvas-overlay-shortcut">
                        {overlayShortcut.split('+').map((key) => key === 'CommandOrControl' ? (window.app?.platform === 'darwin' ? 'Cmd' : 'Ctrl') : key).join(' + ')}
                      </kbd>
                    )}
                  </p>
                </div>

                <div className="canvas-start-group">
                  <button
                    type="button"
                    className={sessionInProgress ? 'btn-primary is-in-progress' : 'btn-primary'}
                    onClick={handleToggleSession}
                    disabled={starting}
                    aria-label={startLabel}
                  >
                    {startLabel}
                    {!sessionInProgress && <PrimaryButtonChevron />}
                  </button>
                  {sessionInProgress && (
                    <span className="canvas-start-note">
                      {t(sessionStatus === 'paused' ? 'Paused · click to resume' : 'Click to stop')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </header>

          {/* Canvas body content */}
          <div className="canvas-body">
            {sessionsLoading ? (
              <div className="session-empty-state">
                <p className="session-empty-title">{t('Loading sessions…')}</p>
                <p className="session-empty-subtitle">{t('Syncing your saved assistant sessions.')}</p>
              </div>
            ) : sessionsError && sessionGroups.length === 0 ? (
              <div className="session-empty-state">
                <p className="session-empty-title">{t('Sessions are temporarily unavailable')}</p>
                <p className="session-empty-subtitle">{sessionsError}</p>
                <button type="button" className="meeting-action-btn" onClick={() => void refreshSessions()}>
                  <RefreshIcon />
                  <span>{t('Try again')}</span>
                </button>
              </div>
            ) : sessionGroups.length === 0 ? (
              <div className="session-empty-state">
                <p className="session-empty-title">{t('No sessions recorded yet')}</p>
                <p className="session-empty-subtitle">
                  {t('Start a session or take a screenshot to begin solving. Your past sessions, questions, and solutions will appear here.')}
                </p>
              </div>
            ) : (
              <div className="session-groups">
                {sessionGroups.map((group) => (
                  <section key={group.date} className="session-group" aria-labelledby={`session-group-${group.sessions[0].id}`}>
                    <h2 id={`session-group-${group.sessions[0].id}`} className="session-group-date">{formatSessionDate(group.sessions[0].startedAt, group.date)}</h2>
                    <div className="session-list" role="list">
                      {group.sessions.map((session) => {
                        const confirming = deletePrompt?.sessionId === session.id;
                        const waiting = confirming && deleteSeconds > 0;
                        const deleteLabel = confirming && waiting
                          ? t('Delete available in {seconds} seconds', { seconds: deleteSeconds })
                          : t(confirming ? 'Confirm deletion' : 'Delete session');
                        return (
                        <div
                          key={session.id}
                          className={`session-row${confirming ? waiting ? ' is-delete-countdown' : ' is-delete-ready' : ''}`}
                          role="listitem"
                          tabIndex={0}
                          onClick={() => handleOpenSession(session)}
                          onKeyDown={(event) => {
                            if (confirming && event.key === 'Escape') {
                              setDeletePrompt(null);
                              return;
                            }
                            if (event.target !== event.currentTarget) return;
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
                              aria-label={deleteLabel}
                              title={deleteLabel}
                              aria-disabled={waiting}
                              onClick={(e) => {
                                e.stopPropagation();
                                requestSessionDeletion(session.id);
                              }}
                            >
                              {waiting ? <span>{deleteSeconds}s</span> : <TrashFilled />}
                            </button>
                          </div>
                        </div>
                        );
                      })}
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
