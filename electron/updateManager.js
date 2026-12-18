import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

// The rolling tag carries both files. GitHub's "Latest" release label can change.
const UPDATE_RELEASE_URL = 'https://github.com/KortezJ/HeySolvely-Desktop/releases/download/latest';
export const UPDATE_MANIFEST_URL = `${UPDATE_RELEASE_URL}/latest.json`;
export const UPDATE_ASSET_URL = `${UPDATE_RELEASE_URL}/HeySolvely.exe`;
export const UPDATE_INSTALLER_ASSET_URL = `${UPDATE_RELEASE_URL}/HeySolvely-Setup.exe`;

export function resolveUpdateTargetPath({
  portableExecutableFile,
  executablePath,
  isPackaged = false,
  platform = process.platform,
}) {
  const portablePath = typeof portableExecutableFile === 'string' ? portableExecutableFile.trim() : '';
  if (isPackaged && platform === 'win32' && portablePath && path.win32.isAbsolute(portablePath)) {
    return path.win32.normalize(portablePath);
  }
  return executablePath;
}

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
  const portableSha256 = typeof value.portableSha256 === 'string' && /^[a-f0-9]{64}$/i.test(value.portableSha256)
    ? value.portableSha256.toLowerCase()
    : sha256;

  return {
    version,
    commit: typeof value.commit === 'string' ? value.commit : null,
    sha256,
    portableSha256,
    installerSha256: typeof value.installerSha256 === 'string' && /^[a-f0-9]{64}$/i.test(value.installerSha256)
      ? value.installerSha256.toLowerCase()
      : null,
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
      platform,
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

export async function downloadUpdate({
  manifest,
  tempDirectory,
  fetchImpl = globalThis.fetch,
  onProgress,
  assetUrl = UPDATE_ASSET_URL,
  assetName = 'HeySolvely.exe',
}) {
  if (!manifest?.version) throw new Error('Check for updates before downloading.');
  if (typeof fetchImpl !== 'function') throw new Error('The update service is unavailable in this build.');
  const expectedSha256 = assetName === 'HeySolvely-Setup.exe'
    ? manifest.installerSha256
    : (manifest.portableSha256 || manifest.sha256);
  if (assetName === 'HeySolvely-Setup.exe' && !expectedSha256) {
    throw new Error('This release is missing its installer checksum. Download the installer manually.');
  }

  const response = await fetchImpl(assetUrl, {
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
  if (expectedSha256 && sha256 !== expectedSha256) {
    throw new Error('The downloaded update failed its integrity check.');
  }

  const safeVersion = manifest.version.replace(/[^0-9.]/g, '_');
  const fileName = `HeySolvely-${safeVersion}-${assetName === 'HeySolvely-Setup.exe' ? 'Setup-' : ''}${Date.now()}.exe`;
  const destination = path.join(tempDirectory, fileName);
  await fs.promises.mkdir(tempDirectory, { recursive: true });
  await fs.promises.writeFile(destination, bytes, { mode: 0o755 });

  return {
    ok: true,
    status: 'ready',
    version: manifest.version,
    asset: assetName,
    path: destination,
  };
}

export function installUpdate({
  downloadedPath,
  targetPath,
  parentPid = 0,
  isPackaged = false,
  platform = process.platform,
  pid = process.pid,
  installer = false,
}) {
  if (!isPackaged || platform !== 'win32') {
    return { ok: false, error: 'Updates can only be installed from a packaged Windows build.' };
  }
  if (!downloadedPath || (!installer && !targetPath) || !fs.existsSync(downloadedPath)) {
    return { ok: false, error: 'The update download is not ready.' };
  }
  if (!installer && path.resolve(downloadedPath) === path.resolve(targetPath)) {
    return { ok: false, error: 'The update is already running.' };
  }

  // The portable launcher remains alive until its extracted Electron child
  // exits, so the helper waits for both processes before replacing the outer
  // launcher. Paths are supplied through the helper environment so spaces
  // and special characters remain safe.
  const script = `
$source = $env:SOLVELY_UPDATE_SOURCE
$target = $env:SOLVELY_UPDATE_TARGET
$processId = [int]$env:SOLVELY_UPDATE_PID
$portableParentId = [int]$env:SOLVELY_UPDATE_PARENT_PID
$isInstaller = $env:SOLVELY_UPDATE_INSTALLER -eq '1'
$logPath = Join-Path $env:TEMP 'HeySolvely-update.log'
function Write-UpdateLog([string]$message) {
  try { Add-Content -LiteralPath $logPath -Value "$(Get-Date -Format o) $message" -ErrorAction SilentlyContinue } catch {}
}
Write-UpdateLog "Update helper started. installer=$isInstaller source=$source target=$target app=$processId parent=$portableParentId"
$deadline = (Get-Date).AddSeconds(90)
$form = $null
$status = $null
try {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  $form = New-Object System.Windows.Forms.Form
  $form.Text = 'HeySolvely update'
  $form.Width = 390
  $form.Height = 145
  $form.StartPosition = 'CenterScreen'
  $form.FormBorderStyle = 'FixedDialog'
  $form.ControlBox = $false
  $form.ShowInTaskbar = $false
  $form.TopMost = $true
  $form.BackColor = [System.Drawing.Color]::FromArgb(29, 30, 34)
  $status = New-Object System.Windows.Forms.Label
  $status.Text = 'Installing the HeySolvely update…'
  $status.ForeColor = [System.Drawing.Color]::FromArgb(247, 247, 247)
  $status.Font = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Regular)
  $status.AutoSize = $true
  $status.Left = 22
  $status.Top = 23
  $form.Controls.Add($status)
  $progress = New-Object System.Windows.Forms.ProgressBar
  $progress.Style = 'Marquee'
  $progress.MarqueeAnimationSpeed = 24
  $progress.Left = 22
  $progress.Top = 62
  $progress.Width = 330
  $progress.Height = 16
  $form.Controls.Add($progress)
  $form.Show()
  [System.Windows.Forms.Application]::DoEvents()
} catch {
  $form = $null
}
while ((Get-Date) -lt $deadline) {
  $appRunning = $null -ne (Get-Process -Id $processId -ErrorAction SilentlyContinue)
  $portableParentRunning = $portableParentId -gt 0 -and $null -ne (Get-Process -Id $portableParentId -ErrorAction SilentlyContinue)
  if (-not $appRunning -and -not $portableParentRunning) { break }
  if ($form) { [System.Windows.Forms.Application]::DoEvents() }
  Start-Sleep -Milliseconds 400
}
$appRunning = $null -ne (Get-Process -Id $processId -ErrorAction SilentlyContinue)
$portableParentRunning = $portableParentId -gt 0 -and $null -ne (Get-Process -Id $portableParentId -ErrorAction SilentlyContinue)
if ($appRunning -or $portableParentRunning) {
  Write-UpdateLog 'Timed out waiting for HeySolvely to close.'
  if ($status) { $status.Text = 'HeySolvely is still closing. Please try again.'; [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Seconds 6 }
  exit 4
}
if (-not (Test-Path -LiteralPath $source)) {
  Write-UpdateLog 'Update source file is missing.'
  if ($status) { $status.Text = 'The update file is missing. Please try again.'; [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Seconds 6 }
  exit 2
}
$workingDirectory = Split-Path -Parent $source
if ($isInstaller) {
  try {
    if ($status) { $status.Text = 'Installing the HeySolvely update…'; [System.Windows.Forms.Application]::DoEvents() }
    $installerProcess = Start-Process -FilePath $source -ArgumentList '/S' -WorkingDirectory $workingDirectory -PassThru -Wait
    if ($null -eq $installerProcess) { throw 'The installer process did not start.' }
    Write-UpdateLog "Installer finished with exit code $($installerProcess.ExitCode)."
    if ($installerProcess.ExitCode -ne 0) { throw "The installer exited with code $($installerProcess.ExitCode)." }
    if (-not (Test-Path -LiteralPath $target)) { throw 'The installed HeySolvely executable was not found after setup.' }
    if ($status) { $status.Text = 'Starting HeySolvely…'; [System.Windows.Forms.Application]::DoEvents() }
    $processName = [System.IO.Path]::GetFileNameWithoutExtension($target)
    $appProcess = Get-Process -Name $processName -ErrorAction SilentlyContinue |
      Where-Object {
        try { [System.String]::Equals([System.IO.Path]::GetFullPath($_.Path), [System.IO.Path]::GetFullPath($target), [System.StringComparison]::OrdinalIgnoreCase) }
        catch { $false }
      } |
      Select-Object -First 1
    if ($null -eq $appProcess) {
      $appProcess = Start-Process -FilePath $target -WorkingDirectory (Split-Path -Parent $target) -PassThru
    }
    if ($null -eq $appProcess) { throw 'The updated app process did not start.' }
    Start-Sleep -Milliseconds 1200
    if ($null -eq (Get-Process -Id $appProcess.Id -ErrorAction SilentlyContinue)) {
      throw 'The updated app closed immediately after launch.'
    }
    Write-UpdateLog "Updated app started after installer with PID $($appProcess.Id)."
    if ($form) { $form.Close() }
    exit 0
  } catch {
    Write-UpdateLog "Installer update failed: $($_.Exception.Message)"
    if ($status) { $status.Text = 'The update could not restart HeySolvely. Open it from the Start menu.'; [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Seconds 8 }
    exit 5
  }
}
$backup = "$target.solvely-old"
$replaced = $false
for ($attempt = 1; $attempt -le 60; $attempt++) {
  try {
    if ($status) { $status.Text = 'Applying the update…'; [System.Windows.Forms.Application]::DoEvents() }
    if (Test-Path -LiteralPath $backup) { Remove-Item -LiteralPath $backup -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $target) { Move-Item -LiteralPath $target -Destination $backup -Force }
    Move-Item -LiteralPath $source -Destination $target -Force
    $replaced = $true
    break
  } catch {
    Write-UpdateLog "Replacement attempt $attempt failed: $($_.Exception.Message)"
    if (-not (Test-Path -LiteralPath $target) -and (Test-Path -LiteralPath $backup)) {
      Move-Item -LiteralPath $backup -Destination $target -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Milliseconds 500
  }
}
if (-not $replaced) {
  Write-UpdateLog 'Could not replace the launcher after 60 attempts.'
  if ($status) { $status.Text = 'Could not finish the update. Please download the latest app.'; [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Seconds 6 }
  exit 3
}
try {
  $started = Start-Process -FilePath $target -WorkingDirectory (Split-Path -Parent $target) -PassThru
  if ($null -eq $started) { throw 'The updated app process did not start.' }
  Write-UpdateLog "Updated app started with PID $($started.Id)."
  if ($form) { $form.Close() }
  if (Test-Path -LiteralPath $backup) { Remove-Item -LiteralPath $backup -Force -ErrorAction SilentlyContinue }
} catch {
  Write-UpdateLog "Updated app launch failed: $($_.Exception.Message)"
  if (Test-Path -LiteralPath $backup) {
    Move-Item -LiteralPath $backup -Destination $target -Force -ErrorAction SilentlyContinue
  }
  if ($status) { $status.Text = 'Could not restart HeySolvely. Please launch it again.'; [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Seconds 6 }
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
        SOLVELY_UPDATE_PARENT_PID: String(Number.isInteger(parentPid) ? parentPid : 0),
        SOLVELY_UPDATE_INSTALLER: installer ? '1' : '0',
      },
    },
  );
  helper.unref();
  return { ok: true, status: 'restarting' };
}
