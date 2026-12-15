import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDesktopAuthPkcePair, parseDesktopAuthCode, resolveDesktopProtocolTarget } from '../electron/authHandoff.js';

test('desktop auth code is a one-time URL capability with no session tokens', () => {
  const code = 'A'.repeat(43);
  assert.equal(parseDesktopAuthCode(`heysolvely://auth#code=${code}`), code);
  assert.equal(parseDesktopAuthCode(`heysolvely-dev://auth?code=${code}`), code);
  assert.equal(parseDesktopAuthCode(`heysolvely://auth#access_token=${code}&refresh_token=${code}`), null);
  assert.equal(parseDesktopAuthCode(`https://example.com/auth#code=${code}`), null);
  assert.equal(parseDesktopAuthCode(`heysolvely://other#code=${code}`), null);
});

test('desktop protocol registration uses the outer portable exe instead of the temporary extraction', () => {
  assert.deepEqual(
    resolveDesktopProtocolTarget({
      platform: 'win32',
      portableExecutableFile: 'C:\\Apps\\HeySolvely.exe',
      defaultApp: false,
      execPath: 'C:\\Users\\student\\AppData\\Local\\Temp\\ns123\\app\\HeySolvely.exe',
      appPath: '',
    }),
    { executablePath: 'C:\\Apps\\HeySolvely.exe', args: [] },
  );
  assert.deepEqual(
    resolveDesktopProtocolTarget({
      platform: 'win32',
      portableExecutableFile: '',
      defaultApp: true,
      execPath: 'C:\\dev\\electron.exe',
      appPath: 'C:\\dev\\HeySolvely-Desktop',
    }),
    { executablePath: 'C:\\dev\\electron.exe', args: ['C:\\dev\\HeySolvely-Desktop'] },
  );
  assert.deepEqual(
    resolveDesktopProtocolTarget({
      platform: 'win32',
      portableExecutableFile: '',
      defaultApp: false,
      execPath: 'C:\\Program Files\\HeySolvely\\HeySolvely.exe',
      appPath: '',
    }),
    { executablePath: null, args: [] },
  );
});

test('desktop sign-in creates an independent PKCE verifier and challenge', () => {
  const pair = createDesktopAuthPkcePair();
  assert.match(pair.verifier, /^[A-Za-z0-9_-]{43}$/);
  assert.match(pair.challenge, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(pair.verifier, pair.challenge);
});
