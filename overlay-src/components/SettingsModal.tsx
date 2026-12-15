import React, { useState, useEffect } from 'react';
import { XIcon } from './Icons';
import OverlaySelect from './OverlaySelect';
import type { LectureAudioSource } from '../lib/deepgram';

interface SettingsProps {
  onClose: () => void;
  availableScreens?: number;
  selectedScreen?: number;
  onScreenChange?: (screen: number) => void;
  audioSource?: LectureAudioSource;
  onAudioSourceChange?: (source: LectureAudioSource) => void;
  audioError?: string;
  lectureContextEnabled: boolean;
  onLectureContextChange: (enabled: boolean) => void;
}

const SettingsModal: React.FC<SettingsProps> = ({
  onClose,
  availableScreens = 1,
  selectedScreen = 0,
  onScreenChange,
  audioSource,
  onAudioSourceChange,
  audioError = '',
  lectureContextEnabled,
  onLectureContextChange,
}) => {
  const [backgroundTheme, setBackgroundTheme] = useState(() => localStorage.getItem('background_theme') || 'transparent');
  const [overlayScale, setOverlayScale] = useState(() => parseFloat(localStorage.getItem('overlay_scale') || '1.0'));
  const [overlayOpacity, setOverlayOpacity] = useState(() => parseFloat(localStorage.getItem('overlay_opacity') || '1.0'));
  const [localAudioSource, setLocalAudioSource] = useState<LectureAudioSource>(() => {
    const saved = localStorage.getItem('lecture_audio_source');
    return saved === 'microphone' ? 'microphone' : 'system';
  });
  const activeAudioSource = audioSource ?? localAudioSource;

  useEffect(() => {
    if (audioSource) setLocalAudioSource(audioSource);
  }, [audioSource]);

  const handleThemeChange = (theme: string) => {
    setBackgroundTheme(theme);
    localStorage.setItem('background_theme', theme);
    window.dispatchEvent(new CustomEvent('backgroundThemeChanged', { detail: theme }));
    window.dispatchEvent(new Event('storage'));
  };

  const handleScaleChange = (scale: number) => {
    setOverlayScale(scale);
    localStorage.setItem('overlay_scale', String(scale));
    window.dispatchEvent(new CustomEvent('overlayScaleChanged', { detail: scale }));
    window.dispatchEvent(new Event('storage'));
    (window as any).electron?.ipcRenderer?.send('resize-overlay', scale);
  };

  const handleOpacityChange = (opacity: number) => {
    setOverlayOpacity(opacity);
    localStorage.setItem('overlay_opacity', String(opacity));
    window.dispatchEvent(new CustomEvent('overlayOpacityChanged', { detail: opacity }));
    window.dispatchEvent(new Event('storage'));
  };

  const handleAudioSourceChange = (source: LectureAudioSource) => {
    setLocalAudioSource(source);
    localStorage.setItem('lecture_audio_source', source);
    window.dispatchEvent(new CustomEvent('lectureAudioSourceChanged', { detail: source }));
    onAudioSourceChange?.(source);
  };

  return (
    <div
      style={{
        ...styles.backdrop,
        ...({ WebkitAppRegion: 'no-drag' } as React.CSSProperties),
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
    >
      <style>{`
        .settings-scrollable::-webkit-scrollbar {
          width: 5px;
        }
        .settings-scrollable::-webkit-scrollbar-track {
          background: transparent;
        }
        .settings-scrollable::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 99px;
        }
        .settings-scrollable::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.25);
        }

        .premium-slider {
          -webkit-appearance: none;
          width: 100%;
          height: 4px;
          border-radius: 99px;
          background: rgba(255, 255, 255, 0.08);
          outline: none;
          margin: 6px 0;
          transition: all 0.2s ease;
        }
        .premium-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.85);
          box-shadow: 0 0 8px rgba(0, 0, 0, 0.35);
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1);
        }
        .premium-slider::-webkit-slider-thumb:hover {
          transform: scale(1.2);
          background: #ffffff;
        }

      `}</style>

      <div style={styles.modalCard} role="dialog" aria-modal="true" aria-labelledby="overlay-settings-title">
        <div style={{ ...styles.header, position: 'relative' }}>
          <span id="overlay-settings-title" style={styles.title}>Overlay Settings</span>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            style={{
              position: 'absolute',
              right: '6px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: 'rgba(255, 255, 255, 0.7)',
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
              transition: 'all 0.15s ease',
              outline: 'none',
              ...({ WebkitAppRegion: 'no-drag' } as React.CSSProperties),
            }}
            title="Close Settings"
            aria-label="Close Settings"
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#ffffff';
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.85)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.9)';
              e.currentTarget.style.transform = 'translateY(-50%) scale(1.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'rgba(255, 255, 255, 0.7)';
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.12)';
              e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
            }}
          >
            <XIcon size={14} color="currentColor" />
          </button>
        </div>

        <div className="settings-scrollable" style={styles.scrollableContent}>
          <div style={styles.tabContent}>
            <section aria-label="Overlay preferences">
              {/* Appearance & Scaling */}
              <div style={styles.sectionHeader}>Appearance & Scaling</div>

              <div style={styles.settingRowHorizontal}>
                <div style={styles.cardHeader}>
                  <span style={styles.cardLabel}>Background Theme</span>
                  <span style={styles.cardHint}>Glass overlay or charcoal style.</span>
                </div>
                <div style={{ ...styles.segmentedContainer, width: '160px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => handleThemeChange('transparent')}
                    style={{
                      ...styles.segmentedBtn,
                      ...(backgroundTheme === 'transparent' ? styles.segmentedBtnActive : {}),
                    }}
                  >
                    <span>Glass</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleThemeChange('light-black')}
                    style={{
                      ...styles.segmentedBtn,
                      ...(backgroundTheme === 'light-black' ? styles.segmentedBtnActive : {}),
                    }}
                  >
                    <span>Charcoal</span>
                  </button>
                </div>
              </div>

              <div style={styles.settingRow}>
                <div style={styles.cardHeaderWithAction}>
                  <span style={styles.cardLabel}>Overlay Opacity</span>
                  <span style={styles.badge}>{Math.round(overlayOpacity * 100)}%</span>
                </div>
                <div style={styles.cardHint}>Adjust main card translucency.</div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={overlayOpacity}
                  onChange={(e) => handleOpacityChange(parseFloat(e.target.value))}
                  className="premium-slider"
                />
              </div>

              <div style={styles.settingRow}>
                <div style={styles.cardHeaderWithAction}>
                  <span style={styles.cardLabel}>Scale Zoom Factor</span>
                  <span style={styles.badge}>{Math.round(overlayScale * 100)}%</span>
                </div>
                <div style={styles.cardHint}>Resize the overlay window scale.</div>
                <input
                  type="range"
                  min="0.8"
                  max="1.2"
                  step="0.05"
                  value={overlayScale}
                  onChange={(e) => handleScaleChange(parseFloat(e.target.value))}
                  className="premium-slider"
                />
              </div>

              <div style={styles.divider} />

              <div style={styles.sectionHeader}>Transcript</div>

              <div style={styles.settingRowHorizontal}>
                <div style={styles.cardHeader}>
                  <span style={styles.cardLabel}>Audio Source</span>
                  <span style={styles.cardHint}>Choose what the live transcript listens to.</span>
                </div>
                <div style={{ ...styles.segmentedContainer, width: '188px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => handleAudioSourceChange('microphone')}
                    style={{
                      ...styles.segmentedBtn,
                      ...(activeAudioSource === 'microphone' ? styles.segmentedBtnActive : {}),
                    }}
                  >
                    Microphone
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAudioSourceChange('system')}
                    style={{
                      ...styles.segmentedBtn,
                      ...(activeAudioSource === 'system' ? styles.segmentedBtnActive : {}),
                    }}
                  >
                    System audio
                  </button>
                </div>
              </div>

              <div style={styles.audioSourceNote}>
                {activeAudioSource === 'system'
                  ? 'System audio captures playback from your computer for lectures and videos.'
                  : 'Microphone captures the room or your voice through the selected input device.'}
              </div>
              {audioError ? <div style={styles.audioError}>{audioError}</div> : null}

              <div style={styles.settingRowHorizontal}>
                <div style={styles.cardHeader}>
                  <span id="overlay-lecture-context-label" style={styles.cardLabel}>Lecture Context</span>
                  <span id="overlay-lecture-context-hint" style={styles.cardHint}>Use recent transcript text to help answer questions.</span>
                </div>
                <div
                  role="group"
                  aria-labelledby="overlay-lecture-context-label"
                  aria-describedby="overlay-lecture-context-hint"
                  style={{ ...styles.segmentedContainer, flexShrink: 0 }}
                >
                  {[true, false].map((enabled) => (
                    <button
                      key={String(enabled)}
                      type="button"
                      aria-pressed={lectureContextEnabled === enabled}
                      onClick={() => onLectureContextChange(enabled)}
                      style={{
                        ...styles.segmentedBtn,
                        outline: undefined,
                        ...(lectureContextEnabled === enabled ? styles.segmentedBtnActive : {}),
                      }}
                    >
                      {enabled ? 'On' : 'Off'}
                    </button>
                  ))}
                </div>
              </div>

              <div style={styles.divider} />

              {/* Display */}
              <div style={styles.sectionHeader}>Display</div>

              <div style={{ ...styles.settingRowHorizontal, borderBottom: 'none' }}>
                <div style={styles.cardHeader}>
                  <span style={styles.cardLabel}>Active Display</span>
                  <span style={styles.cardHint}>Monitor for the overlay.</span>
                </div>
                <OverlaySelect
                  width={130}
                  aria-label="Active display"
                  value={String(selectedScreen)}
                  onChange={(v) => onScreenChange?.(parseInt(v, 10))}
                  options={Array.from({ length: availableScreens }, (_, i) => ({
                    value: String(i),
                    label: `Screen ${i + 1}`,
                  }))}
                />
              </div>

            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10000,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'stretch',
    backgroundColor: 'transparent',
    borderRadius: '24px',
    padding: 0,
    boxSizing: 'border-box',
    pointerEvents: 'auto',
  },
  modalCard: {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    background: 'rgba(22, 22, 26, 0.98)',
    border: '1px solid rgba(255, 255, 255, 0.12)',
    borderRadius: '24px',
    boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    boxSizing: 'border-box',
    padding: '10px 8px 12px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '6px 10px 8px',
    width: '100%',
    boxSizing: 'border-box',
    flexShrink: 0,
  },
  title: {
    fontSize: '13px',
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.92)',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  scrollableContent: {
    flex: 1,
    overflowY: 'auto',
    overflowX: 'hidden',
    width: '100%',
    textAlign: 'left' as const,
    boxSizing: 'border-box',
  },
  tabContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0px',
  },
  sectionHeader: {
    fontSize: '11px',
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.4)',
    padding: '4px 10px 8px',
    letterSpacing: '0.02em',
  },
  divider: {
    height: '1px',
    background: 'rgba(255, 255, 255, 0.08)',
    margin: '6px 8px',
  },
  settingRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    padding: '8px 10px',
    borderRadius: '8px',
    boxSizing: 'border-box',
  },
  settingRowHorizontal: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 10px',
    borderRadius: '8px',
    gap: '12px',
    boxSizing: 'border-box',
  },
  cardHeader: {
    display: 'flex',
    flexDirection: 'column',
    textAlign: 'left' as const,
    gap: '2px',
    minWidth: 0,
  },
  cardHeaderWithAction: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  cardLabel: {
    fontSize: '13px',
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.92)',
  },
  cardHint: {
    fontSize: '11px',
    color: 'rgba(255, 255, 255, 0.4)',
    lineHeight: '1.3',
  },
  audioSourceNote: {
    margin: '0 10px 8px',
    padding: '8px 10px',
    borderRadius: '8px',
    background: 'rgba(0, 150, 243, 0.08)',
    border: '1px solid rgba(0, 150, 243, 0.16)',
    color: 'rgba(255, 255, 255, 0.52)',
    fontSize: '10px',
    lineHeight: 1.4,
  },
  audioError: {
    margin: '0 10px 8px',
    padding: '8px 10px',
    borderRadius: '8px',
    background: 'rgba(248, 113, 113, 0.1)',
    border: '1px solid rgba(248, 113, 113, 0.2)',
    color: 'rgba(254, 202, 202, 0.9)',
    fontSize: '10px',
    lineHeight: 1.4,
  },
  badge: {
    fontSize: '11px',
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  segmentedContainer: {
    display: 'flex',
    background: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    padding: '2px',
    borderRadius: '8px',
    gap: '2px',
    boxSizing: 'border-box',
  },
  segmentedBtn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '5px 8px',
    border: 'none',
    background: 'transparent',
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: '11px',
    fontWeight: 500,
    borderRadius: '6px',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    outline: 'none',
    fontFamily: 'inherit',
  },
  segmentedBtnActive: {
    background: 'rgba(255, 255, 255, 0.12)',
    color: 'rgba(255, 255, 255, 0.92)',
  },
};

export default SettingsModal;
