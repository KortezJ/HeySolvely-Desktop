import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareAudioCapture } from '../electron/audioPermissions.js';

test('Mac microphone permission is requested before capture starts', async () => {
  const requests = [];
  const result = await prepareAudioCapture({ source: 'microphone', platform: 'darwin', preferences: {
    getMediaAccessStatus: () => 'not-determined',
    askForMediaAccess: async (type) => { requests.push(type); return true; },
  } });
  assert.deepEqual(requests, ['microphone']);
  assert.deepEqual(result, { ok: true });
});

test('denied Mac microphone access stops capture without prompting again', async () => {
  const result = await prepareAudioCapture({ source: 'microphone', platform: 'darwin', preferences: {
    getMediaAccessStatus: () => 'denied',
    askForMediaAccess: () => assert.fail('Do not repeat a denied prompt'),
  } });
  assert.equal(result.ok, false);
  assert.match(result.error, /Microphone access is off/);
});

test('stale or denied Mac screen permission explains how to repair the app entry', async () => {
  const result = await prepareAudioCapture({ source: 'system', platform: 'darwin', preferences: {
    getMediaAccessStatus: () => 'denied',
  } });
  assert.equal(result.ok, false);
  assert.match(result.error, /add the copy in Applications again/);
});

test('new Mac screen permission reaches the OS consent flow', async () => {
  assert.deepEqual(await prepareAudioCapture({ source: 'system', platform: 'darwin', preferences: {
    getMediaAccessStatus: () => 'not-determined',
  } }), { ok: true });
});

test('Windows capture does not use Mac-only privacy APIs', async () => {
  assert.deepEqual(await prepareAudioCapture({ source: 'system', platform: 'win32' }), { ok: true });
  assert.deepEqual(await prepareAudioCapture({ source: 'microphone', platform: 'win32' }), { ok: true });
});

test('capture rejects unsupported source values', async () => {
  assert.equal((await prepareAudioCapture({ source: 'camera', platform: 'darwin' })).ok, false);
});
