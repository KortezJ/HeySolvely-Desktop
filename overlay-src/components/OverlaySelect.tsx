import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type OverlaySelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type OverlaySelectProps = {
  value: string;
  options: OverlaySelectOption[];
  onChange: (value: string) => void;
  width?: number | string;
  disabled?: boolean;
  placeholder?: string;
  /** Size dropdown to longest option label (capped by viewport). */
  fitMenuToLabels?: boolean;
  /** Allow multi-line option labels in the menu. */
  wrapMenuLabels?: boolean;
  menuMinWidth?: number;
  menuMaxWidth?: number;
  'aria-label'?: string;
};

const MENU_Z_INDEX = 2147483646;
const VIEWPORT_PAD = 8;
const MENU_GAP = 4;
const LABEL_FONT = '500 12px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

type MenuPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

let measureCanvas: HTMLCanvasElement | null = null;

function measureLabelsWidth(labels: string[]): number {
  if (labels.length === 0) return 160;
  if (typeof document === 'undefined') {
    return Math.max(...labels.map((l) => l.length * 7), 160);
  }
  if (!measureCanvas) measureCanvas = document.createElement('canvas');
  const ctx = measureCanvas.getContext('2d');
  if (!ctx) return Math.max(...labels.map((l) => l.length * 7), 160);
  ctx.font = LABEL_FONT;
  const widest = Math.max(...labels.map((l) => ctx.measureText(l).width));
  return Math.ceil(widest) + 28;
}

const OverlaySelect: React.FC<OverlaySelectProps> = ({
  value,
  options,
  onChange,
  width = '100%',
  disabled = false,
  placeholder = 'Select…',
  fitMenuToLabels = false,
  wrapMenuLabels = false,
  menuMinWidth = 160,
  menuMaxWidth,
  'aria-label': ariaLabel,
}) => {
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected?.label ?? placeholder;

  const updateMenuPosition = useCallback(() => {
    const btn = triggerRef.current;
    const menu = menuRef.current;
    if (!btn) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = VIEWPORT_PAD;
    const availableW = vw - pad * 2;
    const rect = btn.getBoundingClientRect();
    const labels = options.map((o) => o.label);

    let contentWidth = menuMinWidth;
    if (fitMenuToLabels && !wrapMenuLabels) {
      contentWidth = Math.min(measureLabelsWidth(labels), availableW);
    }

    let menuWidth = Math.min(
      availableW,
      Math.max(rect.width, menuMinWidth, contentWidth)
    );
    if (wrapMenuLabels) {
      menuWidth = Math.min(availableW, Math.max(rect.width, menuMinWidth));
    }
    if (menuMaxWidth != null) {
      menuWidth = Math.min(menuWidth, menuMaxWidth, availableW);
    }

    let left = rect.left;
    if (left + menuWidth > vw - pad) {
      left = vw - menuWidth - pad;
    }
    if (left < pad) left = pad;

    const lineHeight = wrapMenuLabels ? 40 : 32;
    const measuredH = menu?.offsetHeight ?? 0;
    const estimatedHeight = measuredH || Math.min(options.length * lineHeight + 12, 280);

    let top = rect.bottom + MENU_GAP;
    if (top + estimatedHeight > vh - pad) {
      const above = rect.top - estimatedHeight - MENU_GAP;
      top = above >= pad ? above : pad;
    }

    let maxHeight = Math.min(280, vh - top - pad);
    if (maxHeight < 80) {
      top = pad;
      maxHeight = Math.min(280, vh - pad * 2);
    }

    setMenuPos({ top, left, width: menuWidth, maxHeight });
  }, [options, fitMenuToLabels, wrapMenuLabels, menuMinWidth, menuMaxWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const raf = requestAnimationFrame(() => updateMenuPosition());
    return () => cancelAnimationFrame(raf);
  }, [open, updateMenuPosition, options.length]);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => updateMenuPosition();
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <>
      <div
        style={{
          position: 'relative',
          width,
          maxWidth: '100%',
          minWidth: 0,
          flexShrink: 1,
          boxSizing: 'border-box',
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          className="overlay-select-trigger"
          title={displayLabel}
          onClick={() => {
            if (disabled) return;
            if (open) {
              setOpen(false);
              return;
            }
            updateMenuPosition();
            setOpen(true);
          }}
          style={{
            width: '100%',
            padding: '6px 28px 6px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            fontFamily: 'inherit',
            textAlign: 'left',
          }}
        >
          <span
            style={{
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {displayLabel}
          </span>
        </button>
        <span
          aria-hidden
          style={{
            position: 'absolute',
            right: 10,
            top: '50%',
            transform: `translateY(-50%) rotate(${open ? 180 : 0}deg)`,
            color: open ? '#38bdf8' : 'rgba(255, 255, 255, 0.4)',
            pointerEvents: 'none',
            transition: 'transform 0.2s ease, color 0.2s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              position: 'fixed',
              top: menuPos?.top ?? -9999,
              left: menuPos?.left ?? -9999,
              width: menuPos?.width ?? 160,
              visibility: menuPos ? 'visible' : 'hidden',
              zIndex: MENU_Z_INDEX,
              maxHeight: menuPos?.maxHeight ?? 280,
              overflowY: 'auto',
              overflowX: 'hidden',
              background: 'var(--overlay-menu-background)',
              border: '1px solid #41434b',
              borderRadius: '10px',
              boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55)',
              padding: '4px',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              boxSizing: 'border-box',
            }}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  className="overlay-select-option"
                  onClick={() => !opt.disabled && pick(opt.value)}
                  style={{
                    display: 'block',
                    width: '100%',
                    padding: '8px 10px',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: isSelected ? 600 : 500,
                    textAlign: 'left',
                    cursor: opt.disabled ? 'not-allowed' : 'pointer',
                    fontFamily: 'inherit',
                    lineHeight: 1.35,
                    overflow: wrapMenuLabels ? 'visible' : 'hidden',
                    textOverflow: wrapMenuLabels ? 'clip' : 'ellipsis',
                    whiteSpace: wrapMenuLabels ? 'normal' : 'nowrap',
                    wordBreak: wrapMenuLabels ? 'break-word' : 'normal',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};

export default OverlaySelect;
