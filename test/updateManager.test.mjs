import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkForUpdates,
  compareVersions,
  normalizeManifest,
  resolveUpdateTargetPath,
} from '../electron/updateManager.js';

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
  });

  assert.deepEqual(manifest, {
    version: '1.0.42',
    commit: 'abc123',
    asset: 'HeySolvely.exe',
    sha256: 'a'.repeat(64),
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

