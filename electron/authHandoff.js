import { createHash, randomBytes } from 'node:crypto';

export function createDesktopAuthPkcePair() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

export function resolveDesktopProtocolTarget({
  platform = process.platform,
  portableExecutableFile = '',
  defaultApp = false,
  execPath = '',
  appPath = '',
} = {}) {
  // electron-builder's portable launcher extracts the app to a temporary folder
  // and deletes it on exit. Register the outer portable exe instead so the
  // heysolvely:// handler survives restarts and still forwards its arguments.
  const portable = platform === 'win32' ? String(portableExecutableFile || '').trim() : '';
  if (portable) return { executablePath: portable, args: [] };
  if (defaultApp && appPath) return { executablePath: execPath, args: [appPath] };
  return { executablePath: null, args: [] };
}

export function parseDesktopAuthCode(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  try {
    const url = new URL(rawUrl);
    if (!['heysolvely:', 'heysolvely-dev:'].includes(url.protocol) || url.hostname !== 'auth') return null;
    const params = new URLSearchParams(url.hash.replace(/^#/, ''));
    const code = url.searchParams.get('code') || params.get('code');
    return typeof code === 'string' && /^[A-Za-z0-9_-]{43}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}
