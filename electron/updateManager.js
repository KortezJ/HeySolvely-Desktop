import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

// The rolling tag carries both files. GitHub's "Latest" release label can change.
const UPDATE_RELEASE_URL = 'https://github.com/KortezJ/HeySolvely-Desktop/releases/download/latest';
export const UPDATE_MANIFEST_URL = `${UPDATE_RELEASE_URL}/latest.json`;
export const UPDATE_ASSET_URL = `${UPDATE_RELEASE_URL}/HeySolvely.exe`;

const MIN_EXECUTABLE_BYTES = 1_000_000;
const REQUEST_HEADERS = {
  Accept: 'application/json',
  'Cache-Control': 'no-cache',
  'User-Agent': 'HeySolvely-Desktop-Updater',
};

function errorMessage(error, fallback) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function parseVersion(value) {
  const normalized = String(value || '').trim().replace(/^v/i, '').split(/[+-]/, 1)[0];
  const parts = normalized.split('.');
  if (parts.length !== 3 || parts.some((part) => !/^\d+$/.test(part))) return null;
  return parts.map((part) => Number(part));
}

export function compareVersions(left, right) {
  const a = parseVersion(left) || [0, 0, 0];
  const b = parseVersion(right) || [0, 0, 0];
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1;
  }
  return 0;
}

export function normalizeManifest(value) {
  if (!value || typeof value !== 'object') throw new Error('The update manifest is invalid.');
  const version = String(value.version || '').trim().replace(/^v/i, '');
  if (!parseVersion(version)) throw new Error('The update manifest has an invalid version.');

  const sha256 = typeof value.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(value.sha256)
    ? value.sha256.toLowerCase()
    : null;

  return {
    version,
    commit: typeof value.commit === 'string' ? value.commit : null,
    sha256,
    asset: 'HeySolvely.exe',
  };
}

async function fetchManifest(fetchImpl) {
  const response = await fetchImpl(UPDATE_MANIFEST_URL, {
    cache: 'no-store',
    headers: REQUEST_HEADERS,
  });
  if (!response.ok) throw new Error(`Update manifest request failed (${response.status}).`);
  return normalizeManifest(await response.json());
}

export async function checkForUpdates({
  currentVersion,
  isPackaged = false,
  platform = process.platform,
  fetchImpl = globalThis.fetch,
}) {
  if (typeof fetchImpl !== 'function') {
    return { ok: false, available: false, error: 'The update service is unavailable in this build.' };
  }

  try {
    const manifest = await fetchManifest(fetchImpl);
    const available = compareVersions(manifest.version, currentVersion) > 0;
    return {
      ok: true,
      available,
      canInstall: Boolean(isPackaged && platform === 'win32'),
      currentVersion: String(currentVersion || '0.0.0'),
      remoteVersion: manifest.version,
      manifest,
    };
  } catch (error) {
    return {
      ok: false,
      available: false,
      error: errorMessage(error, 'Could not contact the update service.'),
    };
  }
}

export async function downloadUpdate({ manifest, tempDirectory, fetchImpl = globalThis.fetch, onProgress }) {
  if (!manifest?.version) throw new Error('Check for updates before downloading.');
  if (typeof fetchImpl !== 'function') throw new Error('The update service is unavailable in this build.');

  const response = await fetchImpl(UPDATE_ASSET_URL, {
    cache: 'no-store',
    headers: REQUEST_HEADERS,
  });
  if (!response.ok) throw new Error(`Update download failed (${response.status}).`);

  const totalBytes = Number(response.headers?.get?.('content-length')) || 0;
  let bytes;
  if (response.body?.getReader) {
    const reader = response.body.getReader();
    const chunks = [];
    let receivedBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value));
      receivedBytes += value.byteLength;
      onProgress?.({
        receivedBytes,
        totalBytes,
        percent: totalBytes > 0 ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100)) : null,
      });
    }
    bytes = Buffer.concat(chunks);
  } else {
    bytes = Buffer.from(await response.arrayBuffer());
    onProgress?.({ receivedBytes: bytes.length, totalBytes, percent: totalBytes > 0 ? 100 : null });
  }
  if (bytes.length < MIN_EXECUTABLE_BYTES || bytes.subarray(0, 2).toString('ascii') !== 'MZ') {
    throw new Error('The downloaded update is not a valid Windows executable.');
  }

  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  if (manifest.sha256 && sha256 !== manifest.sha256) {
    throw new Error('The downloaded update failed its integrity check.');
  }

  const safeVersion = manifest.version.replace(/[^0-9.]/g, '_');
  const fileName = `HeySolvely-${safeVersion}-${Date.now()}.exe`;
  const destination = path.join(tempDirectory, fileName);
  await fs.promises.mkdir(tempDirectory, { recursive: true });
  await fs.promises.writeFile(destination, bytes, { mode: 0o755 });

  return {
    ok: true,
    status: 'ready',
    version: manifest.version,
    path: destination,
  };
}

export function installUpdate({
  downloadedPath,
  targetPath,
  isPackaged = false,
  platform = process.platform,
  pid = process.pid,
}) {
  if (!isPackaged || platform !== 'win32') {
    return { ok: false, error: 'Updates can only be installed from a packaged Windows build.' };
  }
  if (!downloadedPath || !targetPath || !fs.existsSync(downloadedPath)) {
    return { ok: false, error: 'The update download is not ready.' };
  }
  if (path.resolve(downloadedPath) === path.resolve(targetPath)) {
    return { ok: false, error: 'The update is already running.' };
  }

  // The portable build has no installer process to hand the update to. A
  // short-lived PowerShell helper waits for this process to exit, swaps the
  // executable, and launches the new copy. Paths are supplied through the
  // helper environment so spaces and special characters remain safe.
  const script = `
$source = $env:SOLVELY_UPDATE_SOURCE
$target = $env:SOLVELY_UPDATE_TARGET
$processId = [int]$env:SOLVELY_UPDATE_PID
$deadline = (Get-Date).AddSeconds(90)
while ((Get-Date) -lt $deadline) {
  if ($null -eq (Get-Process -Id $processId -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 400
}
if (-not (Test-Path -LiteralPath $source)) { exit 2 }
$backup = "$target.solvely-old"
try {
  if (Test-Path -LiteralPath $backup) { Remove-Item -LiteralPath $backup -Force -ErrorAction SilentlyContinue }
  if (Test-Path -LiteralPath $target) { Move-Item -LiteralPath $target -Destination $backup -Force }
  Move-Item -LiteralPath $source -Destination $target -Force
  Start-Process -FilePath $target
  if (Test-Path -LiteralPath $backup) { Remove-Item -LiteralPath $backup -Force -ErrorAction SilentlyContinue }
} catch {
  if (-not (Test-Path -LiteralPath $target) -and (Test-Path -LiteralPath $backup)) {
    Move-Item -LiteralPath $backup -Destination $target -Force -ErrorAction SilentlyContinue
  }
  exit 3
}
`;
  const encodedCommand = Buffer.from(script, 'utf16le').toString('base64');
  const helper = spawn(
    'powershell.exe',
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encodedCommand],
    {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: {
        ...process.env,
        SOLVELY_UPDATE_SOURCE: path.resolve(downloadedPath),
        SOLVELY_UPDATE_TARGET: path.resolve(targetPath),
        SOLVELY_UPDATE_PID: String(pid),
      },
    },
  );
  helper.unref();
  return { ok: true, status: 'restarting' };
}
