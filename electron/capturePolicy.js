export function normalizeScreenIndex(value, displayCount, fallback = 0) {
  const count = Math.max(0, Number(displayCount) || 0);
  if (count === 0) return 0;
  const candidate = Number.isInteger(value) ? value : fallback;
  return Math.min(Math.max(candidate, 0), count - 1);
}

export function selectScreenSource(sources, displayId, screenIndex = 0) {
  if (!Array.isArray(sources) || sources.length === 0) return null;
  return sources.find((source) => String(source?.display_id) === String(displayId))
    || sources[screenIndex]
    || sources[0]
    || null;
}

/** Audio is opt-in: Electron only receives loopback when the caller asked for it. */
export function resolveDesktopAudio({ requested = false, platform = process.platform } = {}) {
  return requested && (platform === 'win32' || platform === 'darwin') ? 'loopback' : null;
}
