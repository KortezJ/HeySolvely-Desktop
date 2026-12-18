import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkForUpdates,
  compareVersions,
  downloadUpdate,
  normalizeManifest,
  resolveUpdateTargetPath,
} from '../electron/updateManager.js';

test('installer download verifies the installer checksum independently of the portable checksum', async (t) => {
  const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'solvely-update-test-'));
  t.after(() => fs.rm(tempDirectory, { recursive: true, force: true }));
  const bytes = Buffer.alloc(1_000_000);
  bytes.write('MZ');
  const manifest = { version: '1.0.16', sha256: 'a'.repeat(64), installerSha256: crypto.createHash('sha256').update(bytes).digest('hex') };
  const options = { manifest, tempDirectory, assetName: 'HeySolvely-Setup.exe', fetchImpl: async () => new Response(bytes) };
  assert.equal((await downloadUpdate(options)).ok, true);
  await assert.rejects(downloadUpdate({ ...options, manifest: { ...manifest, installerSha256: 'b'.repeat(64) } }), /integrity check/);
  await assert.rejects(downloadUpdate({ ...options, manifest: { ...manifest, installerSha256: null } }), /missing its installer checksum/);
});

test('portable download verifies its explicit checksum while retaining legacy manifest compatibility', async (t) => {
  const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'solvely-update-test-'));
  t.after(() => fs.rm(tempDirectory, { recursive: true, force: true }));
  const bytes = Buffer.alloc(1_000_000);
  bytes.write('MZ');
  const portableSha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const manifest = { version: '1.0.17', sha256: null, portableSha256 };
  const result = await downloadUpdate({
    manifest,
    tempDirectory,
    fetchImpl: async () => new Response(bytes),
  });
  assert.equal(result.ok, true);

  const legacyManifest = normalizeManifest({ version: '1.0.16', sha256: 'A'.repeat(64) });
  assert.equal(legacyManifest.portableSha256, 'a'.repeat(64));
});

test('portable Windows updates replace the original launcher instead of the temporary Electron executable', () => {
  const portableExecutableFile = 'C:\\Users\\Student\\Downloads\\HeySolvely.exe';
  const runtimeExecutable = 'C:\\Users\\Student\\AppData\\Local\\Temp\\portable\\HeySolvely.exe';

  assert.equal(resolveUpdateTargetPath({
    portableExecutableFile,
    executablePath: runtimeExecutable,
    isPackaged: true,
    platform: 'win32',
  }), portableExecutableFile);
  assert.equal(resolveUpdateTargetPath({
    portableExecutableFile,
    executablePath: runtimeExecutable,
    isPackaged: false,
    platform: 'win32',
  }), runtimeExecutable);
});

test('update versions compare as semantic versions', () => {
  assert.equal(compareVersions('1.0.2', '1.0.1'), 1);
  assert.equal(compareVersions('1.0.1', '1.0.1'), 0);
  assert.equal(compareVersions('1.0.0', '1.0.1'), -1);
});

test('update manifest normalizes and preserves integrity metadata', () => {
  const manifest = normalizeManifest({
    version: 'v1.0.42',
    commit: 'abc123',
    asset: 'unexpected.exe',
    sha256: 'A'.repeat(64),
    portableSha256: 'C'.repeat(64),
    installerSha256: 'B'.repeat(64),
  });

  assert.deepEqual(manifest, {
    version: '1.0.42',
    commit: 'abc123',
    asset: 'HeySolvely.exe',
    sha256: 'a'.repeat(64),
    portableSha256: 'c'.repeat(64),
    installerSha256: 'b'.repeat(64),
  });
});

test('update check reads the rolling release and reports an available packaged Windows update', async () => {
  const fetchImpl = async (url) => {
    assert.equal(new URL(url).pathname, '/KortezJ/HeySolvely-Desktop/releases/download/latest/latest.json');
    return new Response(JSON.stringify({
      version: '1.0.42',
      commit: 'abc123',
      sha256: 'a'.repeat(64),
    }), { status: 200 });
  };

  const result = await checkForUpdates({
    currentVersion: '1.0.41',
    isPackaged: true,
    platform: 'win32',
    fetchImpl,
  });

  assert.equal(result.ok, true);
  assert.equal(result.available, true);
  assert.equal(result.canInstall, true);
  assert.equal(result.remoteVersion, '1.0.42');
});

