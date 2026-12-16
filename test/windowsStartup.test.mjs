import assert from 'node:assert/strict';
import test from 'node:test';
import {
  shouldUseWindowsGpuSandboxFallback,
  WINDOWS_GPU_SANDBOX_FALLBACK_BUILD,
} from '../electron/windowsStartup.js';

test('enables the Windows GPU sandbox fallback for affected builds', () => {
  assert.equal(
    shouldUseWindowsGpuSandboxFallback({
      platform: 'win32',
      systemVersion: `10.0.${WINDOWS_GPU_SANDBOX_FALLBACK_BUILD}`,
    }),
    true,
  );
});

test('does not enable the fallback on older Windows builds or other platforms', () => {
  assert.equal(
    shouldUseWindowsGpuSandboxFallback({ platform: 'win32', systemVersion: '10.0.26100' }),
    false,
  );
  assert.equal(
    shouldUseWindowsGpuSandboxFallback({ platform: 'darwin', systemVersion: '23.0.0' }),
    false,
  );
});

test('honors the explicit environment override', () => {
  assert.equal(
    shouldUseWindowsGpuSandboxFallback({
      platform: 'win32',
      systemVersion: '10.0.26100',
      envValue: '1',
    }),
    true,
  );
  assert.equal(
    shouldUseWindowsGpuSandboxFallback({
      platform: 'win32',
      systemVersion: '10.0.26300',
      envValue: '0',
    }),
    false,
  );
});
