import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type { Session } from '@supabase/supabase-js';
import { normalizeTranscriptionLanguage } from '../shared/transcriptionLanguages.js';
import { useAppLanguage } from '../shared/AppLanguageProvider.jsx';
import GlassCard, { glassSurface } from './components/GlassCard';
import {
  XIcon,
  CopyIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  SendIcon,
  SettingsIcon,
  MoveOverlayIcon,
  ScrollChatIcon,
  TrashIcon,
  ShowHideOverlayIcon,
  EyeFilledIcon,
  EyeClosedIcon,
  SignatureIcon,
  MinusIcon,
  CheckCircleIcon,
  BoltFilled,
  DotsIcon,
  LogOutIcon,
  MenuRowIcon,
  OVERLAY_UI_ICON_SIZE,
  OVERLAY_SETTINGS_ICON_SIZE,
  PlayIcon,
  PauseIcon,
  StopIcon,
  MicIcon,
  CircleQuestionIcon,
} from './components/Icons';
import {
  DeepgramService,
  type DeepgramAudioOptions,
  type LectureAudioSource,
  type TranscriptionLanguage,
} from './lib/deepgram';
import { supabase, supabasePublishableKey } from './lib/supabase';
import SettingsModal from './components/SettingsModal';
import OverlaySelect from './components/OverlaySelect';
import LiveTranscriptText from './components/LiveTranscriptText';
import {
  DEFAULT_KEYBINDS,
  KEYBIND_DOWN_ARROW,
  type KeybindMap,
  humanizeAcceleratorPretty,
  formatMoveKeybinds,
  formatScrollKeybinds,
  eventMatchesAccelerator,
} from './lib/keybinds';
import {
  copyTextToClipboard,
  normalizeMathExpression,
  normalizeMessageForDisplay,
} from './lib/messageFormat';
import { hasPremiumAccess, resolveDevPremiumUnlock } from './lib/premiumAccess';
import {
  ASSISTANT_SESSION_EVENTS,
  type AssistantSessionSnapshot,
} from './lib/sessionProtocol';

// Safety interface for Electron
interface ElectronWindow extends Window {
  electron?: {
    ipcRenderer: {
      send: (channel: string, ...args: any[]) => void;
      invoke: (channel: string, ...args: any[]) => Promise<any>;
      on?: (channel: string, func: (...args: any[]) => void) => (() => void) | void;
    };
    clipboard?: {
      writeText: (text: string) => void;
    };
  };
}

declare const window: ElectronWindow;

const SESSION_TITLE_MAX_CHARS = 50;
const MIN_AUTO_SCAN_INTERVAL_SEC = 10;
const MAX_AUTO_SCAN_INTERVAL_SEC = 50;
const DEFAULT_AUTO_SCAN_INTERVAL_SEC = 10;
const AUTO_SCAN_MAX_REQUESTS_PER_SESSION = 30;
const AUTO_SCAN_MAX_IDLE_SCANS = 6;
const BILLING_WEB_ORIGIN = String(import.meta.env.VITE_BILLING_WEB_URL || 'https://www.heysolvely.com').replace(/\/+$/, '');
const AUTO_SCAN_PROMPT = `Auto-scan the selected screen for a new, clear question or useful piece of context. If there is nothing new to address, reply with exactly NO_NEW_QUESTION and nothing else. If there is a request, respond using the current response style and show only the useful answer or explanation. Do not mention this scan instruction.`;
const SUPABASE_USER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isPersistableUserId(value: unknown): value is string {
  return typeof value === 'string' && SUPABASE_USER_ID_PATTERN.test(value);
}

function fingerprintScreenImage(imageBase64: string): string {
  const sampleStep = Math.max(1, Math.floor(imageBase64.length / 4_096));
  let hash = 2_166_136_261;

  for (let index = 0; index < imageBase64.length; index += sampleStep) {
    hash ^= imageBase64.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }

  return `${imageBase64.length}:${hash >>> 0}`;
}

function ellipsizeSessionTitle(raw: string, max = SESSION_TITLE_MAX_CHARS): string {
  const s = raw.replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}

/** First readable bit of an AI summary (line or sentence) — then capped for DB title. */
function snippetFromSummaryForTitle(summary: string): string {
  const t = summary.trim();
  if (!t) return '';
  const firstLine =
    t
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length >= 8) ?? t.slice(0, 120).trim();
  const dot = firstLine.search(/\.(\s|$)/);
  if (dot >= 12 && dot <= 140) return firstLine.slice(0, dot + 1).trim();
  return firstLine.slice(0, Math.min(firstLine.length, 120)).trim();
}

/** List + detail titles: topic from transcript / summary / first chat — not a generic dated label (date lives on detail). */
function deriveOverlaySessionTitle(args: {
  hasTranscript: boolean;
  transcript: string;
  summary: string | null;
  firstUserChat?: string | undefined;
}): string {
  if (args.hasTranscript) {
    if (args.summary?.trim()) {
      const fromSum = snippetFromSummaryForTitle(args.summary);
      if (fromSum) return ellipsizeSessionTitle(fromSum);
    }
    const words = args.transcript.trim().split(/\s+/).filter(Boolean);
    if (words.length > 0) return ellipsizeSessionTitle(words.slice(0, 16).join(' '));
    return 'Lecture';
  }
  if (args.firstUserChat?.trim()) return ellipsizeSessionTitle(args.firstUserChat.trim());
  return 'Chat';
}

// Sub-component for code blocks with hover-copy
const CodeBlock: React.FC<{ code: string }> = ({ code }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = () => {
    void copyTextToClipboard(code).then((ok) => {
      if (!ok) return;
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        border: '1px solid rgba(220, 220, 220, 0.3)',
        borderRadius: '8px',
        padding: '12px 16px',
        margin: '8px 0',
        fontFamily: '"Fira Code", "Consolas", "Monaco", monospace',
        fontSize: '12px',
        lineHeight: '1.6',
        overflowX: 'auto',
        whiteSpace: 'pre' as const,
        color: 'rgba(255, 255, 255, 0.9)',
        position: 'relative'
      }}
    >
      <button
        onClick={handleCopy}
        style={{
          position: 'absolute',
          top: '8px',
          right: '8px',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '6px',
          padding: '4px',
          color: isCopied ? '#fff' : 'rgba(255, 255, 255, 0.4)',
          cursor: 'pointer',
          opacity: (isHovered || isCopied) ? 1 : 0,
          transition: 'all 0.2s ease',
          zIndex: 10
        }}
        aria-label="Copy code"
      >
        {isCopied ? <CheckCircleIcon size={14} color="#fff" /> : <CopyIcon size={14} />}
      </button>
      {code.trim()}
    </div>
  );
};

function readMathGroup(source: string, openIndex: number): { content: string; end: number } | null {
  if (source[openIndex] !== '{') return null;

  let depth = 0;
  for (let index = openIndex; index < source.length; index += 1) {
    const character = source[index];
    if (character === '\\') {
      index += 1;
      continue;
    }
    if (character === '{') depth += 1;
    if (character === '}') {
      depth -= 1;
      if (depth === 0) {
        return {
          content: source.slice(openIndex + 1, index),
          end: index + 1,
        };
      }
    }
  }

  return null;
}

function readMathFraction(source: string, start: number): { numerator: string; denominator: string; end: number } | null {
  const command = source.slice(start).match(/^\\(?:dfrac|tfrac|frac)\s*\{/);
  if (!command) return null;

  const numeratorOpen = start + command[0].length - 1;
  const numerator = readMathGroup(source, numeratorOpen);
  if (!numerator) return null;

  let denominatorOpen = numerator.end;
  while (/\s/.test(source[denominatorOpen] || '')) denominatorOpen += 1;
  const denominator = readMathGroup(source, denominatorOpen);
  if (!denominator) return null;

  return {
    numerator: numerator.content,
    denominator: denominator.content,
    end: denominator.end,
  };
}

const MathFraction: React.FC<{ numerator: React.ReactNode; denominator: React.ReactNode }> = ({
  numerator,
  denominator,
}) => (
  <span
    style={{
      display: 'inline-flex',
      flexDirection: 'column',
      alignItems: 'stretch',
      justifyContent: 'center',
      verticalAlign: 'middle',
      lineHeight: 1,
      margin: '0 0.1em',
      minWidth: '1.2em',
    }}
  >
    <span style={{ padding: '0 0.2em 1px', textAlign: 'center', whiteSpace: 'nowrap' }}>
      {numerator}
    </span>
    <span style={{ borderTop: '1px solid currentColor', width: '100%', height: 0 }} />
    <span style={{ padding: '1px 0.2em 0', textAlign: 'center', whiteSpace: 'nowrap' }}>
      {denominator}
    </span>
  </span>
);

function renderMathContent(expression: string, keyPrefix = 'math'): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let searchFrom = 0;
  let partIndex = 0;

  while (searchFrom < expression.length) {
    const remaining = expression.slice(searchFrom);
    const relativeStart = remaining.search(/\\(?:dfrac|tfrac|frac)\s*\{/);
    if (relativeStart < 0) break;

    const fractionStart = searchFrom + relativeStart;
    const fraction = readMathFraction(expression, fractionStart);
    if (!fraction) {
      searchFrom = fractionStart + 1;
      continue;
    }

    if (fractionStart > cursor) {
      const plain = normalizeMathExpression(expression.slice(cursor, fractionStart));
      if (plain) parts.push(<span key={`${keyPrefix}-text-${partIndex++}`}>{plain}</span>);
    }

    parts.push(
      <MathFraction
        key={`${keyPrefix}-fraction-${partIndex++}`}
        numerator={renderMathContent(fraction.numerator, `${keyPrefix}-n`)}
        denominator={renderMathContent(fraction.denominator, `${keyPrefix}-d`)}
      />,
    );
    cursor = fraction.end;
    searchFrom = fraction.end;
  }

  if (cursor < expression.length) {
    const plain = normalizeMathExpression(expression.slice(cursor));
    if (plain) parts.push(<span key={`${keyPrefix}-text-${partIndex++}`}>{plain}</span>);
  }

  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

// Format inline text (bold, italic, code, equations)
const FormattedInline: React.FC<{ text: string }> = ({ text }) => {
  const displayText = normalizeMessageForDisplay(text);
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;

  const inlineCodeRegex = /`([^`]+)`/g;
  let match;
  const matches: any[] = [];

  while ((match = inlineCodeRegex.exec(displayText)) !== null) {
    matches.push({ start: match.index, end: match.index + match[0].length, type: 'code', content: match[1] });
  }

  const boldRegex = /\*\*([^*]+)\*\*/g;
  while ((match = boldRegex.exec(displayText)) !== null) {
    matches.push({ start: match.index, end: match.index + match[0].length, type: 'bold', content: match[1] });
  }

  const equationRegex = /\$\$([\s\S]*?)\$\$|\$([^$\n]+)\$|\\\[([\s\S]*?)\\\]|\\\(([^\n]*?)\\\)/g;
  while ((match = equationRegex.exec(displayText)) !== null) {
    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      type: 'equation',
      content: match[1] ?? match[2] ?? match[3] ?? match[4] ?? '',
      isBlock: match[0].startsWith('$$') || match[0].startsWith('\\['),
    });
  }

  matches.sort((a, b) => a.start - b.start);

  const filteredMatches: any[] = [];
  matches.forEach(m => {
    if (!filteredMatches.some(fm => m.start < fm.end && m.end > fm.start)) {
      filteredMatches.push(m);
    }
  });

  filteredMatches.forEach((m, idx) => {
    if (m.start > lastIndex) {
      parts.push(<span key={`text-${idx}`}>{displayText.substring(lastIndex, m.start)}</span>);
    }

    if (m.type === 'code') {
      parts.push(
        <code key={`code-${idx}`} style={{
          backgroundColor: 'rgba(0, 0, 0, 0.3)',
          padding: '2px 6px',
          borderRadius: '4px',
          fontFamily: '"Fira Code", monospace',
          fontSize: '0.9em',
          color: 'rgba(0, 150, 243, 0.9)',
        }}>
          {m.content}
        </code>
      );
    } else if (m.type === 'bold') {
      parts.push(<strong key={`bold-${idx}`} style={{ fontWeight: 600, color: 'rgba(255, 255, 255, 0.95)' }}>{m.content}</strong>);
    } else if (m.type === 'equation') {
      parts.push(
        <span key={`eq-${idx}`} style={{
          fontFamily: '"Segoe UI", "Cambria Math", "Times New Roman", serif',
          fontStyle: 'normal',
          fontWeight: 500,
          fontVariantNumeric: 'tabular-nums',
          backgroundColor: 'transparent',
          padding: m.isBlock ? '3px 0' : '0 2px',
          borderRadius: 0,
          border: 'none',
          display: m.isBlock ? 'block' : 'inline-block',
          margin: m.isBlock ? '4px 0' : '0',
          color: 'rgba(255, 255, 255, 0.96)',
          letterSpacing: '0.01em',
          whiteSpace: 'pre-wrap',
          userSelect: 'text',
        }}>
          {renderMathContent(m.content, `equation-${idx}`)}
        </span>
      );
    }
    lastIndex = m.end;
  });

  if (lastIndex < displayText.length) {
    parts.push(<span key="text-end">{displayText.substring(lastIndex)}</span>);
  }

  return parts.length > 0 ? <>{parts}</> : <>{displayText}</>;
};

function getSolutionHeading(line: string): 'Answer' | 'Explanation' | null {
  const cleaned = line.trim().replace(/^#{1,6}\s*/, '').replace(/:\s*$/, '').trim().toLowerCase();
  if (cleaned === 'answer') return 'Answer';
  if (cleaned === 'explanation') return 'Explanation';
  return null;
}

// Format message text with a compact Answer/Explanation hierarchy similar to Gauth.
const FormattedMessage: React.FC<{ text: string }> = ({ text }) => {
  if (!text) return null;

  const displayText = normalizeMessageForDisplay(text);
  const paragraphs = displayText.split(/\n\n+/);

  return (
    <>
      {paragraphs.map((para, pIdx) => {
        if (!para.trim()) return null;

        if (para.includes('```')) {
          const codeBlockRegex = /```(\w+)?\n?([\s\S]*?)```/g;
          const parts: React.ReactNode[] = [];
          let lastIndex = 0;
          let match;

          while ((match = codeBlockRegex.exec(para)) !== null) {
            if (match.index > lastIndex) {
              const beforeText = para.substring(lastIndex, match.index);
              if (beforeText.trim()) {
                parts.push(<FormattedInline key={`before-${match.index}`} text={beforeText} />);
              }
            }
            parts.push(<CodeBlock key={`code-${match.index}`} code={match[2]} />);
            lastIndex = match.index + match[0].length;
          }

          if (lastIndex < para.length) {
            parts.push(<FormattedInline key="after" text={para.substring(lastIndex)} />);
          }

          return <div key={`para-${pIdx}`} style={{ marginBottom: '8px' }}>{parts}</div>;
        }

        const lines = para.split('\n');
        const hasStructuredContent = lines.some((line) => {
          const trimmed = line.trim();
          return Boolean(getSolutionHeading(trimmed) || /^\d+[.)]\s+/.test(trimmed) || /^[\-•*]\s+/.test(trimmed));
        });

        if (hasStructuredContent) {
          type SolutionRow =
            | { type: 'heading'; label: 'Answer' | 'Explanation' }
            | { type: 'step'; marker: string; lines: string[] }
            | { type: 'text'; line: string };

          const rows: SolutionRow[] = [];
          let currentStep: Extract<SolutionRow, { type: 'step' }> | null = null;
          const flushStep = () => {
            if (currentStep) rows.push(currentStep);
            currentStep = null;
          };

          lines.forEach((line) => {
            const trimmed = line.trim();
            if (!trimmed) return;

            const heading = getSolutionHeading(trimmed);
            if (heading) {
              flushStep();
              rows.push({ type: 'heading', label: heading });
              return;
            }

            const numbered = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
            const bullet = trimmed.match(/^[\-•*]\s+(.+)$/);
            if (numbered || bullet) {
              flushStep();
              currentStep = {
                type: 'step',
                marker: numbered ? numbered[1] : '•',
                lines: [numbered ? numbered[2] : bullet?.[1] || ''],
              };
              return;
            }

            if (currentStep) {
              currentStep.lines.push(trimmed);
            } else {
              rows.push({ type: 'text', line: trimmed });
            }
          });
          flushStep();

          return (
            <div key={`para-${pIdx}`} style={{ marginBottom: '8px' }}>
              {rows.map((row, rowIdx) => {
                if (row.type === 'heading') {
                  return (
                    <div
                      key={`heading-${rowIdx}`}
                      style={{
                        marginTop: row.label === 'Explanation' ? '14px' : '2px',
                        marginBottom: '7px',
                        fontSize: '12px',
                        lineHeight: 1.3,
                        fontWeight: 700,
                        color: 'rgba(255, 255, 255, 0.94)',
                      }}
                    >
                      {row.label}
                    </div>
                  );
                }

                if (row.type === 'step') {
                  return (
                    <div
                      key={`list-${rowIdx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '9px',
                        marginBottom: '8px',
                        paddingLeft: '1px',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flex: '0 0 auto',
                          width: '18px',
                          height: '18px',
                          marginTop: '1px',
                          borderRadius: '50%',
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: '1px solid rgba(255, 255, 255, 0.12)',
                          color: 'rgba(255, 255, 255, 0.62)',
                          fontSize: '10px',
                          fontWeight: 600,
                        }}
                      >
                        {row.marker}
                      </span>
                      <div style={{ flex: 1, lineHeight: 1.5 }}>
                        {row.lines.map((stepLine, lineIdx) => (
                          <div key={`step-line-${lineIdx}`} style={{ marginBottom: lineIdx === row.lines.length - 1 ? 0 : '4px' }}>
                            <FormattedInline text={stepLine} />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={`line-${rowIdx}`} style={{ marginBottom: '4px', lineHeight: 1.5 }}>
                    <FormattedInline text={row.line} />
                  </div>
                );
              })}
            </div>
          );
        }

        return (
          <div key={`para-${pIdx}`} style={{ marginBottom: '7px', lineHeight: 1.5 }}>
            <FormattedInline text={para} />
          </div>
        );
      })}
    </>
  );
};

// Formatting functions removed in favor of FormattedMessage and FormattedInline components.


const thinkingTextsDefault = ["Thinking...", "Analyzing screen...", "Understanding...", "Crafting response..."];
const thinkingTextsBalanced = ["Thinking...", "Working through the steps...", "Checking the result...", "Preparing a clear answer..."];
const thinkingTextsAnswerOnly = ["Reading question...", "Finding answer...", "Almost there..."];

const renderPrettyKeybind = (text: string): React.ReactNode => {
  if (!text) return null;
  const parts = text.split(/([←→])/g);
  return (
    <>
      {parts.map((part, index) => {
        if (part === '←' || part === '→') {
          return (
            <span
              key={index}
              role="img"
              aria-label={part === '←' ? 'Left arrow' : 'Right arrow'}
              style={{
                display: 'inline-block',
                transform: `rotate(${part === '←' ? -90 : 90}deg)`,
              }}
            >
              ↑
            </span>
          );
        }
        return part;
      })}
    </>
  );
};

const keybindFontFamily = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

const DotsMenuKbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (

  <span style={{
    fontSize: '11px',
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.55)',
    fontFamily: keybindFontFamily,
    whiteSpace: 'nowrap',
  }}>
    {children}
  </span>
);

const getSendButtonStyles = (top = '#0077c2', bottom = '#005085', highlight = '#7dd3fc') => ({
  color: '#f5f8ff',
  background: `linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`,
  backgroundColor: 'transparent',
  border: '0',
  boxShadow: `0 0 0 .5px ${top}, 0 85px 34px #00000005, 0 48px 29px #00000014, 0 21px 21px #00000021, 0 5px 12px #00000029, inset 0 -1px ${bottom}, inset 0 .5px ${highlight}`,
});

const chatSendButtonStyles = getSendButtonStyles(
  'var(--chat-blue-top)',
  'var(--chat-blue-bottom)',
  'var(--chat-blue-highlight)',
);

function TranscriptionPlayback({ listening, paused, onTogglePause, onStop }: {
  listening: boolean;
  paused: boolean;
  onTogglePause: () => void;
  onStop: () => void;
}) {
  const { t } = useAppLanguage();
  const label = t(listening ? 'Pause transcription' : paused ? 'Resume transcription' : 'Start transcription');
  const PlaybackIcon = listening ? PauseIcon : PlayIcon;

  return (
    <div
      className="overlay-transcript-playback"
      style={getSendButtonStyles(
        'var(--transcript-surface-top)',
        'var(--transcript-surface-bottom)',
        'var(--transcript-surface-highlight)',
      )}
      data-listening={listening}
      role="group"
      aria-label={t('Transcription controls')}
    >
      <button type="button" onClick={onTogglePause} aria-label={label}>
        <PlaybackIcon size={13} />
      </button>
      <button type="button" onClick={onStop} disabled={!listening && !paused} aria-label={t('Stop transcription')}>
        <StopIcon size={13} />
      </button>
    </div>
  );
}

const DotsMenuToggle: React.FC<{
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onChange}
    style={{
      width: 36,
      height: 20,
      borderRadius: 10,
      border: 'none',
      padding: 2,
      cursor: 'pointer',
      background: checked ? '#0096F3' : 'rgba(255, 255, 255, 0.22)',
      display: 'flex',
      alignItems: 'center',
      transition: 'background 0.2s ease',
      flexShrink: 0,
    }}
  >
    <span
      style={{
        width: 16,
        height: 16,
        borderRadius: '50%',
        background: '#ffffff',
        transform: checked ? 'translateX(16px)' : 'translateX(0)',
        transition: 'transform 0.2s ease',
        boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
      }}
    />
  </button>
);

const Overlay: React.FC = () => {
  const { t } = useAppLanguage();
  const windowDragPointer = useRef<number | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'transcript'>('chat');
  const [messages, setMessages] = useState<{
    sender: 'user' | 'ai' | 'system';
    text: string;
    image?: string | null;
    retryPrompt?: string;
  }[]>([]);
  const [inputText, setInputText] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [streamingResponse, setStreamingResponse] = useState('');
  const [activeAiRequestId, setActiveAiRequestId] = useState<string | null>(null);
  const [sessionSnapshot, setSessionSnapshot] = useState<AssistantSessionSnapshot | null>(null);
  const [thinkingStep, setThinkingStep] = useState(0);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [viewedScreenHoverIndex, setViewedScreenHoverIndex] = useState<number | null>(null);
  const [hoveredTranscriptIndex, setHoveredTranscriptIndex] = useState<number | null>(null);
  const [copiedTranscriptIndex, setCopiedTranscriptIndex] = useState<number | null>(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const copiedTranscriptTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sessionStartRef = useRef<number>(Date.now());
  /** When resuming from the dashboard, close updates this row instead of inserting a duplicate transcript. */
  const resumeTranscriptIdRef = useRef<string | null>(null);
  const aiInFlightRef = useRef(false);
  const activeAiRequestIdRef = useRef<string | null>(null);
  const streamingResponseRef = useRef('');
  const hydratedSessionIdRef = useRef<string | null>(null);
  const autoScanFingerprintRef = useRef<string | null>(null);
  const autoScanRequestCountRef = useRef(0);
  const lastAutoScanRequestAtRef = useRef(0);
  const autoScanLimitNotifiedRef = useRef(false);
  const autoScanIdleStreakRef = useRef(0);
  const autoScanDelaySecRef = useRef(DEFAULT_AUTO_SCAN_INTERVAL_SEC);
  const autoScanNextAllowedAtRef = useRef(0);
  const autoScanIdleNotifiedRef = useRef(false);

  const handleCopyTranscriptSegment = (text: string, index: number) => {
    void copyTextToClipboard(text).then((ok) => {
      if (!ok) return;
      setCopiedTranscriptIndex(index);
      setTimeout(() => setCopiedTranscriptIndex(null), 2000);
    });
  };

  const handleCopyMessage = (text: string, index: number) => {
    void copyTextToClipboard(text).then((ok) => {
      if (!ok) return;
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    });
  };

  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscriptionPaused, setIsTranscriptionPaused] = useState(false);
  const [isScreenContextEnabled, setIsScreenContextEnabled] = useState(true);
  const [isLectureContextEnabled, setIsLectureContextEnabled] = useState(
    () => localStorage.getItem('lecture_context_enabled') !== 'false',
  );
  const [transcriptLog, setTranscriptLog] = useState("");
  const hasTranscriptText = transcriptLog.trim().length > 0;
  const [isCardVisible, setIsCardVisible] = useState(true);
  const [transcriptSegments, setTranscriptSegments] = useState<{ time: string; text: string }[]>([]);
  const [isDetectable, setIsDetectable] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedAudioDeviceId] = useState<string>(() => localStorage.getItem('selected_audio_device_id') || '');
  const [lectureAudioSource, setLectureAudioSource] = useState<LectureAudioSource>(() => {
    const saved = localStorage.getItem('lecture_audio_source');
    return saved === 'microphone' ? 'microphone' : 'system';
  });
  const [transcriptionError, setTranscriptionError] = useState('');
  const [userPlan, setUserPlan] = useState<string>('free');
  const [userId, setUserId] = useState<string | null>(null);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [devPremiumUnlock, setDevPremiumUnlock] = useState(false);
  const [isCheckingSub, setIsCheckingSub] = useState(false);
  const [desktopSession, setDesktopSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBypassEnabled, setAuthBypassEnabled] = useState(false);
  const [authError, setAuthError] = useState('');
  const subscriptionRequestRef = useRef(0);
  const hasPremium = hasPremiumAccess(isSubscribed, devPremiumUnlock);
  const [freeChatCount, setFreeChatCount] = useState(0);
  const [showPaywall, setShowPaywall] = useState(false);
  const [paywallType, setPaywallType] = useState<'limit' | 'lecture'>('limit');
  const [isReasoningMode, setIsReasoningMode] = useState(
    () => localStorage.getItem('overlay_reasoning_mode') === 'true'
  );
  const [isAnswerOnlyMode, setIsAnswerOnlyMode] = useState(
    () => localStorage.getItem('overlay_answer_only_mode') === 'true'
  );
  const [isAutoScanEnabled, setIsAutoScanEnabled] = useState(
    () => localStorage.getItem('overlay_auto_scan') === 'true'
  );
  const [autoScanIntervalSec, setAutoScanIntervalSec] = useState<number>(() => {
    const raw = localStorage.getItem('overlay_auto_scan_interval_sec');
    const val = raw ? parseInt(raw, 10) : DEFAULT_AUTO_SCAN_INTERVAL_SEC;
    return val >= MIN_AUTO_SCAN_INTERVAL_SEC && val <= MAX_AUTO_SCAN_INTERVAL_SEC
      ? val
      : DEFAULT_AUTO_SCAN_INTERVAL_SEC;
  });

  const clearOverlayAuthState = useCallback(() => {
    // Invalidate any subscription lookup that started before sign-out or a
    // failed session handoff, so stale results cannot restore the old account.
    subscriptionRequestRef.current += 1;
    setDesktopSession(null);
    setUserId(null);
    setUserPlan('free');
    setIsSubscribed(false);
    setFreeChatCount(0);
    setIsCheckingSub(false);
  }, []);
  const [autoScanCountdown, setAutoScanCountdown] = useState<number>(() => autoScanIntervalSec);
  const [isAutoScanningNow, setIsAutoScanningNow] = useState(false);
  const [overlayKeybinds, setOverlayKeybinds] = useState<KeybindMap>({ ...DEFAULT_KEYBINDS });
  const [showInputMenu, setShowInputMenu] = useState(false);
  const inputMenuRef = useRef<HTMLDivElement>(null);
  const dotsMenuButtonRef = useRef<HTMLButtonElement>(null);
  const dotsMenuPortalRef = useRef<HTMLDivElement>(null);
  const missingSessionCloseRequestedRef = useRef(false);
  const [dotsMenuPosition, setDotsMenuPosition] = useState<{ top: number; left: number } | null>(null);

  const updateDotsMenuPosition = useCallback(() => {
    const btn = dotsMenuButtonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menu = dotsMenuPortalRef.current;
    const menuWidth = menu?.offsetWidth || 272;
    const menuHeight = menu?.offsetHeight || 420;
    const pad = 8;
    const gap = 6;

    // Right-align with ⋯ button (it sits on the right edge of the input bar)
    let left = rect.right - menuWidth;
    if (left < pad) left = pad;
    if (left + menuWidth > window.innerWidth - pad) {
      left = window.innerWidth - menuWidth - pad;
    }

    // Prefer opening above the button so the tall menu stays on screen
    let top = rect.top - menuHeight - gap;
    if (top < pad) top = rect.bottom + gap;
    if (top + menuHeight > window.innerHeight - pad) {
      top = Math.max(pad, window.innerHeight - menuHeight - pad);
    }

    setDotsMenuPosition({ top, left });
  }, []);

  useEffect(() => {
    localStorage.setItem('overlay_reasoning_mode', String(isReasoningMode));
  }, [isReasoningMode]);

  useEffect(() => {
    localStorage.setItem('overlay_answer_only_mode', String(isAnswerOnlyMode));
  }, [isAnswerOnlyMode]);

  useEffect(() => {
    localStorage.setItem('overlay_auto_scan', String(isAutoScanEnabled));
    if (!isAutoScanEnabled) {
      autoScanFingerprintRef.current = null;
      autoScanIdleStreakRef.current = 0;
      autoScanDelaySecRef.current = autoScanIntervalSec;
      autoScanNextAllowedAtRef.current = 0;
      autoScanIdleNotifiedRef.current = false;
    }
  }, [isAutoScanEnabled, autoScanIntervalSec]);

  useEffect(() => {
    localStorage.setItem('overlay_auto_scan_interval_sec', String(autoScanIntervalSec));
  }, [autoScanIntervalSec]);

  useEffect(() => {
    autoScanDelaySecRef.current = autoScanIntervalSec;
    autoScanNextAllowedAtRef.current = 0;
    autoScanIdleStreakRef.current = 0;
  }, [autoScanIntervalSec]);

  useEffect(() => {
    if (!isAutoScanEnabled) {
      setAutoScanCountdown(autoScanIntervalSec);
      setIsAutoScanningNow(false);
      return;
    }

    const updateCountdown = () => {
      if (aiInFlightRef.current) {
        setIsAutoScanningNow(true);
        setAutoScanCountdown(0);
        return;
      }
      setIsAutoScanningNow(false);
      const nextTime = autoScanNextAllowedAtRef.current;
      if (!nextTime || nextTime <= Date.now()) {
        setAutoScanCountdown(0);
      } else {
        const remaining = Math.max(0, Math.ceil((nextTime - Date.now()) / 1000));
        setAutoScanCountdown(remaining);
      }
    };

    updateCountdown();
    const interval = window.setInterval(updateCountdown, 500);
    return () => window.clearInterval(interval);
  }, [isAutoScanEnabled, autoScanIntervalSec]);

  const refreshOverlayKeybinds = useCallback(async () => {
    try {
      const map = await (window as any).electron?.ipcRenderer?.invoke('keybinds:get') as Partial<KeybindMap> | undefined;
      if (map && typeof map === 'object') {
        setOverlayKeybinds({ ...DEFAULT_KEYBINDS, ...map });
      }
    } catch {
      setOverlayKeybinds({ ...DEFAULT_KEYBINDS });
    }
  }, []);

  useEffect(() => {
    void refreshOverlayKeybinds();
    const unsub = (window as any).electron?.ipcRenderer?.on('keybinds:updated', (map: KeybindMap) => {
      if (map && typeof map === 'object') {
        setOverlayKeybinds({ ...DEFAULT_KEYBINDS, ...map });
      }
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [refreshOverlayKeybinds]);

  const fetchSubscription = useCallback(async () => {
    const requestId = ++subscriptionRequestRef.current;
    setIsCheckingSub(true);
    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (requestId !== subscriptionRequestRef.current) return;

      if (session?.user) {
        setUserId(session.user.id);
        const [profileResult, passResponse] = await Promise.all([
          supabase
            .from('profiles')
            .select('free_ai_uses')
            .eq('id', session.user.id)
            .maybeSingle(),
          fetch(`${BILLING_WEB_ORIGIN}/api/pass-status`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }),
        ]);
        if (!passResponse.ok) throw new Error(`Billing status request failed (${passResponse.status}).`);
        const passPayload = await passResponse.json() as {
          pass?: { plan?: string; tier?: string; status?: string } | null;
        };
        if (requestId !== subscriptionRequestRef.current) return;

        const plan = (passPayload.pass?.plan || passPayload.pass?.tier || 'free').toLowerCase();
        const status = (passPayload.pass?.status || '').toLowerCase();
        const active = status === 'active';

        setUserPlan(active ? plan : 'free');
        setIsSubscribed(active);
        // Keep the free allowance in Supabase, but use the server-side Stripe
        // pass endpoint as the source of truth for paid access.
        setFreeChatCount(profileResult.data?.free_ai_uses ?? 0);
      } else {
        setUserId(null);
        setUserPlan('free');
        setIsSubscribed(false);
        setFreeChatCount(0);
      }
    } catch (err) {
      if (requestId === subscriptionRequestRef.current) {
        console.error('Error fetching subscription in overlay:', err);
        setUserPlan('free');
        setIsSubscribed(false);
      }
    } finally {
      if (requestId === subscriptionRequestRef.current) setIsCheckingSub(false);
    }
  }, []);

  const applyIncomingSession = useCallback(async (session: any) => {
    setAuthError('');
    setAuthReady(true);

    if (!session?.access_token || !session?.refresh_token) {
      clearOverlayAuthState();
      return true;
    }

    try {
      const { data, error } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });
      if (error) throw error;
      if (!data?.session) throw new Error('The desktop session could not be restored.');

      setDesktopSession(data.session);
      // The overlay uses a separate renderer/storage partition. Refresh the
      // profile after applying the handoff so plan and usage limits match the
      // account that just signed in instead of the unauthenticated defaults.
      await fetchSubscription();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The desktop session could not be restored.';
      console.error('[auth] Could not apply desktop session in overlay:', message);
      clearOverlayAuthState();
      setAuthError(message);
    }
    return true;
  }, [clearOverlayAuthState, fetchSubscription]);

  // Hydrate session if available, but never block overlay without it
  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      try {
        const [currentSession, devFlags] = await Promise.all([
          (window as any).electron?.ipcRenderer?.invoke('auth:get-session'),
          (window as any).electron?.ipcRenderer?.invoke('overlay:getDevFlags'),
        ]);
        if (cancelled) return;
        setAuthBypassEnabled(Boolean(devFlags?.bypassAuth));
        setDevPremiumUnlock(Boolean(devFlags?.unlockPremium));
        setAuthReady(true);
        if (currentSession) {
          await applyIncomingSession(currentSession);
        }
      } catch {
        if (!cancelled) {
          setAuthReady(true);
          setAuthBypassEnabled(false);
        }
      }
    };
    void hydrate();

    const unsubscribeSession = (window as any).electron?.ipcRenderer?.on('auth:session', (nextSession: any) => {
      void applyIncomingSession(nextSession);
    });
    const unsubscribeSignedOut = (window as any).electron?.ipcRenderer?.on('auth:signed-out', () => {
      void supabase.auth.signOut();
      clearOverlayAuthState();
    });

    return () => {
      cancelled = true;
      if (typeof unsubscribeSession === 'function') unsubscribeSession();
      if (typeof unsubscribeSignedOut === 'function') unsubscribeSignedOut();
    };
  }, [applyIncomingSession]);

  // Listen for auth state events from Supabase client
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        setDesktopSession(session);
      } else if (event === 'SIGNED_OUT') {
        clearOverlayAuthState();
      }
      setAuthReady(true);
      setAuthBypassEnabled(false);
    });
    return () => {
      subscription.unsubscribe();
    };
  }, [clearOverlayAuthState]);

  // Listen for storage events (when auth changes in another partition/window)
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'heysolvely-desktop-auth-token') {
        console.log('Storage auth token updated, refreshing subscription...');
        fetchSubscription();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [fetchSubscription]);

  // Refresh paid access when the user returns from the website checkout flow.
  useEffect(() => {
    const handleFocus = () => {
      void fetchSubscription();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchSubscription]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const unlock = await resolveDevPremiumUnlock();
      if (!cancelled) setDevPremiumUnlock(unlock);
    })();
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'heysolvely-dev-premium') {
        void resolveDevPremiumUnlock().then((unlock) => {
          if (!cancelled) setDevPremiumUnlock(unlock);
        });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      cancelled = true;
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const isInputExpanded = isInputFocused || inputText.trim().length > 0;

  const focusChatInput = useCallback(() => {
    if (activeTab !== 'chat') return;
    const el = chatInputRef.current;
    if (!el) return;
    setIsInputFocused(true);
    requestAnimationFrame(() => {
      try {
        el.focus({ preventScroll: true });
      } catch {
        el.focus();
      }
    });
  }, [activeTab]);

  // Listen for when overlay becomes visible to refresh subscription status
  useEffect(() => {
    const unsubscribe = (window as any).electron?.ipcRenderer?.on('overlay-visible', () => {
      console.log('Overlay became visible, refreshing subscription...');
      fetchSubscription();
      focusChatInput();
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [fetchSubscription, focusChatInput]);

  useEffect(() => {
    const unsubscribe = (window as any).electron?.ipcRenderer?.on(
      'overlay:restore-session',
      (payload: {
        messages?: Array<{ sender: 'user' | 'ai'; text: string }>;
        transcript?: string;
        transcriptId?: string;
      }) => {
        const resumeId =
          typeof payload?.transcriptId === 'string' && payload.transcriptId.trim().length > 0
            ? payload.transcriptId.trim()
            : null;
        resumeTranscriptIdRef.current = resumeId;
        if (payload?.messages && Array.isArray(payload.messages) && payload.messages.length > 0) {
          chatNearBottomRef.current = true;
          setMessages(
            payload.messages.map((m) => ({
              sender: m.sender,
              text: m.text,
              image: null as string | null,
            })),
          );
          setIsCardVisible(true);
        }
        if (typeof payload?.transcript === 'string' && payload.transcript.trim()) {
          setTranscriptLog(payload.transcript.trim());
        }
        setTimeout(() => focusChatInput(), 0);
      },
    );
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [focusChatInput]);

  useEffect(() => {
    const unsubscribe = (window as any).electron?.ipcRenderer?.on('overlay:trigger-send', () => {
      void handleSendRef.current();
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // The main process owns the authoritative session lifecycle. The overlay
  // mirrors it for recovery, status affordances, and streamed AI deltas.
  useEffect(() => {
    let cancelled = false;
    const applySnapshot = (snapshot: AssistantSessionSnapshot | null | undefined) => {
      if (cancelled || !snapshot) return;
      setSessionSnapshot(snapshot);
      const sessionChanged = snapshot.id !== hydratedSessionIdRef.current;
      if (sessionChanged) {
        hydratedSessionIdRef.current = snapshot.id;
        if (snapshot.startedAt) {
          const parsed = Date.parse(snapshot.startedAt);
          if (Number.isFinite(parsed)) sessionStartRef.current = parsed;
        }
        if (Array.isArray(snapshot.messages) && snapshot.messages.length > 0) {
          setMessages(snapshot.messages.map((message) => ({
            sender: message.role === 'assistant' ? 'ai' : message.role,
            text: message.content,
            image: null,
          })));
        }
        if (typeof snapshot.transcript === 'string' && snapshot.transcript.trim()) {
          setTranscriptLog(snapshot.transcript);
        }
      }
    };

    void (window as any).electron?.ipcRenderer?.invoke('assistant:get-session')
      .then((snapshot: AssistantSessionSnapshot | null) => applySnapshot(snapshot))
      .catch(() => undefined);
    const unsubscribeState = (window as any).electron?.ipcRenderer?.on(
      ASSISTANT_SESSION_EVENTS.state,
      (snapshot: AssistantSessionSnapshot) => applySnapshot(snapshot),
    );
    const unsubscribeDelta = (window as any).electron?.ipcRenderer?.on(
      ASSISTANT_SESSION_EVENTS.aiDelta,
      (payload: { requestId?: string; delta?: string }) => {
        if (!payload?.requestId || payload.requestId !== activeAiRequestIdRef.current) return;
        const delta = typeof payload.delta === 'string' ? payload.delta : '';
        if (!delta) return;
        streamingResponseRef.current += delta;
        setStreamingResponse(streamingResponseRef.current);
      },
    );

    return () => {
      cancelled = true;
      if (typeof unsubscribeState === 'function') unsubscribeState();
      if (typeof unsubscribeDelta === 'function') unsubscribeDelta();
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'chat' && isCardVisible) {
      focusChatInput();
    }
  }, [activeTab, isCardVisible, focusChatInput]);

  useEffect(() => {
    if (showInputMenu) void refreshOverlayKeybinds();
  }, [showInputMenu, refreshOverlayKeybinds]);



  useEffect(() => {
    if (!showInputMenu) {
      setDotsMenuPosition(null);
      return;
    }
    updateDotsMenuPosition();
    const raf = requestAnimationFrame(() => updateDotsMenuPosition());
    window.addEventListener('resize', updateDotsMenuPosition);
    window.addEventListener('scroll', updateDotsMenuPosition, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateDotsMenuPosition);
      window.removeEventListener('scroll', updateDotsMenuPosition, true);
    };
  }, [showInputMenu, updateDotsMenuPosition]);

  useEffect(() => {
    if (!showInputMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (inputMenuRef.current?.contains(target)) return;
      if (dotsMenuPortalRef.current?.contains(target)) return;
      setShowInputMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showInputMenu]);

  useEffect(() => {
    if (!isThinking) {
      setThinkingStep(0);
      return;
    }
    const texts = isAnswerOnlyMode
      ? thinkingTextsAnswerOnly
      : isReasoningMode
        ? thinkingTextsBalanced
        : thinkingTextsDefault;
    const interval = setInterval(() => {
      setThinkingStep(prev => (prev + 1) % texts.length);
    }, isAnswerOnlyMode ? 1200 : isReasoningMode ? 1800 : 1500);
    return () => clearInterval(interval);
  }, [isThinking, isReasoningMode, isAnswerOnlyMode]);

  useEffect(() => {
    const responseStyle = localStorage.getItem('overlay_response_style');
    const customInstructions = localStorage.getItem('overlay_custom_instructions');
    if (responseStyle === null && customInstructions === null) return;
    void (window as any).electron?.ipcRenderer?.invoke('settings:set-response-preferences', {
      responseStyle,
      customInstructions,
    }).catch((error: unknown) => console.warn('Could not import the overlay response preferences:', error));
  }, []);

  const [selectedScreen, setSelectedScreen] = useState(0);
  const [availableScreens, setAvailableScreens] = useState<number>(1);
  const [overlayOpacity, setOverlayOpacity] = useState(() => {
    const saved = localStorage.getItem('overlay_opacity');
    return saved ? parseFloat(saved) : 1.0;
  });
  const [overlayScale, setOverlayScale] = useState(1.0); // Resetting to 1.0 to fix stretching once and for all
  const [backgroundTheme, setBackgroundTheme] = useState(() => {
    const saved = localStorage.getItem('background_theme');
    return saved || 'transparent'; // Default to transparent
  });

  const deepgramRef = useRef<DeepgramService | null>(null);
  const activeTranscriptionLanguage = useRef<TranscriptionLanguage | null>(null);
  const getLectureAudioOptions = useCallback((): DeepgramAudioOptions => ({
    source: lectureAudioSource,
    deviceId:
      lectureAudioSource === 'microphone' && selectedAudioDeviceId
        ? selectedAudioDeviceId
        : undefined,
  }), [lectureAudioSource, selectedAudioDeviceId]);
  const lectureAudioOptionsRef = useRef<DeepgramAudioOptions>({ source: 'microphone' });
  lectureAudioOptionsRef.current = getLectureAudioOptions();
  const handleLectureAudioSourceChange = useCallback((source: LectureAudioSource) => {
    setLectureAudioSource(source);
    localStorage.setItem('lecture_audio_source', source);
    const invoke = (window as any).electron?.ipcRenderer?.invoke;
    if (typeof invoke === 'function') {
      void invoke('lectureAudio:setPrefs', { source }).catch(() => undefined);
    }
    window.dispatchEvent(new CustomEvent('lectureAudioSourceChanged', { detail: source }));
  }, []);
  const [interimTranscript, setInterimTranscript] = useState("");
  const isListeningRef = useRef(false); // Keep track of listening state in ref for event handlers
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const transcriptScrollRef = useRef<HTMLDivElement>(null);
  const chatNearBottomRef = useRef(true);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const transcriptNearBottomRef = useRef(true);
  const inputBarRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const handleSendRef = useRef<() => Promise<void>>(async () => { });

  const handleDeepgramTranscript = useCallback((text: string, isFinal: boolean) => {
    setInterimTranscript(isFinal ? '' : text);
    if (isFinal) {
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setTranscriptLog((prev) => prev + text + ' ');
      setTranscriptSegments((prev) => [...prev, { time, text }]);
      (window as any).electron?.ipcRenderer?.send('assistant:transcript', {
        text,
        time,
        isFinal: true,
      });
    }
  }, []);

  const handleDeepgramError = useCallback((error: any) => {
    console.error('Deepgram Error:', error);
    setTranscriptionError(error?.message || 'Could not access the selected audio source.');
    setIsListening(false);
  }, []);

  const createDeepgramService = useCallback((language: TranscriptionLanguage) => {
    activeTranscriptionLanguage.current = language;
    deepgramRef.current?.stop();
    const service = new DeepgramService(async () => {
      const functions = (supabase as any).functions;
      if (!functions?.invoke) throw new Error('Audio transcription is not configured for this account.');
      const { data, error } = await functions.invoke('deepgram-token', { body: {} });
      if (error || typeof data?.accessToken !== 'string') {
        throw new Error('Audio transcription is temporarily unavailable. Please try again later.');
      }
      return data.accessToken;
    }, handleDeepgramTranscript, handleDeepgramError, language, async ({ source }) => {
      const ipc = (window as ElectronWindow).electron?.ipcRenderer;
      if (!ipc) return;
      const result = await ipc.invoke('audio:prepare-capture', source);
      if (!result?.ok) throw new Error(result?.error || 'Audio capture is unavailable.');
    });
    deepgramRef.current = service;
    return service;
  }, [handleDeepgramError, handleDeepgramTranscript]);

  const applyTranscriptionLanguage = useCallback((language: string | null | undefined) => {
    const nextLanguage = normalizeTranscriptionLanguage(language);
    localStorage.setItem('transcription_language', nextLanguage);
    if (activeTranscriptionLanguage.current === nextLanguage) return;

    const wasListening = isListeningRef.current;
    const service = createDeepgramService(nextLanguage);
    if (service && wasListening) {
      setTranscriptionError('');
      void service.start(lectureAudioOptionsRef.current);
    }
  }, [createDeepgramService]);

  useEffect(() => {
    if (showInputMenu) updateDotsMenuPosition();
  }, [overlayScale, showInputMenu, updateDotsMenuPosition]);

  // Update background theme when setting changes
  useEffect(() => {
    const handleThemeChange = (e: CustomEvent) => {
      const newTheme = e.detail;
      setBackgroundTheme(newTheme);
    };

    const handleStorageChange = () => {
      const saved = localStorage.getItem('background_theme');
      const newTheme = saved || 'transparent';
      setBackgroundTheme(newTheme);
    };

    window.addEventListener('backgroundThemeChanged', handleThemeChange as EventListener);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('backgroundThemeChanged', handleThemeChange as EventListener);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const updateChatNearBottom = useCallback(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    chatNearBottomRef.current = distanceFromBottom <= 96;
    setShowJumpToLatest(distanceFromBottom > 16);
  }, []);

  const updateTranscriptNearBottom = useCallback(() => {
    const el = transcriptScrollRef.current;
    if (!el) return;
    const threshold = 96;
    transcriptNearBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
  }, []);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el || activeTab !== 'chat') return;
    el.addEventListener('scroll', updateChatNearBottom, { passive: true });
    const resizeObserver = new ResizeObserver(updateChatNearBottom);
    resizeObserver.observe(el);
    updateChatNearBottom();
    return () => {
      el.removeEventListener('scroll', updateChatNearBottom);
      resizeObserver.disconnect();
    };
  }, [activeTab, updateChatNearBottom]);

  useEffect(() => {
    const el = transcriptScrollRef.current;
    if (!el || activeTab !== 'transcript') return;
    const onScroll = () => updateTranscriptNearBottom();
    el.addEventListener('scroll', onScroll, { passive: true });
    updateTranscriptNearBottom();
    return () => el.removeEventListener('scroll', onScroll);
  }, [activeTab, updateTranscriptNearBottom]);

  // Follow new chat only when already pinned to bottom (smooth scroll fights manual wheel scrolling otherwise)
  useEffect(() => {
    if (chatNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
    queueMicrotask(() => updateChatNearBottom());
  }, [messages, isThinking, updateChatNearBottom]);

  // Handle IPC scroll events (e.g. from global shortcuts when overlay is inactive / not clicked in)
  useEffect(() => {
    const unsub = (window as any).electron?.ipcRenderer?.on(
      'overlay:scroll',
      (payload: { direction: 'up' | 'down'; amount?: number }) => {
        const scrollTarget = activeTab === 'chat' ? chatScrollRef.current : transcriptScrollRef.current;
        if (!scrollTarget) return;

        const distance = typeof payload?.amount === 'number' ? payload.amount : 120;
        const delta = payload.direction === 'up' ? -distance : distance;

        if (delta < 0) {
          chatNearBottomRef.current = false;
          transcriptNearBottomRef.current = false;
        }

        scrollTarget.scrollBy({ top: delta, behavior: 'smooth' });

        setTimeout(() => {
          updateChatNearBottom();
          updateTranscriptNearBottom();
        }, 150);
      }
    );

    return () => {
      if (unsub) unsub();
    };
  }, [activeTab, updateChatNearBottom, updateTranscriptNearBottom]);

  // Enable mouse wheel scrolling across the entire overlay (even when hovering over input, presets, or header without clicking)
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (showSettings) return;

      const scrollTarget = activeTab === 'chat' ? chatScrollRef.current : transcriptScrollRef.current;
      if (!scrollTarget) return;

      const target = e.target as HTMLElement | null;

      // Allow horizontal scrolling within horizontally scrollable elements (e.g. code blocks)
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        let el = target;
        while (el && el !== scrollTarget) {
          if (el.scrollWidth > el.clientWidth && (el.style.overflowX === 'auto' || el.style.overflowX === 'scroll')) {
            return;
          }
          el = el.parentElement;
        }
      }

      // Allow independent scrolling for any nested scrollable containers (e.g. dropdowns, modals)
      let nestedScrollable: HTMLElement | null = null;
      let el = target;
      while (el && el !== scrollTarget && el !== document.body) {
        if (el.scrollHeight > el.clientHeight) {
          const overflowY = window.getComputedStyle(el).overflowY;
          if (overflowY === 'auto' || overflowY === 'scroll') {
            nestedScrollable = el;
            break;
          }
        }
        el = el.parentElement;
      }

      if (nestedScrollable) {
        const canScrollUp = nestedScrollable.scrollTop > 0 && e.deltaY < 0;
        const canScrollDown =
          nestedScrollable.scrollTop + nestedScrollable.clientHeight < nestedScrollable.scrollHeight && e.deltaY > 0;
        if (canScrollUp || canScrollDown) {
          return;
        }
      }

      // If scrolling up, unlock from bottom so user can freely read earlier messages
      if (e.deltaY < 0) {
        chatNearBottomRef.current = false;
        transcriptNearBottomRef.current = false;
      }

      // If wheel occurred outside the chat/transcript scroll area (e.g. over footer, input area, presets, header, borders),
      // forward the scroll to scrollTarget so user doesn't have to precisely click inside the messages area.
      const isInside = scrollTarget.contains(target) || target === scrollTarget;
      if (!isInside) {
        e.preventDefault();
        scrollTarget.scrollTop += e.deltaY;
        updateChatNearBottom();
        updateTranscriptNearBottom();
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [activeTab, showSettings, updateChatNearBottom, updateTranscriptNearBottom]);

  useEffect(() => {
    fetchSubscription();
    const savedLang = normalizeTranscriptionLanguage(localStorage.getItem('transcription_language'));
    createDeepgramService(savedLang);
    // Deepgram is ready — recording only starts when the user presses Start in the Lecture tab

    return () => {
      deepgramRef.current?.stop();
    };
  }, [createDeepgramService, fetchSubscription]);

  // Dashboard and overlay can load from different origins in Electron.
  useEffect(() => {
    const ipc = (window as any).electron?.ipcRenderer;
    let acceptInitialLanguage = true;
    let acceptInitialSource = true;
    const applyAudioSource = (source: unknown) => {
      if (source !== 'system' && source !== 'microphone') return;
      setLectureAudioSource(source);
      localStorage.setItem('lecture_audio_source', source);
    };
    const unsubscribeLanguage = ipc?.on('lectureAudio:languageChanged', (language: string) => {
      acceptInitialLanguage = false;
      applyTranscriptionLanguage(language);
    });
    void ipc?.invoke('lectureAudio:getLanguage').then((language: string | null) => {
      if (acceptInitialLanguage && language) applyTranscriptionLanguage(language);
    }).catch((error: unknown) => console.warn('Could not load the transcript language:', error));
    const unsubscribeSource = ipc?.on('lectureAudio:sync-from-main', (source: unknown) => {
      acceptInitialSource = false;
      applyAudioSource(source);
    });
    void ipc?.invoke('lectureAudio:getPrefs').then((preferences: { source?: unknown } | null) => {
      if (acceptInitialSource) applyAudioSource(preferences?.source);
    }).catch((error: unknown) => console.warn('Could not load the transcript audio source:', error));

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'transcription_language') {
        applyTranscriptionLanguage(e.newValue);
      } else if (e.key === 'lecture_audio_source') {
        applyAudioSource(e.newValue);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      acceptInitialLanguage = false;
      acceptInitialSource = false;
      unsubscribeLanguage?.();
      unsubscribeSource?.();
      window.removeEventListener('storage', handleStorage);
    };
  }, [applyTranscriptionLanguage]);

  // Handle start/stop when isListening changes (wait for sub check + dev unlock)
  useEffect(() => {
    isListeningRef.current = isListening;
    if (!deepgramRef.current) return;
    if (isCheckingSub) return;

    if (isListening && hasPremium) {
      setTranscriptionError('');
      void deepgramRef.current.start(lectureAudioOptionsRef.current);
    } else {
      deepgramRef.current.stop();
      if (isListening && !hasPremium) {
        setIsListening(false);
        setPaywallType('lecture');
        setShowPaywall(true);
      }
    }
  }, [isListening, hasPremium, isCheckingSub]);

  // Switching between microphone and system audio while a transcript is
  // running should reconnect Deepgram to the newly selected source.
  useEffect(() => {
    if (!isListeningRef.current || !hasPremium || isCheckingSub || !deepgramRef.current) return;
    deepgramRef.current.stop();
    setTranscriptionError('');
    void deepgramRef.current.start(lectureAudioOptionsRef.current);
  }, [lectureAudioSource]);


  const handleStopListening = () => {
    setIsTranscriptionPaused(false);
    setIsListening(false);
    try {
      deepgramRef.current?.stop();
    } catch (e) {
      console.warn('Error stopping deepgram:', e);
    }
    setInterimTranscript('');
  };

  const toggleTranscription = () => {
    if (isListening) {
      handleStopListening();
    } else {
      setIsTranscriptionPaused(false);
      setIsListening(true);
    }
  };

  const toggleTranscriptionPause = () => {
    if (isListening) {
      handleStopListening();
      setIsTranscriptionPaused(true);
    } else {
      toggleTranscription();
    }
  };

  const handleClose = async () => {
    setIsTranscriptionPaused(false);
    if (isListening) {
      setIsListening(false);
      try {
        deepgramRef.current?.stop();
      } catch { }
    }

    // Save lecture transcript + overlay chat to Supabase when closing (dashboard Conversation tab reads metadata.lecture_chat)
    try {
      const fullTranscript = transcriptLog.trim();
      const overlayChat = messages
        .filter((msg) => msg.sender === 'user' || msg.sender === 'ai')
        .map((msg) => ({
          role: msg.sender === 'user' ? ('user' as const) : ('assistant' as const),
          content: msg.text.trim(),
        }))
        .filter((turn) => turn.content.length > 0)
        .slice(-12);

      const hasTranscript = fullTranscript.length > 0;
      const hasChat = overlayChat.length > 0;

      // Persist local session state synchronously so it's instantly available
      const userMessages = messages.filter((msg) => msg.sender === 'user');
      if (userMessages.length > 0) {
        const firstUserMessage = userMessages[0].text.trim();
        if (firstUserMessage.length > 0) {
          localStorage.setItem('last_session_context', firstUserMessage);
          localStorage.setItem('session_context_type', 'chat');
        }
      } else if (transcriptLog.trim().length > 0) {
        const transcriptPreview = transcriptLog.trim().split(/\s+/).slice(0, 20).join(' ');
        localStorage.setItem('last_session_context', transcriptPreview);
        localStorage.setItem('session_context_type', 'transcript');
      } else {
        localStorage.removeItem('last_session_context');
        localStorage.removeItem('session_context_type');
      }

      if (hasTranscript) {
        localStorage.setItem('last_session_transcript', fullTranscript);
      }

      if (hasTranscript || hasChat) {
        const currentUserId = userId || localStorage.getItem('user_id');

        if (isPersistableUserId(currentUserId)) {
          const durationMs = Date.now() - sessionStartRef.current;
          const minutes = Math.floor(durationMs / 60000);
          const seconds = Math.floor((durationMs % 60000) / 1000);
          const durationStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;

          const firstUserChatTurn = overlayChat.find((t) => t.role === 'user')?.content;
          const title = sessionSnapshot?.title && sessionSnapshot.title !== 'New session' ? sessionSnapshot.title : deriveOverlaySessionTitle({
            hasTranscript,
            transcript: fullTranscript,
            summary: null,
            firstUserChat: firstUserChatTurn,
          });

          const row = {
            title,
            content: fullTranscript,
            duration: durationStr,
            source: 'overlay',
            summary: null,
            key_takeaways: null,
            metadata: {
              transcript_segments: transcriptSegments,
              session_id: Date.now(),
              ...(hasChat ? { lecture_chat: overlayChat } : {}),
            },
          };

          const resumeRowId = resumeTranscriptIdRef.current;
          if (resumeRowId) {
            await Promise.race([
              supabase.from('transcripts').update(row).eq('id', resumeRowId).eq('profile_id', currentUserId),
              new Promise((resolve) => setTimeout(resolve, 600)),
            ]);
          } else {
            await Promise.race([
              supabase.from('transcripts').insert({
                profile_id: currentUserId,
                ...row,
              }),
              new Promise((resolve) => setTimeout(resolve, 600)),
            ]);
          }
        }
      }
    } catch (error) {
      console.error('Error saving session context:', error);
    }

    try {
      const ipc = (window as any).electron?.ipcRenderer;
      if (ipc) {
        ipc.send('assistant:session-stop');
        ipc.send('close-overlay');
      } else {
        window.close();
      }
    } catch (err) {
      console.error('Failed to send close-overlay:', err);
    }
  };

  useEffect(() => () => clearTimeout(copiedTranscriptTimeout.current), []);

  const handleCopyTranscript = () => {
    void copyTextToClipboard(transcriptLog).then((ok) => {
      if (!ok) return;
      clearTimeout(copiedTranscriptTimeout.current);
      setCopiedTranscript(true);
      copiedTranscriptTimeout.current = setTimeout(() => setCopiedTranscript(false), 2000);
    });
  };

  const handleUpgradeToPro = () => {
    const pricingUrl = `${BILLING_WEB_ORIGIN}/pricing`;
    const openExternal = (window as any).electron?.openExternal;
    if (typeof openExternal === 'function') {
      void openExternal(pricingUrl);
      return;
    }
    window.open?.(pricingUrl, '_blank', 'noopener,noreferrer');
  };

  // Sync undetectability with main process (content protection on overlay + dashboard)
  useEffect(() => {
    const applyStealthFromMain = (stealthEnabled: boolean) => {
      setIsDetectable(!stealthEnabled);
    };
    void (async () => {
      try {
        const stealth = await (window as any).electron?.ipcRenderer?.invoke('privacy:getUndetectable');
        if (typeof stealth === 'boolean') applyStealthFromMain(stealth);
      } catch {
        /* ignore */
      }
    })();
    const unsub = (window as any).electron?.ipcRenderer?.on(
      'privacy:sync-from-main',
      (stealthEnabled: boolean) => applyStealthFromMain(Boolean(stealthEnabled)),
    );
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const toggleStealth = () => {
    const newDetectableState = !isDetectable;
    setIsDetectable(newDetectableState);
    (window as any).electron?.ipcRenderer?.send('set-detectable', newDetectableState);
  };

  /** Top-left back: leave settings, otherwise no-op in chat-only overlay. */
  const handleOverlayBack = () => {
    if (showSettings) {
      setShowSettings(false);
    }
  };

  const overlayBackTitle = showSettings ? 'Back' : 'Back';

  const cancelActiveAi = useCallback(() => {
    const requestId = activeAiRequestIdRef.current;
    if (!requestId) return;
    (window as any).electron?.ipcRenderer?.send('overlay:cancelAI', { requestId });
  }, []);

  const runAI = async (
    promptOverride?: string,
    options: {
      autoScan?: boolean;
      capturedImageBase64?: string;
      scanFingerprint?: string;
    } = {},
  ) => {
    const { autoScan = false, capturedImageBase64, scanFingerprint } = options;
    if (aiInFlightRef.current) return { ok: false, skipped: true };
    if (!hasPremium && freeChatCount >= 5) {
      setPaywallType('limit');
      setShowPaywall(true);
      if (autoScan) setIsAutoScanEnabled(false);
      return { ok: false, limit: true };
    }
    const userText = promptOverride ?? inputText.trim();

    aiInFlightRef.current = true;
    const requestId = globalThis.crypto?.randomUUID?.() || `assistant-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    activeAiRequestIdRef.current = requestId;
    setActiveAiRequestId(requestId);
    streamingResponseRef.current = '';
    setStreamingResponse('');
    setIsThinking(true);
    try {
      // 📸 CAPTURE SCREEN for AI analysis if enabled
      let imageBase64: string | null = capturedImageBase64 || null;
      if (!imageBase64 && isScreenContextEnabled) {
        try {
          const raw = await (window as any).electron?.ipcRenderer?.invoke('capture-screen', {
            screenIndex: selectedScreen,
            excludeOverlay: true,
          });
          if (raw && typeof raw === 'object' && raw.ok === false) {
            setMessages((prev) => [...prev, { sender: 'system', text: raw.message || 'HeySolvely could not capture your screen. Check your screen recording permission and try again.' }]);
            return { ok: false, error: true, screenCapture: true };
          }
          if (typeof raw !== 'string' || !raw) {
            setMessages((prev) => [...prev, { sender: 'system', text: 'HeySolvely could not capture your screen. Check your screen recording permission and try again.' }]);
            return { ok: false, error: true, screenCapture: true };
          }
          imageBase64 = raw;
        } catch (capErr) {
          console.error("❌ [Capture] Failed:", capErr);
          setMessages((prev) => [...prev, {
            sender: 'system',
            text: (capErr as any)?.message || 'HeySolvely could not capture your screen. Check your screen recording permission and try again.',
          }]);
          return { ok: false, error: true, screenCapture: true };
        }
      }

      const transcriptData = (isLectureContextEnabled && transcriptLog.trim().length > 0)
        // Recent lecture context is the most useful for a question and keeps
        // the request small enough for a quick response during long sessions.
        ? transcriptLog.trim().slice(-8_000)
        : undefined;
      const responseStyle = localStorage.getItem('overlay_response_style') || 'adaptive';
      const customInstructions = localStorage.getItem('overlay_custom_instructions') || '';

      // 🔒 Call the SECURE main-process AI handler (keys never leave main process)
      const result = await (window as any).electron?.ipcRenderer?.invoke('overlay:askAI', {
        text: userText,
        imageBase64: imageBase64 || undefined,
        transcriptData,
        thinkingLevel: isReasoningMode ? 'medium' : 'minimal',
        isAnswerOnly: isAnswerOnlyMode,
        autoScan,
        responseStyle,
        customInstructions,
        requestId,
        publishableKey: supabasePublishableKey,
      }) as {
        ok: boolean;
        answer?: string;
        message?: string;
        code?: string;
        status?: number;
        requestId?: string;
        usage?: { freeUsesRemaining?: number | null; successfulScan?: boolean; usefulAnswer?: boolean };
      } | undefined;

      if (!result?.ok && (result?.code === 'free_usage_limit' || result?.status === 402)) {
        setFreeChatCount(5);
        setPaywallType('limit');
        setShowPaywall(true);
        setIsAutoScanEnabled(false);
        return { ok: false, limit: true };
      }

      if (autoScan && !result?.ok) {
        setIsAutoScanEnabled(false);
        setMessages((prev) => [
          ...prev,
          {
            sender: 'system',
            text: result?.message || 'Auto answer scan was paused by its usage protection.',
          },
        ]);
        return { ok: false, rateLimited: true };
      }

      if (!result?.ok) {
        setMessages((prev) => [...prev, {
          sender: 'system',
          text: `❌ ${result?.message || 'The assistant could not complete that request.'}`,
          retryPrompt: userText,
        }]);
        return { ok: false, error: true };
      }

      const response = result?.ok ? (result.answer ?? streamingResponseRef.current) : '';
      const trimmedResponse = response.trim();
      const isNoQuestionDetected =
        /^NO_NEW_QUESTION\b/i.test(trimmedResponse) ||
        /NO_NEW_QUESTION/i.test(trimmedResponse) ||
        /no (?:clear )?(?:question|useful context) (?:is )?visible/i.test(trimmedResponse) ||
        /please open or display relevant content/i.test(trimmedResponse) ||
        /no (?:readable )?question (?:detected|found|visible)/i.test(trimmedResponse) ||
        /no clear context detected/i.test(trimmedResponse);
      const isNoNewQuestion = autoScan ? isNoQuestionDetected : false;

      if (autoScan && result?.ok && scanFingerprint) {
        autoScanFingerprintRef.current = scanFingerprint;
      }

      const fallbackMsg = result?.message
        || (hasPremium
          ? '❌ No response from HeySolvely. Please try again or check your connection.'
          : '❌ Free assistant limit reached (5/5 total). Upgrade to Pro for unlimited access.');

      if (!isNoNewQuestion) {
        const finalAiText = isNoQuestionDetected ? 'No question detected on screen.' : (response || fallbackMsg);
        // Keep the captured screen only in this overlay's in-memory message
        // state. It is sent to the secure main-process request above, but the
        // session persistence path stores text only and never receives this image.
        const storedImage = imageBase64
          ? (imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64)
          : null;
        setMessages(prev => [...prev, { sender: 'ai', text: finalAiText, image: storedImage }]);
      }

      if (typeof result?.usage?.freeUsesRemaining === 'number') {
        setFreeChatCount(Math.max(0, 5 - result.usage.freeUsesRemaining));
        if (autoScan && result.usage.freeUsesRemaining <= 0) setIsAutoScanEnabled(false);
      }

      return {
        ok: Boolean(result?.ok),
        noNewQuestion: isNoNewQuestion,
        successfulScan: Boolean(result?.usage?.successfulScan),
        usefulAnswer: Boolean(result?.usage?.usefulAnswer),
      };

    } catch (err: any) {
      console.error("❌ [AI] Error:", err);
      setMessages(prev => [...prev, {
        sender: 'system',
        text: `❌ Response Error: ${err?.message || "Unknown error"}.`,
        retryPrompt: userText,
      }]);
      return { ok: false, error: true };
    } finally {
      aiInFlightRef.current = false;
      activeAiRequestIdRef.current = null;
      setActiveAiRequestId(null);
      streamingResponseRef.current = '';
      setStreamingResponse('');
      setIsThinking(false);
      if (!promptOverride) {
        setInputText("");
      }
    }
  };

  useEffect(() => {
    if (
      !isAutoScanEnabled
      || showSettings
      || !isCardVisible
      || !isScreenContextEnabled
      || isCheckingSub
    ) {
      return;
    }

    let cancelled = false;
    const baseIntervalSec = Math.max(
      MIN_AUTO_SCAN_INTERVAL_SEC,
      Math.min(MAX_AUTO_SCAN_INTERVAL_SEC, autoScanIntervalSec),
    );

    const markIdleScan = () => {
      autoScanIdleStreakRef.current += 1;

      if (autoScanIdleStreakRef.current >= AUTO_SCAN_MAX_IDLE_SCANS) {
        setIsAutoScanEnabled(false);
        if (!autoScanIdleNotifiedRef.current) {
          autoScanIdleNotifiedRef.current = true;
          setMessages((prev) => [
            ...prev,
            {
              sender: 'system',
              text: `Auto answer scan paused after ${AUTO_SCAN_MAX_IDLE_SCANS} checks without a new question.`,
            },
          ]);
        }
        return;
      }

      autoScanDelaySecRef.current = Math.min(
        MAX_AUTO_SCAN_INTERVAL_SEC,
        Math.max(baseIntervalSec, autoScanDelaySecRef.current + baseIntervalSec),
      );
      autoScanNextAllowedAtRef.current = Date.now() + autoScanDelaySecRef.current * 1000;
    };

    const markActiveScan = () => {
      autoScanIdleStreakRef.current = 0;
      autoScanDelaySecRef.current = baseIntervalSec;
      autoScanNextAllowedAtRef.current = Date.now() + baseIntervalSec * 1000;
    };

    const scanScreen = async () => {
      if (cancelled || aiInFlightRef.current) return;

      const now = Date.now();
      if (now < autoScanNextAllowedAtRef.current) return;
      if (autoScanRequestCountRef.current >= AUTO_SCAN_MAX_REQUESTS_PER_SESSION) {
        setIsAutoScanEnabled(false);
        if (!autoScanLimitNotifiedRef.current) {
          autoScanLimitNotifiedRef.current = true;
          setMessages((prev) => [
            ...prev,
            {
              sender: 'system',
              text: `Auto answer scan paused after ${AUTO_SCAN_MAX_REQUESTS_PER_SESSION} requests this session to protect usage.`,
            },
          ]);
        }
        return;
      }

      if (now - lastAutoScanRequestAtRef.current < baseIntervalSec * 1000) return;

      if (!hasPremium && freeChatCount >= 5) {
        setIsAutoScanEnabled(false);
        setPaywallType('limit');
        setShowPaywall(true);
        return;
      }

      try {
        const raw = await (window as any).electron?.ipcRenderer?.invoke('capture-screen', {
          screenIndex: selectedScreen,
          excludeOverlay: true,
        });
        if (raw && typeof raw === 'object' && raw.ok === false) {
          setIsAutoScanEnabled(false);
          setMessages((prev) => [...prev, {
            sender: 'system',
            text: raw.message || 'HeySolvely could not capture your screen. Check your screen recording permission and try again.',
          }]);
          return;
        }
        if (cancelled || typeof raw !== 'string' || !raw) return;

        const scanFingerprint = fingerprintScreenImage(raw);
        if (scanFingerprint === autoScanFingerprintRef.current) {
          markIdleScan();
          return;
        }

        autoScanRequestCountRef.current += 1;
        lastAutoScanRequestAtRef.current = Date.now();

        const scanResult = await runAI(AUTO_SCAN_PROMPT, {
          autoScan: true,
          capturedImageBase64: raw,
          scanFingerprint,
        });

        if (cancelled) return;
        if (scanResult?.ok && scanResult.noNewQuestion) {
          markIdleScan();
        } else if (scanResult?.ok) {
          markActiveScan();
        }
      } catch (error) {
        console.error('[Auto Scan] Failed:', error);
      }
    };

    void scanScreen();
    const intervalId = window.setInterval(() => {
      void scanScreen();
    }, baseIntervalSec * 1000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [
    isAutoScanEnabled,
    showSettings,
    isCardVisible,
    isScreenContextEnabled,
    isCheckingSub,
    hasPremium,
    freeChatCount,
    selectedScreen,
    isReasoningMode,
    isAnswerOnlyMode,
    isLectureContextEnabled,
    transcriptLog,
    autoScanIntervalSec,
  ]);

  const handleSend = async () => {
    if (aiInFlightRef.current || isThinking) return;
    if (!hasPremium && freeChatCount >= 5) {
      setPaywallType('limit');
      setShowPaywall(true);
      return;
    }

    chatNearBottomRef.current = true;

    if (inputText.trim()) {
      const text = inputText.trim();
      setInputText("");
      setMessages(prev => [...prev, { sender: 'user', text }]);
      await runAI(text);
    } else {
      const autoPrompt = isAnswerOnlyMode ? 'Answer every question on screen.' : 'Analyze my screen';
      setMessages(prev => [...prev, { sender: 'user', text: autoPrompt }]);
      await runAI(autoPrompt);
    }
  };

  const sendPresetQuestion = async (text: string) => {
    if (aiInFlightRef.current || isThinking) return;
    if (!hasPremium && freeChatCount >= 5) {
      setPaywallType('limit');
      setShowPaywall(true);
      return;
    }
    chatNearBottomRef.current = true;
    setInputText('');
    setMessages((prev) => [...prev, { sender: 'user', text }]);
    await runAI(text);
  };

  const retryFailedRequest = async (prompt: string, messageIndex: number) => {
    if (aiInFlightRef.current || isThinking || !prompt.trim()) return;
    setMessages((prev) => [
      ...prev.slice(0, messageIndex),
      ...prev.slice(messageIndex + 1),
      { sender: 'user', text: prompt },
    ]);
    chatNearBottomRef.current = true;
    await runAI(prompt);
  };

  handleSendRef.current = handleSend;

  // Keyboard shortcuts — uses keybinds from settings (synced via main process)
  useEffect(() => {
    const moveDistance = 50;
    const scrollAmount = 80;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (showSettings) return;

      if (showPaywall && e.key === 'Escape') {
        e.preventDefault();
        setShowPaywall(false);
        return;
      }

      const binds = overlayKeybinds;

      if (eventMatchesAccelerator(e, binds.toggleOverlay)) {
        e.preventDefault();
        (window as any).electron?.ipcRenderer?.send('hide-overlay');
        return;
      }

      if (eventMatchesAccelerator(e, binds.clearChat)) {
        e.preventDefault();
        setMessages([]);
        void (window as any).electron?.ipcRenderer?.invoke('assistant:clear-chat').catch(() => undefined);
        return;
      }

      if (eventMatchesAccelerator(e, binds.scrollUp) || eventMatchesAccelerator(e, binds.scrollDown)) {
        const scrollTarget = activeTab === 'chat' ? chatScrollRef.current : transcriptScrollRef.current;
        if (scrollTarget) {
          e.preventDefault();
          const isUp = eventMatchesAccelerator(e, binds.scrollUp);
          if (isUp) {
            chatNearBottomRef.current = false;
            transcriptNearBottomRef.current = false;
          }
          scrollTarget.scrollBy({ top: isUp ? -scrollAmount : scrollAmount, behavior: 'smooth' });
          updateChatNearBottom();
          updateTranscriptNearBottom();
        }
        return;
      }

      if (e.key === 'PageUp' || e.key === 'PageDown') {
        const scrollTarget = activeTab === 'chat' ? chatScrollRef.current : transcriptScrollRef.current;
        if (scrollTarget) {
          e.preventDefault();
          const pageDelta = e.key === 'PageUp' ? -(scrollTarget.clientHeight * 0.75) : (scrollTarget.clientHeight * 0.75);
          if (pageDelta < 0) {
            chatNearBottomRef.current = false;
            transcriptNearBottomRef.current = false;
          }
          scrollTarget.scrollBy({ top: pageDelta, behavior: 'smooth' });
          setTimeout(() => {
            updateChatNearBottom();
            updateTranscriptNearBottom();
          }, 150);
          return;
        }
      }

      if ((e.altKey && e.key === 'ArrowUp') || (e.altKey && e.key === 'ArrowDown')) {
        const scrollTarget = activeTab === 'chat' ? chatScrollRef.current : transcriptScrollRef.current;
        if (scrollTarget) {
          e.preventDefault();
          const arrowDelta = e.key === 'ArrowUp' ? -scrollAmount : scrollAmount;
          if (arrowDelta < 0) {
            chatNearBottomRef.current = false;
            transcriptNearBottomRef.current = false;
          }
          scrollTarget.scrollBy({ top: arrowDelta, behavior: 'smooth' });
          setTimeout(() => {
            updateChatNearBottom();
            updateTranscriptNearBottom();
          }, 150);
          return;
        }
      }

      if (eventMatchesAccelerator(e, binds.moveLeft)) {
        e.preventDefault();
        (window as any).electron?.ipcRenderer?.send('move-overlay-window', { direction: 'left', distance: moveDistance });
        return;
      }
      if (eventMatchesAccelerator(e, binds.moveRight)) {
        e.preventDefault();
        (window as any).electron?.ipcRenderer?.send('move-overlay-window', { direction: 'right', distance: moveDistance });
        return;
      }
      if (eventMatchesAccelerator(e, binds.moveUp)) {
        e.preventDefault();
        (window as any).electron?.ipcRenderer?.send('move-overlay-window', { direction: 'up', distance: moveDistance });
        return;
      }
      if (eventMatchesAccelerator(e, binds.moveDown)) {
        e.preventDefault();
        (window as any).electron?.ipcRenderer?.send('move-overlay-window', { direction: 'down', distance: moveDistance });
        return;
      }

      if (eventMatchesAccelerator(e, binds.askAi)) {
        if (aiInFlightRef.current || isThinking) return;
        e.preventDefault();
        void handleSend();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [overlayKeybinds, showSettings, activeTab, isThinking, hasPremium, freeChatCount, updateChatNearBottom, updateTranscriptNearBottom]);

  // Visual Helpers
  const getThemeColor = () => {
    return '#0096F3'; // Unified HeySolvely accent color
  };

  // Convert hex to HSL for button styling


  const getSendButtonHoverStyles = () => {
    return {
      filter: 'brightness(1.1)',
      opacity: 1,
    };
  };

  const getPaywallButtonStyles = () => {
    return {
      ...chatSendButtonStyles,
      // Keep these tokens local so the same send-button colors resolve in both tabs.
      ...({
        '--chat-blue-top': '#2d9fe8',
        '--chat-blue-bottom': '#1689d2',
        '--chat-blue-highlight': '#60b9f4',
      } as React.CSSProperties),
      borderRadius: '9999px',
      minHeight: '42px',
      padding: '10px 24px',
      fontSize: '15px',
      fontWeight: 600,
      fontFamily: '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
      outline: 'none',
    };
  };





  const overlaySurface = backgroundTheme === 'light-black'
    ? {
        ...glassSurface,
        backgroundColor: 'rgba(10, 10, 10, 0.95)',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
      }
    : glassSurface;






  // Save opacity setting
  useEffect(() => {
    localStorage.setItem('overlay_opacity', String(overlayOpacity));
  }, [overlayOpacity]);

  // Save scale setting
  useEffect(() => {
    localStorage.setItem('overlay_scale', String(overlayScale));
  }, [overlayScale]);

  // Listen for scale changes from main settings
  useEffect(() => {
    const handleScaleChange = (e: any) => {
      if (e.detail !== undefined) {
        setOverlayScale(parseFloat(e.detail));
      }
    };
    window.addEventListener('overlayScaleChanged', handleScaleChange);

    // Trigger initial window resize if we have a saved scale
    const savedScale = localStorage.getItem('overlay_scale');
    if (savedScale) {
      const scale = parseFloat(savedScale);
      (window as any).electron?.ipcRenderer?.send('resize-overlay', scale);
    }

    return () => {
      window.removeEventListener('overlayScaleChanged', handleScaleChange);
    };
  }, []);

  // Apply opacity to overlay - handled inline in container style

  // Get available screens on mount
  useEffect(() => {
    const getScreens = async () => {
      try {
        // Request screen count from main process
        const count = await (window as any).electron?.ipcRenderer?.invoke('get-screen-count');
        if (count) {
          setAvailableScreens(count);
        }
      } catch (error) {
        console.error('Error getting screen count:', error);
      }
    };
    getScreens();
  }, []);

  // Ensure root element doesn't have theme background when overlay is active
  useEffect(() => {
    const root = document.getElementById('root');
    if (root) {
      root.classList.remove('theme-transparent', 'theme-light-black');
      root.style.backgroundColor = 'transparent';
    }
  }, []);


  const transcriptHeader = activeTab === 'transcript' && isCardVisible;
  const overlayBridge = (window as any).electron;
  const usesCustomWindowDrag = overlayBridge?.platform === 'win32' || overlayBridge?.platform === 'darwin';

  const startWindowDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!usesCustomWindowDrag || showSettings || event.button !== 0 || !event.isPrimary) return;
    if (event.target instanceof Element && event.target.closest('button, input, select, textarea, a, [role="button"]')) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    windowDragPointer.current = event.pointerId;
    overlayBridge.ipcRenderer.send('overlay:drag-window', 'start');
  };

  const moveWindowDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (windowDragPointer.current === event.pointerId) {
      overlayBridge.ipcRenderer.send('overlay:drag-window', 'move');
    }
  };

  const finishWindowDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (windowDragPointer.current !== event.pointerId) return;
    windowDragPointer.current = null;
    overlayBridge.ipcRenderer.send('overlay:drag-window', 'end');
  };
  const transcriptionPlayback = (
    <TranscriptionPlayback
      listening={isListening}
      paused={isTranscriptionPaused}
      onTogglePause={toggleTranscriptionPause}
      onStop={handleStopListening}
    />
  );
  const autoScanIndicator = isAutoScanEnabled && isCardVisible && (
    <div style={styles.autoScanHeaderIndicator}>
      <BoltFilled size={12} color="#38bdf8" />
      <span style={styles.autoScanHeaderTimer}>
        {isAutoScanningNow ? 'Scanning…' : `${autoScanCountdown}s`}
      </span>
    </div>
  );

  return (
    <div style={{ ...styles.container, opacity: overlayOpacity }}>
      {/* Tinted overlay to dim desktop while keeping it visible */}
      <div style={styles.tintOverlay}></div>

      <GlassCard style={{
        ...styles.mainCard,
        ...overlaySurface,
        width: isCardVisible ? 'calc(100% - 16px)' : '254px',
        maxWidth: isCardVisible ? '492px' : '254px',
        maxHeight: isCardVisible ? '800px' : '44px',
        height: isCardVisible ? 'auto' : '44px',
        borderRadius: isCardVisible ? '24px' : '999px',
        opacity: 1,
        transition: 'all 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        overflow: 'hidden',
        pointerEvents: 'auto',
        marginTop: '12px',
        boxShadow: isCardVisible
          ? '0 20px 40px rgba(0, 0, 0, 0.4), inset 0 0 0 1px rgba(255, 255, 255, 0.05)'
          : '0 8px 24px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.15)',
      }}>
        {/* Settings Modal */}
        {showSettings && (
          <SettingsModal
            onClose={() => setShowSettings(false)}
            selectedScreen={selectedScreen}
            availableScreens={availableScreens}
            audioSource={lectureAudioSource}
            onAudioSourceChange={handleLectureAudioSourceChange}
            audioError={transcriptionError}
            lectureContextEnabled={isLectureContextEnabled}
            onLectureContextChange={(enabled) => {
              setIsLectureContextEnabled(enabled);
              localStorage.setItem('lecture_context_enabled', String(enabled));
            }}
            onScreenChange={(screen) => {
              setSelectedScreen(screen);
              (window as any).electron?.ipcRenderer?.send('switch-screen', screen);
            }}
          />
        )}
        {/* --- HEADER --- */}
        <div
          className={transcriptHeader ? 'overlay-transcript-header' : undefined}
          onPointerDown={startWindowDrag}
          onPointerMove={moveWindowDrag}
          onLostPointerCapture={finishWindowDrag}
          style={{
            ...styles.tabContainer,
            height: '44px',
            boxSizing: 'border-box',
            padding: isCardVisible ? '8px var(--overlay-header-inset, 12px)' : '6px 12px',
            gap: 'var(--overlay-header-gap, 6px)',
            transition: 'padding 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
            ...({ WebkitAppRegion: showSettings || usesCustomWindowDrag ? 'no-drag' : 'drag' } as any),
            touchAction: usesCustomWindowDrag ? 'none' : undefined,
            pointerEvents: showSettings ? 'none' : 'auto',
          }}
        >
          <button
            onClick={() => {
              if (!isCardVisible) setIsCardVisible(true);
              setShowSettings(!showSettings);
            }}
            style={{ ...styles.homeBtn, ...({ WebkitAppRegion: 'no-drag' } as any) }}
            aria-label={t('Overlay Settings')}
            tabIndex={showSettings ? -1 : 0}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#fff';
              e.currentTarget.style.transform = 'scale(1.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#aaa';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            onMouseDown={(e) => {
              e.currentTarget.style.transform = 'scale(0.92)';
            }}
            onMouseUp={(e) => {
              e.currentTarget.style.transform = 'scale(1.1)';
            }}
          >
            <SettingsIcon size={OVERLAY_SETTINGS_ICON_SIZE} color="currentColor" />
          </button>

          {/* Overlay tabs (shown when expanded) */}
          <div
            className={`overlay-tabs${transcriptHeader ? ' overlay-transcript-tabs' : ''}`}
            data-active-tab={activeTab}
            inert={!isCardVisible || showSettings}
            style={{
              position: transcriptHeader ? 'relative' : 'absolute',
              left: transcriptHeader ? undefined : '50%',
              translate: transcriptHeader ? undefined : '-50% 0',
              transform: isCardVisible ? 'scale(1)' : 'scale(0.75)',
              opacity: isCardVisible ? 1 : 0,
              pointerEvents: isCardVisible ? 'auto' : 'none',
            }}
          >
            <div className="overlay-tab-indicator" aria-hidden="true" />
            <button
              type="button"
              className="overlay-tab overlay-tab--chat"
              aria-pressed={activeTab === 'chat'}
              onClick={() => {
                setActiveTab('chat');
                setTimeout(() => focusChatInput(), 0);
              }}
            >
              {t('Chat')}
            </button>
            <button
              type="button"
              className="overlay-tab overlay-tab--transcript"
              aria-pressed={activeTab === 'transcript'}
              onClick={() => setActiveTab('transcript')}
            >
              {t('Transcript')}
            </button>
            {transcriptHeader && (
              <>
                {transcriptionPlayback}
                <button
                  type="button"
                  className="overlay-action-button overlay-input-surface overlay-transcript-copy"
                  data-copied={copiedTranscript}
                  onClick={handleCopyTranscript}
                  disabled={!hasTranscriptText}
                  aria-label={t('Copy all transcript text')}
                >
                  <span className="overlay-transcript-copy-state" aria-hidden="true">
                    <CopyIcon size={14} />
                    <span className="overlay-transcript-copy-label">{t('Copy all')}</span>
                  </span>
                  <span className="overlay-transcript-copy-state overlay-transcript-copy-confirmation" aria-hidden="true">
                    <CheckCircleIcon size={14} />
                    <span className="overlay-transcript-copy-label">{t('Copied!')}</span>
                  </span>
                </button>
                <span className="overlay-transcript-accessible-text" role="status">{copiedTranscript ? t('Transcript copied') : ''}</span>
              </>
            )}
          </div>

          {!transcriptHeader && autoScanIndicator}

          {/* Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginLeft: 'auto', paddingLeft: 'var(--overlay-controls-inset, 8px)' }}>
            <button
              onClick={() => setIsCardVisible(!isCardVisible)}
              style={{ ...styles.controlBtn, color: '#aaa', ...({ WebkitAppRegion: 'no-drag' } as any) }}
              aria-label={t(isCardVisible ? 'Collapse overlay' : 'Expand overlay')}
              tabIndex={showSettings ? -1 : 0}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#fff';
                e.currentTarget.style.transform = 'scale(1.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#aaa';
                e.currentTarget.style.transform = 'scale(1)';
              }}
              onMouseDown={(e) => {
                e.currentTarget.style.transform = 'scale(0.92)';
              }}
              onMouseUp={(e) => {
                e.currentTarget.style.transform = 'scale(1.1)';
              }}
            >
              <MinusIcon size={OVERLAY_UI_ICON_SIZE} color="currentColor" />
            </button>

            <button
              onClick={handleClose}
              style={{ ...styles.controlBtn, color: '#aaa', ...({ WebkitAppRegion: 'no-drag' } as any) }}
              aria-label={t('Close overlay')}
              tabIndex={showSettings ? -1 : 0}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#ff5252';
                e.currentTarget.style.transform = 'scale(1.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#aaa';
                e.currentTarget.style.transform = 'scale(1)';
              }}
              onMouseDown={(e) => {
                e.currentTarget.style.transform = 'scale(0.92)';
              }}
              onMouseUp={(e) => {
                e.currentTarget.style.transform = 'scale(1.1)';
              }}
            >
              <XIcon size={OVERLAY_UI_ICON_SIZE} color="currentColor" />
            </button>
          </div>

          {/* Collapsed Pill Media Controls */}
          <div inert={isCardVisible || showSettings} style={{
            position: 'absolute',
            left: '50%',
            transform: !isCardVisible ? 'translateX(-50%)' : 'translateX(-50%) scale(0.75)',
            opacity: !isCardVisible ? 1 : 0,
            pointerEvents: !isCardVisible ? 'auto' : 'none',
            zIndex: 10,
            transition: 'opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
          }}>
            {!isCardVisible && transcriptionPlayback}
          </div>
        </div>

        {/* --- CHAT CONTENT --- */}
        {activeTab === 'chat' && (
          <div className="overlay-chat" style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            opacity: isCardVisible ? 1 : 0,
            pointerEvents: isCardVisible ? 'auto' : 'none',
            transition: 'opacity 0.2s ease',
          }}>
            <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div
                id="chat-scroll-area"
                className="overlay-scroll-area"
                ref={chatScrollRef}
                style={styles.chatArea}
                tabIndex={-1}
              >
                {messages.map((msg, i) => {
                  const isUser = msg.sender === 'user';
                  const isSystem = msg.sender === 'system';

                  return (
                    <div key={i} style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignSelf: isUser ? 'flex-end' : 'flex-start',
                      maxWidth: '75%',
                      width: 'fit-content',
                      gap: '4px',
                      marginBottom: '2px',
                      animation: 'messageSlideIn 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards'
                    }}
                      onMouseEnter={() => setHoveredIndex(i)}
                      onMouseLeave={() => setHoveredIndex(null)}
                    >
                      {/* Viewed Screen label — preview appears below on hover, above AI response bubble */}
                      {!isUser && !isSystem && msg.image && (
                        <div
                          style={{
                            position: 'relative',
                            alignSelf: 'flex-start',
                            marginBottom: '6px',
                          }}
                          onMouseEnter={() => setViewedScreenHoverIndex(i)}
                          onMouseLeave={() => setViewedScreenHoverIndex(null)}
                        >
                          <span
                            style={{
                              fontSize: '12px',
                              fontWeight: 500,
                              color: viewedScreenHoverIndex === i ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.45)',
                              userSelect: 'none',
                              cursor: 'default',
                              transition: 'color 0.2s ease',
                              lineHeight: 1.4,
                            }}
                          >
                            {t('Viewed Screen')}
                          </span>
                          <div
                            aria-hidden
                            style={{
                              position: 'absolute',
                              top: '100%',
                              left: 0,
                              marginTop: '8px',
                              width: '180px',
                              height: '101px',
                              borderRadius: '8px',
                              overflow: 'hidden',
                              border: '1px solid rgba(255, 255, 255, 0.15)',
                              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
                              backgroundColor: 'rgba(22, 22, 26, 0.95)',
                              backdropFilter: 'blur(12px)',
                              WebkitBackdropFilter: 'blur(12px)',
                              pointerEvents: 'none',
                              opacity: viewedScreenHoverIndex === i ? 1 : 0,
                              transform: viewedScreenHoverIndex === i ? 'translateY(0) scale(1)' : 'translateY(-6px) scale(0.95)',
                              transformOrigin: 'top left',
                              transition: 'opacity 0.25s cubic-bezier(0.4, 0, 0.2, 1), transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                              zIndex: 1000,
                            }}
                          >
                            <img
                              src={`data:image/png;base64,${msg.image}`}
                              alt=""
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                display: 'block',
                              }}
                            />
                          </div>
                        </div>
                      )}

                      <div style={{
                        display: 'flex',
                        flexDirection: isUser ? 'row-reverse' : 'row',
                        alignItems: 'flex-start',
                        gap: '8px',
                        width: '100%'
                      }}>
                        <div
                          className={isUser ? 'cluely-user-message' : undefined}
                          dir="auto"
                          style={{
                            ...styles.bubble,
                            ...(!isUser ? styles.solutionBubble : {}),
                            flex: 0,
                            backgroundColor: isUser ? 'transparent' : 'transparent',
                            background: isUser
                              ? 'linear-gradient(180deg, var(--message-top) 0%, var(--message-bottom) 100%)'
                              : 'transparent',
                            backgroundImage: isUser
                              ? 'linear-gradient(180deg, var(--message-top) 0%, var(--message-bottom) 100%)'
                              : 'none',
                            border: isUser ? 'none' : '0',
                            borderTop: isUser ? 'none' : undefined,
                            borderColor: isUser ? 'transparent' : 'transparent',
                            backdropFilter: 'none',
                            WebkitBackdropFilter: 'none',
                            boxShadow: isUser
                              ? '0 6px 14px rgba(0, 0, 0, 0.18), 0 0 0 0.5px var(--message-top), inset 0 -1px var(--message-bottom), inset 0 0.5px var(--message-highlight)'
                              : 'none',
                            color: isUser ? 'var(--foreground, #ffffff)' : 'rgba(255, 255, 255, 0.95)',
                            opacity: isSystem ? 0.9 : 1,
                            textAlign: 'start',
                            borderWidth: '0',
                            borderStyle: 'solid',
                            borderRadius: isUser
                              ? '11px 11px 4px 11px'
                              : '0'
                          }}
                        >
                          {isUser ? msg.text : <FormattedMessage text={msg.text} />}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleCopyMessage(msg.text, i);
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            borderRadius: '0',
                            color: copiedIndex === i ? '#ffffff' : 'rgba(255, 255, 255, 0.4)',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: (hoveredIndex === i || copiedIndex === i) ? 1 : 0,
                            transform: (hoveredIndex === i && hoveredIndex !== null) ? 'scale(1.15)' : 'scale(1)',
                            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            marginTop: '6px',
                            backdropFilter: 'none',
                          }}
                          onMouseEnter={(e) => {
                            if (copiedIndex !== i) e.currentTarget.style.color = 'rgba(255, 255, 255, 0.9)';
                          }}
                          onMouseLeave={(e) => {
                            if (copiedIndex !== i) e.currentTarget.style.color = 'rgba(255, 255, 255, 0.4)';
                          }}
                          aria-label={t('Copy message')}
                        >
                          {copiedIndex === i ? (
                            <span style={{ display: 'flex', animation: 'bounce 0.3s ease-out' }}>
                              <CheckCircleIcon size={16} />
                            </span>
                          ) : (
                            <CopyIcon size={16} />
                          )}
                        </button>

                        {isSystem && msg.retryPrompt && (
                          <button
                            type="button"
                            onClick={() => void retryFailedRequest(msg.retryPrompt!, i)}
                            disabled={isThinking}
                            style={{
                              background: 'transparent',
                              border: '1px solid rgba(255, 255, 255, 0.2)',
                              borderRadius: '999px',
                              color: 'rgba(255, 255, 255, 0.7)',
                              cursor: isThinking ? 'not-allowed' : 'pointer',
                              fontSize: '11px',
                              padding: '3px 8px',
                              opacity: isThinking ? 0.5 : 1,
                              alignSelf: 'center',
                            }}
                          >
                            Retry
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {streamingResponse && (
                  <div dir="auto" style={{
                    ...styles.thinkingContainer,
                    color: 'rgba(255, 255, 255, 0.94)',
                    animation: 'fadeIn 0.2s ease-out',
                  }}>
                    <FormattedMessage text={streamingResponse} />
                  </div>
                )}

                {/* Shimmering Thinking Indicator */}
                {isThinking && !streamingResponse && (
                  <div style={{
                    ...styles.thinkingContainer,
                    animation: 'fadeIn 0.3s ease-out'
                  }}>
                    <span style={styles.thinkingShimmer}>
                      {(isAnswerOnlyMode
                        ? thinkingTextsAnswerOnly
                        : isReasoningMode
                          ? thinkingTextsBalanced
                          : thinkingTextsDefault)[thinkingStep]}
                    </span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {isCardVisible && !showPaywall && (
                <button
                  type="button"
                  className="overlay-action-button overlay-chat-jump-button"
                  style={overlaySurface}
                  disabled={!showJumpToLatest}
                  aria-label={t('Jump to latest messages')}
                  aria-controls="chat-scroll-area"
                  onClick={(event) => {
                    const el = chatScrollRef.current;
                    if (!el) return;
                    if (event.detail === 0) el.focus({ preventScroll: true });
                    el.scrollTo({
                      top: el.scrollHeight,
                      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                    });
                  }}
                >
                  <span aria-hidden="true" style={{ font: `500 ${OVERLAY_UI_ICON_SIZE}px/1 ${keybindFontFamily}` }}>
                    {KEYBIND_DOWN_ARROW}
                  </span>
                </button>
              )}

              {/* --- UPGRADE TO PRO PAYWALL OVERLAY --- */}
              {showPaywall && (
                <div style={styles.paywallOverlay}>
                  <h2 style={styles.paywallTitle}>{t('Upgrade to Pro')}</h2>
                  <p style={styles.paywallText}>
                    Your free assistant limit has been reached. Upgrade to Pro for unlimited access.
                  </p>
                  <button
                    type="button"
                    style={getPaywallButtonStyles()}
                    onClick={handleUpgradeToPro}
                    onMouseEnter={(e) => {
                      const hoverStyles = getSendButtonHoverStyles();
                      Object.assign(e.currentTarget.style, hoverStyles);
                      e.currentTarget.style.transform = 'scale(1.03)';
                    }}
                    onMouseLeave={(e) => {
                      Object.assign(e.currentTarget.style, {
                        ...getPaywallButtonStyles(),
                        transform: 'scale(1)',
                        filter: 'none',
                      });
                    }}
                    onMouseDown={(e) => {
                      e.currentTarget.style.transform = 'scale(0.98)';
                    }}
                    onMouseUp={(e) => {
                      e.currentTarget.style.transform = 'scale(1.03)';
                    }}
                  >
                    <span>{t('Get Pro')}</span>
                    <ArrowRightIcon size={16} color="#ffffff" />
                  </button>
                </div>
              )}
            </div>

            {/* --- FOOTER (INPUT & MODES) --- */}
            <div style={styles.footer}>
              {messages.length === 0 && !isThinking && (
                <div style={styles.presetQuestions}>
                  {[
                    'What\'s on my screen?',
                    'Explain this step by step',
                    'Help me solve this',
                  ].map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => void sendPresetQuestion(question)}
                      style={styles.presetQuestionBtn}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.03))';
                        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.45)';
                        e.currentTarget.style.color = 'rgba(255, 255, 255, 0.95)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'linear-gradient(135deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.01))';
                        e.currentTarget.style.borderColor = 'rgba(200, 200, 200, 0.3)';
                        e.currentTarget.style.color = 'rgba(255, 255, 255, 0.75)';
                      }}
                    >
                      {question}
                    </button>
                  ))}
                </div>
              )}

              <div style={styles.inputWrapper}>
                <div
                  ref={inputBarRef}
                  className="overlay-input-surface"
                  style={{
                    ...styles.inputContainer,
                    minHeight: isInputExpanded ? '78px' : styles.inputContainer.minHeight,
                    padding: '0 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-start'
                  }}>
                  {/* Top Section (Always visible) */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    width: '100%',
                    height: '38px',
                    position: 'relative'
                  }}>
                    {!inputText && (
                      <div style={{
                        ...styles.customPlaceholder,
                        left: 0,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        gap: '4px',
                        pointerEvents: 'none',
                        zIndex: 1,
                      }}>
                        <span>{t('Ask anything ·')}</span>
                        <span style={{ ...styles.keyIcon, width: 'auto', padding: '0 4px' }}>Ctrl</span>
                        <span style={styles.keyIcon}>
                          <ArrowLeftIcon size={10} color="rgba(255, 255, 255, 0.6)" />
                        </span>
                        <span>{t('Assist')}</span>
                      </div>
                    )}

                    <textarea
                      ref={chatInputRef}
                      dir="auto"
                      value={inputText}
                      onChange={(e) => {
                        setInputText(e.target.value);
                      }}
                      onFocus={() => setIsInputFocused(true)}
                      onBlur={() => {
                        setTimeout(() => {
                          if (inputBarRef.current?.contains(document.activeElement)) return;
                          if (inputText.trim().length > 0) return;
                          if (showInputMenu) return;
                          setIsInputFocused(false);
                        }, 0);
                      }}
                      style={{
                        ...styles.input,
                        resize: 'none',
                        height: isInputExpanded ? '32px' : '22px',
                        overflow: 'hidden',
                        padding: 0,
                        paddingRight: '68px',
                        margin: 0,
                        lineHeight: '24px',
                        zIndex: 2,
                        marginTop: isInputExpanded ? '12px' : '0'
                      }}
                      onKeyDown={(e) => {
                        if (
                          e.key === 'Enter' &&
                          !e.shiftKey &&
                          !e.ctrlKey &&
                          !e.metaKey &&
                          !e.altKey
                        ) {
                          e.preventDefault();
                          e.stopPropagation();
                          void handleSend();
                        }
                      }}
                    />
                  </div>

                  {/* Action Buttons (3 dots menu + Send button) */}
                  <div style={{
                    position: 'absolute',
                    right: 'var(--chat-actions-inset)',
                    top: isInputExpanded ? '45px' : '6px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                    zIndex: 10,
                  }}>
                    {/* Three-dots menu button */}
                    <div ref={inputMenuRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <button
                        ref={dotsMenuButtonRef}
                        type="button"
                        aria-label={t('More options')}
                        aria-expanded={showInputMenu}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowInputMenu((prev) => {
                            const next = !prev;
                            if (next) {
                              requestAnimationFrame(() => {
                                updateDotsMenuPosition();
                                requestAnimationFrame(updateDotsMenuPosition);
                              });
                            }
                            return next;
                          });
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '26px',
                          height: '26px',
                          background: showInputMenu
                            ? 'linear-gradient(135deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.05))'
                            : 'linear-gradient(135deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.01))',
                          border: showInputMenu
                            ? '1px solid rgba(255, 255, 255, 0.5)'
                            : '1px solid rgba(200, 200, 200, 0.3)',
                          borderTop: showInputMenu
                            ? '1px solid rgba(255, 255, 255, 0.7)'
                            : '1px solid rgba(220, 220, 220, 0.5)',
                          borderRadius: '50%',
                          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
                          color: showInputMenu ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.6)',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          transition: 'all 0.2s ease',
                          padding: 0,
                          boxSizing: 'border-box',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.03))';
                          e.currentTarget.style.color = 'rgba(255, 255, 255, 0.95)';
                          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.4)';
                        }}
                        onMouseLeave={(e) => {
                          if (!showInputMenu) {
                            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.01))';
                            e.currentTarget.style.color = 'rgba(255, 255, 255, 0.6)';
                            e.currentTarget.style.borderColor = 'rgba(200, 200, 200, 0.3)';
                          }
                        }}
                      >
                        <DotsIcon size={OVERLAY_UI_ICON_SIZE} color="currentColor" />
                      </button>
                    </div>

                    {/* Send Button */}
                    <span
                      style={{
                        position: 'relative',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 'var(--chat-send-size)',
                        height: 'var(--chat-send-size)',
                        flexShrink: 0,
                      }}
                    >
                      {isThinking && (
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            inset: '-3px',
                            border: '2px solid rgba(125, 211, 252, 0.22)',
                            borderTopColor: '#7dd3fc',
                            borderRightColor: 'rgba(125, 211, 252, 0.62)',
                            borderRadius: '50%',
                            animation: 'send-loading-spin 0.9s linear infinite',
                            pointerEvents: 'none',
                          }}
                        />
                      )}
                      <button
                        type="button"
                        onClick={isThinking ? cancelActiveAi : handleSend}
                        aria-label={t(isThinking ? 'Cancel AI response' : 'Send message')}
                        style={{
                          ...styles.sendBtn,
                          ...chatSendButtonStyles,
                          height: 'var(--chat-send-size)',
                          width: 'var(--chat-send-size)',
                          opacity: 1,
                          padding: 0,
                          borderRadius: '50%',
                          zIndex: 1,
                        }}
                        onMouseEnter={(e) => {
                          Object.assign(e.currentTarget.style, getSendButtonHoverStyles());
                          e.currentTarget.style.transform = 'scale(1.08)';
                        }}
                        onMouseLeave={(e) => {
                          Object.assign(e.currentTarget.style, {
                            ...chatSendButtonStyles,
                            transform: 'scale(1)',
                            filter: 'none',
                          });
                        }}
                        onMouseDown={(e) => {
                          e.currentTarget.style.transform = 'scale(0.95)';
                        }}
                        onMouseUp={(e) => {
                          e.currentTarget.style.transform = 'scale(1.08)';
                        }}
                      >
                        {isThinking
                          ? <XIcon size={OVERLAY_UI_ICON_SIZE} color="currentColor" />
                          : <SendIcon size={OVERLAY_UI_ICON_SIZE} color="currentColor" />}
                      </button>
                    </span>
                  </div>
                </div>
              </div>


            </div>
          </div>
        )}

        {/* --- TRANSCRIPT TAB CONTENT --- */}
        {activeTab === 'transcript' && (
          <div inert={!isCardVisible} style={{
            ...styles.transcriptView,
            opacity: isCardVisible ? 1 : 0,
            pointerEvents: isCardVisible ? 'auto' : 'none',
            transition: 'opacity 0.2s ease',
          }}>
            {autoScanIndicator && <div className="overlay-transcript-scan">{autoScanIndicator}</div>}

            {/* Text Stream */}
            <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div
                className="overlay-scroll-area"
                ref={transcriptScrollRef}
                style={styles.transcriptContent}
              >
                {transcriptSegments.length === 0 && !isListening && !isTranscriptionPaused ? (
                  <div style={styles.transcriptEmpty}>
                    <div style={{ marginBottom: '12px', opacity: 0.5, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <MicIcon size={40} />
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 500, color: 'rgba(255, 255, 255, 0.5)' }}>
                      {t(lectureAudioSource === 'system' ? 'System audio is ready' : 'Microphone is ready')}
                    </div>
                    <div style={{ fontSize: '12px', opacity: 0.4, maxWidth: '280px' }}>
                      {t(lectureAudioSource === 'system'
                        ? 'System audio is set in Settings — press Start to transcribe lectures and playback'
                        : 'Press Start to begin transcribing. Change microphone in Settings if needed.')}
                    </div>
                    {transcriptionError ? (
                      <div style={{
                        marginTop: '12px',
                        maxWidth: '300px',
                        color: 'rgba(254, 202, 202, 0.9)',
                        fontSize: '11px',
                        lineHeight: 1.4,
                      }}>
                        {transcriptionError}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <>
                    {transcriptSegments.map((seg, i) => (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignSelf: 'flex-start',
                          maxWidth: '85%',
                          width: 'fit-content',
                          gap: '4px',
                          marginBottom: '2px',
                          animation: 'messageSlideIn 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards',
                        }}
                        onMouseEnter={() => setHoveredTranscriptIndex(i)}
                        onMouseLeave={() => setHoveredTranscriptIndex(null)}
                      >
                        <div style={{
                          display: 'flex',
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          gap: '8px',
                          width: '100%',
                        }}>
                          <div dir="auto" className="cluely-user-message transcript-message" style={{ ...styles.bubble, ...styles.transcriptBubble }}>
                            {seg.text}
                          </div>
                          <button
                            onClick={() => handleCopyTranscriptSegment(seg.text, i)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              borderRadius: '0',
                              color: copiedTranscriptIndex === i ? '#ffffff' : 'rgba(255, 255, 255, 0.4)',
                              cursor: 'pointer',
                              padding: '4px',
                              flexShrink: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: (hoveredTranscriptIndex === i || copiedTranscriptIndex === i) ? 1 : 0,
                              transform: (hoveredTranscriptIndex === i && hoveredTranscriptIndex !== null) ? 'scale(1.15)' : 'scale(1)',
                              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                              marginTop: '6px',
                              backdropFilter: 'none',
                            }}
                            onMouseEnter={(e) => {
                              if (copiedTranscriptIndex !== i) e.currentTarget.style.color = 'rgba(255, 255, 255, 0.9)';
                            }}
                            onMouseLeave={(e) => {
                              if (copiedTranscriptIndex !== i) e.currentTarget.style.color = 'rgba(255, 255, 255, 0.4)';
                            }}
                            aria-label={t('Copy segment')}
                          >
                            {copiedTranscriptIndex === i ? (
                              <span style={{ display: 'flex', animation: 'bounce 0.3s ease-out' }}>
                                <CheckCircleIcon size={16} />
                              </span>
                            ) : (
                              <CopyIcon size={16} />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                    {(isListening || isTranscriptionPaused) && (
                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignSelf: 'flex-start',
                        maxWidth: '85%',
                        width: 'fit-content',
                        gap: '4px',
                        marginBottom: '2px',
                        animation: 'messageSlideIn 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards',
                      }}>
                        <div style={{
                          display: 'flex',
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          gap: '8px',
                          width: '100%',
                        }}>
                          <div dir="auto" className="cluely-user-message transcript-message" style={{ ...styles.bubble, ...styles.transcriptBubble }}>
                            {isTranscriptionPaused
                              ? <span className="overlay-transcript-listening">{t('Transcription paused')}</span>
                              : <LiveTranscriptText text={interimTranscript} />}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
                <div ref={transcriptEndRef} />
              </div>

              {/* --- UPGRADE TO PRO PAYWALL OVERLAY --- */}
              {showPaywall && (
                <div style={styles.paywallOverlay}>
                  <h2 style={styles.paywallTitle}>{t('Upgrade to Pro')}</h2>
                  <p style={styles.paywallText}>
                    {paywallType === 'lecture'
                      ? "Live Lecture transcribing and real-time AI summaries require Pro. Get unlimited access with Pro."
                      : "Your free assistant limit has been reached. Upgrade to Pro for unlimited access."}
                  </p>
                  <button
                    type="button"
                    style={getPaywallButtonStyles()}
                    onClick={handleUpgradeToPro}
                    onMouseEnter={(e) => {
                      const hoverStyles = getSendButtonHoverStyles();
                      Object.assign(e.currentTarget.style, hoverStyles);
                      e.currentTarget.style.transform = 'scale(1.03)';
                    }}
                    onMouseLeave={(e) => {
                      Object.assign(e.currentTarget.style, {
                        ...getPaywallButtonStyles(),
                        transform: 'scale(1)',
                        filter: 'none',
                      });
                    }}
                    onMouseDown={(e) => {
                      e.currentTarget.style.transform = 'scale(0.98)';
                    }}
                    onMouseUp={(e) => {
                      e.currentTarget.style.transform = 'scale(1.03)';
                    }}
                  >
                    <span>{t('Get Pro')}</span>
                    <ArrowRightIcon size={16} color="#ffffff" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

      </GlassCard>

      {showInputMenu && createPortal(
        <div
          ref={dotsMenuPortalRef}
          role="menu"
          style={{
            ...styles.dotsMenuPanel,
            top: dotsMenuPosition?.top ?? -9999,
            left: dotsMenuPosition?.left ?? -9999,
            visibility: dotsMenuPosition ? 'visible' : 'hidden',
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div style={styles.dotsMenuSectionLabel}>{t('Keybinds')}</div>

          <div style={styles.dotsMenuRow}>
            <MenuRowIcon Icon={ShowHideOverlayIcon} />
            <span style={styles.dotsMenuRowLabel}>{t('Show/hide Overlay')}</span>
            <DotsMenuKbd>{renderPrettyKeybind(humanizeAcceleratorPretty(overlayKeybinds.toggleOverlay))}</DotsMenuKbd>
          </div>
          <div style={styles.dotsMenuRow}>
            <MenuRowIcon Icon={SendIcon} />
            <span style={styles.dotsMenuRowLabel}>{t('Ask HeySolvely')}</span>
            <DotsMenuKbd>{renderPrettyKeybind(humanizeAcceleratorPretty(overlayKeybinds.askAi))}</DotsMenuKbd>
          </div>
          <div style={styles.dotsMenuRow}>
            <MenuRowIcon Icon={TrashIcon} />
            <span style={styles.dotsMenuRowLabel}>{t('Clear chat')}</span>
            <DotsMenuKbd>{renderPrettyKeybind(humanizeAcceleratorPretty(overlayKeybinds.clearChat))}</DotsMenuKbd>
          </div>
          <div style={styles.dotsMenuRow}>
            <MenuRowIcon Icon={MoveOverlayIcon} />
            <span style={styles.dotsMenuRowLabel}>{t('Move Overlay')}</span>
            <DotsMenuKbd>{renderPrettyKeybind(formatMoveKeybinds(overlayKeybinds))}</DotsMenuKbd>
          </div>
          <div style={styles.dotsMenuRow}>
            <MenuRowIcon Icon={ScrollChatIcon} />
            <span style={styles.dotsMenuRowLabel}>{t('Scroll chat')}</span>
            <DotsMenuKbd>{renderPrettyKeybind(formatScrollKeybinds(overlayKeybinds))}</DotsMenuKbd>
          </div>

          <div style={styles.dotsMenuDivider} />

          <div style={styles.dotsMenuToggleRow}>
            <MenuRowIcon Icon={CircleQuestionIcon} />
            <div style={styles.dotsMenuRowLabelGroup}>
              <span style={styles.dotsMenuRowLabel}>{t('Reasoning')}</span>
              <span style={styles.dotsMenuRowHint}>
                {isReasoningMode ? 'Balanced thinking · medium' : 'Off · minimal thinking'}
              </span>
            </div>
            <DotsMenuToggle
              checked={isReasoningMode}
              ariaLabel="Reasoning"
              onChange={() => setIsReasoningMode((prev) => !prev)}
            />
          </div>

          <div style={styles.dotsMenuToggleRow}>
            <MenuRowIcon Icon={!isDetectable ? EyeClosedIcon : EyeFilledIcon} />
            <span style={styles.dotsMenuRowLabel}>{t('Undetectability')}</span>
            <DotsMenuToggle
              checked={!isDetectable}
              ariaLabel="Undetectability"
              onChange={toggleStealth}
            />
          </div>
          <div style={styles.dotsMenuToggleRow}>
            <MenuRowIcon Icon={SignatureIcon} />
            <span style={styles.dotsMenuRowLabel}>{t('Answer only mode')}</span>
            <DotsMenuToggle
              checked={isAnswerOnlyMode}
              ariaLabel="Answer only mode"
              onChange={() => setIsAnswerOnlyMode((prev) => !prev)}
            />
          </div>
          <div style={styles.dotsMenuToggleRow}>
            <MenuRowIcon Icon={BoltFilled} />
            <div style={styles.dotsMenuRowLabelGroup}>
              <span style={styles.dotsMenuRowLabel}>{t('Auto answer scan')}</span>
              <span style={styles.dotsMenuRowHint}>
                {isAutoScanEnabled
                  ? (isAutoScanningNow ? 'Scanning screen now…' : `Next scan in ${autoScanCountdown}s · every ${autoScanIntervalSec}s`)
                  : `Timer: ${autoScanIntervalSec}s (10s – 50s)`}
              </span>
            </div>
            <DotsMenuToggle
              checked={isAutoScanEnabled}
              ariaLabel="Auto answer scan"
              onChange={() => {
                autoScanFingerprintRef.current = null;
                setIsAutoScanEnabled((prev) => !prev);
              }}
            />
          </div>
          {isAutoScanEnabled && (
            <div style={styles.dotsMenuTimerSubRow}>
              <div style={styles.dotsMenuTimerHeader}>
                <span style={styles.dotsMenuTimerTitle}>
                  {isAutoScanningNow ? 'Scanning screen…' : `Countdown: ${autoScanCountdown}s`}
                </span>
                <button
                  type="button"
                  style={styles.dotsMenuTimerCycleBtn}
                  onClick={() => {
                    setAutoScanIntervalSec((prev) => (prev >= 50 ? 10 : prev + 10));
                  }}
                  aria-label="Cycle auto-scan timer between 10 and 50 seconds"
                >
                  {autoScanIntervalSec}s
                </button>
              </div>
              <div style={styles.dotsMenuTimerPills} role="group" aria-label="Auto scan timer">
                {[10, 20, 30, 40, 50].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setAutoScanIntervalSec(sec)}
                    style={{
                      ...styles.dotsMenuTimerPill,
                      ...(autoScanIntervalSec === sec ? styles.dotsMenuTimerPillActive : {}),
                    }}
                    aria-label={`Set timer to ${sec} seconds`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>,
        document.body
      )}

    </div>
  );
};

// --- STYLES ---
const styles: Record<string, React.CSSProperties> = {
  authStatusContainer: {
    height: '100vh',
    width: '100vw',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    backgroundColor: 'rgba(8, 8, 12, 0.88)',
    fontFamily: '"Inter", sans-serif',
  },
  authStatusCard: {
    width: '100%',
    maxWidth: '360px',
    padding: '18px 20px',
    borderRadius: '18px',
    background: 'rgba(28, 28, 36, 0.96)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    boxShadow: '0 18px 44px rgba(0, 0, 0, 0.35)',
    color: '#f8fafc',
  },
  authStatusTitle: {
    fontSize: '15px',
    fontWeight: 700,
    lineHeight: 1.3,
  },
  authStatusMessage: {
    marginTop: '7px',
    color: 'rgba(226, 232, 240, 0.72)',
    fontSize: '13px',
    lineHeight: 1.45,
  },
  container: {
    height: '100vh',
    width: '100vw',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'transparent', // <--- CLEAR BACKGROUND
    overflow: 'hidden',
    overflowX: 'hidden',
    position: 'relative',
    fontFamily: '"Inter", sans-serif',
    borderRadius: '16px',
    padding: '0', // Remove padding so edges are accessible for resizing
    // Don't set WebkitAppRegion here - let Electron handle resizing naturally
  },
  tintOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent', // Fully transparent - no tint
    pointerEvents: 'none', // Allow clicks to pass through to desktop
    zIndex: 0,
    borderRadius: '16px'
  },
  windowControls: {
    position: 'absolute',
    top: '8px',
    left: '8px',
    right: '8px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 100,
    WebkitAppRegion: 'no-drag'
  } as any,
  windowControlsLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    backdropFilter: 'blur(10px)',
    padding: '6px 10px',
    borderRadius: '8px',
    border: '1px solid rgba(220, 220, 220, 0.3)'
  },
  windowBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '4px',
    borderRadius: '4px',
    transition: '0.2s',
    color: '#aaa'
  },
  separator: {
    width: '1px',
    height: '16px',
    backgroundColor: 'rgba(255, 255, 255, 0.1)'
  },
  closeBtn: {
    background: 'rgba(0, 0, 0, 0.4)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(220, 220, 220, 0.3)',
    borderRadius: '50%',
    width: '32px',
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: '0.2s',
    color: '#aaa',
    padding: '0'
  },
  mainCard: {
    margin: '60px auto 6px auto',
    width: 'calc(100% - 16px)',
    maxWidth: '492px',
    maxHeight: 'calc(100vh - 80px)',
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    padding: '0',
    overflow: 'hidden',
    borderRadius: '24px',
    pointerEvents: 'auto'
  },
  controlBarContainer: {
    position: 'absolute',
    top: '12px',
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    zIndex: 100,
    pointerEvents: 'auto', // <--- RE-ENABLE CLICKING ON CONTROLS
    ...({ WebkitAppRegion: 'no-drag' } as any) // Prevent dragging from control bar
  },
  controlBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'rgba(20, 20, 25, 0.65)',
    backdropFilter: 'blur(24px)',
    WebkitBackdropFilter: 'blur(24px)',
    padding: '4px',
    borderRadius: '20px',
    border: '1px solid rgba(200, 200, 200, 0.3)',
    borderTop: '1px solid rgba(220, 220, 220, 0.5)',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6), inset 0 0 0 1px rgba(255, 255, 255, 0.03)',
    transition: 'all 0.2s ease-out'
  },
  controlBtn: {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '4px',
    borderRadius: '6px',
    transition: 'all 0.15s cubic-bezier(0.22, 0.61, 0.36, 1)',
    color: '#aaa',
    minWidth: 'var(--overlay-control-width, 28px)',
    height: '28px'
  },
  controlBtnCircle: {
    borderRadius: '50%',
    padding: '6px'
  },
  mediaControls: {
    display: 'flex',
    alignItems: 'center',
    background: 'linear-gradient(135deg, rgba(30, 30, 30, 0.85), rgba(35, 35, 35, 0.95))',
    backdropFilter: 'blur(20px) saturate(180%)',
    WebkitBackdropFilter: 'blur(20px) saturate(180%)',
    border: '1px solid rgba(220, 220, 220, 0.4)',
    borderTop: '1px solid rgba(220, 220, 220, 0.6)',
    borderRadius: '20px',
    overflow: 'hidden',
    boxShadow: `
      0 4px 8px rgba(0, 0, 0, 0.4),
      0 2px 4px rgba(0, 0, 0, 0.3),
      inset 0 1px 0 rgba(255, 255, 255, 0.15),
      inset 0 -1px 0 rgba(0, 0, 0, 0.2)
    `,
    position: 'relative',
    padding: 0
  },
  mediaControlsGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    background: 'linear-gradient(to bottom, rgba(255, 255, 255, 0.05), transparent)',
    pointerEvents: 'none',
    borderRadius: '20px 20px 0 0',
    zIndex: 0
  },
  mediaBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    padding: 0,
    border: 'none',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    flex: 1,
    position: 'relative',
    boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.2)',
    zIndex: 1
  },
  mediaBtnIcon: {
    width: '14px',
    height: '14px',
    color: '#FFFFFF',
    transition: 'all 0.2s ease',
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  mediaControlDivider: {
    width: '1px',
    height: '100%',
    background: 'rgba(255, 255, 255, 0.2)',
    flexShrink: 0,
    boxShadow: '0 0 1px rgba(0, 0, 0, 0.3)',
    alignSelf: 'stretch',
    zIndex: 1
  },
  tabContainer: {
    display: 'flex',
    alignItems: 'center',
    padding: '8px 12px',
    gap: '6px',
    position: 'relative',
    flexShrink: 0,
  },
  homeBtn: {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'var(--overlay-settings-padding, 6px)',
    borderRadius: '50%',
    transition: 'all 0.15s cubic-bezier(0.22, 0.61, 0.36, 1)',
    color: '#aaa',
    width: 'var(--overlay-settings-width, 32px)',
    height: '32px',
    marginRight: 'var(--overlay-settings-margin, 4px)',
    boxShadow: 'none'
  },
  addContextBtn: {
    marginLeft: 'auto',
    display: 'flex',
    alignItems: 'center',
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 500,
    transition: 'all 0.2s ease',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  copyBtn: {
    marginLeft: 'auto',
    display: 'flex',
    alignItems: 'center',
    background: 'transparent',
    border: 'none',
    color: '#888',
    cursor: 'pointer',
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    transition: '0.2s'
  },
  chatArea: {
    flex: 1,
    minHeight: 0,
    padding: '18px 20px',
    overflowY: 'auto',
    overflowX: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    maxHeight: '100%',
    width: '100%',
    overscrollBehavior: 'contain' as const,
    WebkitOverflowScrolling: 'touch' as const,
  },
  bubble: {
    maxWidth: '75%',
    minWidth: 'fit-content',
    width: 'fit-content',
    borderRadius: '14px',
    fontSize: '12px',
    lineHeight: '1.5',
    padding: '8px 12px',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderTop: '1px solid rgba(255, 255, 255, 0.12)',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1), inset 0 0 0 1px rgba(255, 255, 255, 0.02)',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    letterSpacing: '0.01em',
    wordWrap: 'break-word' as const,
    overflowWrap: 'break-word' as const,
    wordBreak: 'normal' as const,
    color: 'rgba(255, 255, 255, 0.9)',
    display: 'block',
  },
  solutionBubble: {
    maxWidth: '96%',
    width: '100%',
    padding: '4px 8px 10px',
    fontSize: '13px',
    lineHeight: 1.5,
    border: 'none',
    borderRadius: 0,
    background: 'transparent',
    boxShadow: 'none',
  },
  thinkingContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 4px',
    width: 'fit-content',
    marginTop: '4px',
  },
  thinkingShimmer: {
    fontSize: '13px',
    fontWeight: 500,
    fontFamily: '"Inter", sans-serif',
    letterSpacing: '0.04em',
    background: 'linear-gradient(90deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0.15) 35%, rgba(255,255,255,0.7) 50%, rgba(255,255,255,0.15) 65%, rgba(255,255,255,0.15) 100%)',
    backgroundSize: '400% 100%',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    animation: 'shimmer 4.5s infinite linear',
    display: 'inline-block',
  },
  footer: {
    flexShrink: 0,
    padding: '10px var(--chat-footer-inset) 12px',
  },
  presetsRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: '6px',
    marginBottom: '8px'
  },
  footerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    marginTop: '4px'
  },

  inputWrapper: {
    marginBottom: '6px',
    padding: '0 var(--chat-input-wrapper-inset)',
    width: '100%',
    boxSizing: 'border-box' as const,
  },
  presetQuestions: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '6px',
    padding: '0 2px 8px',
    width: '100%',
    boxSizing: 'border-box' as const,
  },
  presetQuestionBtn: {
    appearance: 'none' as const,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.01))',
    backdropFilter: 'blur(24px)',
    WebkitBackdropFilter: 'blur(24px)',
    border: '1px solid rgba(200, 200, 200, 0.3)',
    borderTop: '1px solid rgba(220, 220, 220, 0.5)',
    borderRadius: '999px',
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: '11px',
    fontWeight: 500,
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    padding: '6px 10px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    lineHeight: '1.2',
    outline: 'none',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2), inset 0 0 0 1px rgba(255, 255, 255, 0.02)',
  },
  inputContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 16px',
    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    position: 'relative',
    minHeight: '38px',
    width: '100%',
    boxSizing: 'border-box' as const,
  },
  input: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: '13px',
    outline: 'none',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    lineHeight: '1.5',
    position: 'relative',
    zIndex: 1,
    minWidth: 0,
    width: '100%',
    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
  },
  customPlaceholder: {
    position: 'absolute',
    left: '16px',
    top: '50%',
    transform: 'translateY(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: '12px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    pointerEvents: 'none',
    zIndex: 0,
    whiteSpace: 'nowrap' as const,
    width: 'calc(100% - 60px)',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  keyIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '18px',
    height: '18px',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.01))',
    backdropFilter: 'blur(24px)',
    WebkitBackdropFilter: 'blur(24px)',
    border: '1px solid rgba(200, 200, 200, 0.3)',
    borderTop: '1px solid rgba(220, 220, 220, 0.5)',
    borderRadius: '5px',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2), inset 0 0 0 1px rgba(255, 255, 255, 0.02)',
    fontSize: '10px',
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.6)',
    margin: '0 1px',
    lineHeight: '1',
    boxSizing: 'border-box' as const,
  },
  sendBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    position: 'relative',
    overflow: 'hidden',
    border: 'none',
    outline: 'none',
  },
  modeRow: {
    display: 'flex',
    justifyContent: 'flex-start',
    gap: '14px',
    paddingTop: '4px'
  },
  modeChip: {
    fontSize: '10px',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '1px',
    cursor: 'pointer',
    padding: '6px 12px',
    borderRadius: '8px',
    position: 'relative',
    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    userSelect: 'none' as const,
    overflow: 'hidden',
  },
  modeChipActive: {
    opacity: 1,
    transform: 'scale(1.08) translateY(-1px)',
    background: 'rgba(255, 255, 255, 0.08)',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
  },
  modeChipInactive: {
    opacity: 0.5,
    transform: 'scale(1)',
    borderBottomWidth: '0px',
    background: 'transparent',
    boxShadow: 'none',
  },
  presetChip: {
    borderRadius: '999px',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    backgroundColor: 'transparent',
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: '11px',
    padding: '4px 10px',
    cursor: 'pointer',
    whiteSpace: 'nowrap' as const,
    transition: 'all 0.15s ease-out',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  clearChatBtn: {
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: '11px',
    cursor: 'pointer',
    padding: '4px 8px',
    borderRadius: '6px',
    transition: 'all 0.15s ease-out',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  inputMenuItem: {
    display: 'block',
    width: '100%',
    textAlign: 'left' as const,
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: '12px',
    fontWeight: 500,
    cursor: 'pointer',
    padding: '8px 10px',
    borderRadius: '6px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    transition: 'background 0.15s ease',
  },
  dotsMenuPanel: {
    position: 'fixed',
    minWidth: '272px',
    background: 'var(--overlay-menu-background)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: '12px',
    boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55)',
    padding: '8px 6px',
    zIndex: 2147483647,
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    pointerEvents: 'auto',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  dotsMenuSectionLabel: {
    fontSize: '11px',
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.4)',
    padding: '4px 10px 8px',
    letterSpacing: '0.02em',
  },
  dotsMenuRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '7px 10px',
    borderRadius: '8px',
  },
  dotsMenuToggleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 10px',
    borderRadius: '8px',
  },
  dotsMenuRowLabel: {
    flex: 1,
    fontSize: '13px',
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.92)',
  },
  dotsMenuRowLabelGroup: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    justifyContent: 'center',
    flex: 1,
    minWidth: 0,
    gap: '2px',
  },
  dotsMenuRowHint: {
    fontSize: '10px',
    fontWeight: 400,
    color: 'rgba(255, 255, 255, 0.42)',
    whiteSpace: 'nowrap' as const,
  },
  dotsMenuTimerSubRow: {
    padding: '4px 10px 10px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    marginTop: '2px',
  },
  dotsMenuTimerHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  dotsMenuTimerTitle: {
    fontSize: '11px',
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.55)',
    letterSpacing: '0.01em',
  },
  dotsMenuTimerCycleBtn: {
    background: 'rgba(0, 150, 243, 0.15)',
    border: '1px solid rgba(0, 150, 243, 0.35)',
    color: '#38bdf8',
    fontSize: '11px',
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: '6px',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  dotsMenuTimerPills: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '4px',
    width: '100%',
  },
  dotsMenuTimerPill: {
    flex: 1,
    padding: '4px 0',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '6px',
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: '11px',
    fontWeight: 500,
    cursor: 'pointer',
    textAlign: 'center' as const,
    transition: 'all 0.15s ease',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  dotsMenuTimerPillActive: {
    background: 'rgba(0, 150, 243, 0.25)',
    borderColor: '#0096F3',
    color: '#ffffff',
    fontWeight: 600,
    boxShadow: '0 0 8px rgba(0, 150, 243, 0.3)',
  },
  autoScanHeaderIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    padding: '3px 8px',
    borderRadius: '999px',
    backgroundColor: 'rgba(0, 150, 243, 0.12)',
    border: '1px solid rgba(0, 150, 243, 0.28)',
    boxShadow: '0 2px 8px rgba(0, 150, 243, 0.15)',
    userSelect: 'none' as const,
    marginLeft: '6px',
    ...({ WebkitAppRegion: 'no-drag' } as any),
  },
  autoScanHeaderTimer: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#38bdf8',
    fontVariantNumeric: 'tabular-nums',
    fontFamily: '"Inter", sans-serif',
    letterSpacing: '0.02em',
  },
  dotsMenuDivider: {
    height: '1px',
    background: 'rgba(255, 255, 255, 0.08)',
    margin: '6px 8px',
  },
  creditsContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginTop: '12px',
    marginBottom: '8px'
  },
  creditsDisplay: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: '11px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    whiteSpace: 'nowrap' as const
  },
  refreshCreditsBtn: {
    background: 'transparent',
    border: 'none',
    borderRadius: '6px',
    padding: '4px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.2s ease-out',
    width: '20px',
    height: '20px',
    minWidth: '20px',
    minHeight: '20px'
  },
  buyBtn: {
    background: 'transparent',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: '12px',
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: '10px',
    padding: '3px 8px',
    cursor: 'pointer',
    whiteSpace: 'nowrap' as const,
    transition: 'all 0.15s ease-out',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  transcriptArea: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  },
  transcriptView: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  transcriptContent: {
    flex: 1,
    minHeight: 0,
    padding: '18px 20px',
    overflowY: 'auto',
    overflowX: 'hidden',
    backgroundColor: 'transparent',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    overscrollBehavior: 'contain' as const,
    WebkitOverflowScrolling: 'touch' as const,
  },
  transcriptEmpty: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    flexDirection: 'column',
    gap: '16px',
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: '14px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    padding: '40px 20px',
    textAlign: 'center' as const
  },
  transcriptText: {
    fontSize: '14px',
    lineHeight: '1.8',
    color: 'rgba(255, 255, 255, 0.85)',
    whiteSpace: 'pre-wrap' as const,
    wordBreak: 'break-word' as const,
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    letterSpacing: '0.01em'
  },

  toolBtn: {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '6px',
    cursor: 'pointer',
    color: '#ccc',
    padding: '4px 10px',
    fontSize: '11px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    transition: 'all 0.15s ease-out',
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  },
  toolBtnActive: {
    background: 'rgba(255,255,255,0.12)',
    borderColor: 'rgba(255,255,255,0.4)',
    color: '#fff'
  },
  transcriptBubble: {
    maxWidth: '100%',
    minWidth: 0,
    backdropFilter: 'none',
    WebkitBackdropFilter: 'none',
    textAlign: 'left',
  },
  timestamp: {
    fontSize: '11px',
    color: 'rgba(255,255,255,0.25)',
    flexShrink: 0,
    width: '40px',
    fontFamily: '"JetBrains Mono", "Fira Code", monospace',
    fontWeight: 600,
    letterSpacing: '0.05em'
  },
  audioStatusContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  audioStatusIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 12px',
    borderRadius: '8px',
    border: '1px solid',
    transition: 'all 0.2s ease'
  },
  audioStatusDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    flexShrink: 0
  },
  audioStatusText: {
    fontSize: '11px',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  listeningIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 12px',
    marginTop: '8px',
    backgroundColor: 'rgba(0, 150, 243, 0.08)',
    border: '1px solid rgba(0, 150, 243, 0.15)',
    borderRadius: '8px',
    width: 'fit-content'
  },
  listeningDots: {
    display: 'flex',
    gap: '4px',
    alignItems: 'center'
  },
  listeningDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: 'rgba(0, 150, 243, 0.8)',
    animation: 'thinking-bounce 1.2s infinite ease-in-out'
  },
  listeningText: {
    fontSize: '12px',
    color: 'rgba(0, 150, 243, 0.9)',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontWeight: 500
  },
  audioDeviceBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'transparent',
    border: 'none',
    borderRadius: '50%',
    padding: '6px 8px',
    cursor: 'pointer',
    color: 'rgba(255, 255, 255, 0.6)',
    transition: 'all 0.2s ease',
    width: '32px',
    height: '32px'
  },
  audioDeviceSelector: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(220, 220, 220, 0.3)',
    borderRadius: '12px',
    margin: '8px 16px',
    padding: '12px',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.3)'
  },
  audioDeviceHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px',
    paddingBottom: '8px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
  },
  audioDeviceTitle: {
    fontSize: '12px',
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.9)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  audioDeviceCloseBtn: {
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.5)',
    cursor: 'pointer',
    fontSize: '20px',
    lineHeight: '1',
    padding: '0',
    width: '20px',
    height: '20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'color 0.2s ease'
  },
  audioDeviceList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    maxHeight: '200px',
    overflowY: 'auto'
  },
  audioDeviceItem: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '8px',
    padding: '10px 12px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    textAlign: 'left' as const,
    width: '100%'
  },
  audioDeviceItemActive: {
    background: 'rgba(0, 150, 243, 0.15)',
    borderColor: 'rgba(0, 150, 243, 0.3)'
  },
  audioDeviceItemContent: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%'
  },
  audioDeviceName: {
    fontSize: '13px',
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    flex: 1
  },
  audioDeviceCheck: {
    fontSize: '14px',
    color: 'rgba(0, 150, 243, 0.9)',
    fontWeight: 600
  },
  audioDeviceEmpty: {
    padding: '16px',
    textAlign: 'center' as const,
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '12px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  countdownTimer: {
    display: 'flex',
    alignItems: 'center',
    padding: '4px 8px',
    borderRadius: '6px',
    backgroundColor: 'rgba(0, 150, 243, 0.15)',
    border: '1px solid rgba(0, 150, 243, 0.3)',
    marginLeft: 'auto',
    marginRight: '6px'
  },
  countdownText: {
    fontSize: '11px',
    fontWeight: 600,
    color: 'rgba(0, 150, 243, 0.9)',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    letterSpacing: '0.02em'
  },
  settingsBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    padding: '6px',
    borderRadius: '50%',
    fontSize: '12px',
    fontWeight: 500,
    transition: 'all 0.2s ease',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    marginLeft: '4px'
  },


  // --- PAYWALL STYLES ---
  paywallOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(12, 13, 17, 0.7)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    borderRadius: '16px',
    padding: '24px 20px',
    textAlign: 'center' as const,
    animation: 'fadeIn 0.3s ease-out',
    pointerEvents: 'auto',
  },
  paywallTitle: {
    fontSize: '26px',
    fontWeight: 700,
    color: '#ffffff',
    marginBottom: '8px',
    fontFamily: '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    letterSpacing: '-0.02em',
    marginTop: 0,
    lineHeight: '1.2',
  },
  paywallText: {
    fontSize: '14px',
    color: 'rgba(255, 255, 255, 0.65)',
    marginBottom: '20px',
    maxWidth: '320px',
    lineHeight: '1.45',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    margin: '0 auto 20px auto',
    fontWeight: 400,
  },
};

export default Overlay;
