export function hasPremiumAccess(isSubscribed = false, devUnlock = false): boolean {
  return isSubscribed || devUnlock;
}

export async function resolveDevPremiumUnlock(): Promise<boolean> {
  try {
    const invoke = (globalThis as any).window?.electron?.ipcRenderer?.invoke;
    if (typeof invoke !== 'function') return false;
    const flags = await invoke('overlay:getDevFlags');
    return flags?.unlockPremium === true;
  } catch {
    return false;
  }
}

