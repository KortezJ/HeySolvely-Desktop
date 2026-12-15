import packageInfo from '../package.json' with { type: 'json' };

export const appVersion = packageInfo.version;

export function compareVersions(left, right) {
  if (![left, right].every(value => /^\d+\.\d+\.\d+$/.test(value))) return null;
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

export function releaseVersion(release) {
  const tag = /^v(\d+\.\d+\.\d+)$/.exec(release?.tag_name || '');
  const title = /^HeySolvely v(\d+\.\d+\.\d+)$/.exec(release?.name || '');
  return tag?.[1] || title?.[1] || null;
}
