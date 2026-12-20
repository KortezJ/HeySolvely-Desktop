export async function prepareAudioCapture({ source, platform = process.platform, preferences }) {
  if (source !== 'system' && source !== 'microphone') {
    return { ok: false, error: 'Choose microphone or system audio.' };
  }
  if (platform !== 'darwin') return { ok: true };

  if (source === 'microphone') {
    const status = preferences.getMediaAccessStatus('microphone');
    const granted = status === 'granted' ||
      (status === 'not-determined' && await preferences.askForMediaAccess('microphone'));
    return granted ? { ok: true } : {
      ok: false,
      error: 'Microphone access is off. Open System Settings → Privacy & Security → Microphone, allow HeySolvely, then quit and reopen the app.',
    };
  }

  const status = preferences.getMediaAccessStatus('screen');
  if (status === 'denied' || status === 'restricted') {
    return {
      ok: false,
      error: 'Screen recording access is required for system audio. Open System Settings → Privacy & Security → Screen & System Audio Recording and allow HeySolvely, then quit and reopen it. If it is already on, remove HeySolvely from the list and add the copy in Applications again.',
    };
  }
  // A first request must reach getDisplayMedia so macOS can show its consent prompt.
  return { ok: true };
}
