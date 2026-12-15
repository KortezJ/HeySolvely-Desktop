import assert from 'node:assert/strict';
import test from 'node:test';
import { appVersion, compareVersions, releaseVersion } from '../shared/appVersion.js';

test('app version follows package.json', () => {
  assert.match(appVersion, /^\d+\.\d+\.\d+$/);
});

test('versions compare numerically and reject invalid values', () => {
  assert.equal(compareVersions('1.10.0', '1.2.9'), 1);
  assert.equal(compareVersions('1.0.1', '1.0.1'), 0);
  assert.equal(compareVersions('1.0.0', '2.0.0'), -1);
  assert.equal(compareVersions('unknown', '1.0.0'), null);
});

test('release versions are read from version tags or the rolling release title', () => {
  assert.equal(releaseVersion({ tag_name: 'v1.0.1' }), '1.0.1');
  assert.equal(releaseVersion({ tag_name: 'latest', name: 'HeySolvely v1.0.1' }), '1.0.1');
  assert.equal(releaseVersion({ tag_name: 'latest', name: 'HeySolvely latest build' }), null);
});
