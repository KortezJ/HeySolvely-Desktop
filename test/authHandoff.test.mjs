import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDesktopAuthPkcePair, parseDesktopAuthCode } from '../electron/authHandoff.js';

test('desktop auth code is a one-time URL capability with no session tokens', () => {
  const code = 'A'.repeat(43);
  assert.equal(parseDesktopAuthCode(`heysolvely://auth#code=${code}`), code);
  assert.equal(parseDesktopAuthCode(`heysolvely-dev://auth?code=${code}`), code);
  assert.equal(parseDesktopAuthCode(`heysolvely://auth#access_token=${code}&refresh_token=${code}`), null);
  assert.equal(parseDesktopAuthCode(`https://example.com/auth#code=${code}`), null);
  assert.equal(parseDesktopAuthCode(`heysolvely://other#code=${code}`), null);
});

test('desktop sign-in creates an independent PKCE verifier and challenge', () => {
  const pair = createDesktopAuthPkcePair();
  assert.match(pair.verifier, /^[A-Za-z0-9_-]{43}$/);
  assert.match(pair.challenge, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(pair.verifier, pair.challenge);
});
