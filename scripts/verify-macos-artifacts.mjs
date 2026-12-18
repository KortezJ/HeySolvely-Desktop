import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = String(packageJson.version || '').trim();
const releaseDirectory = path.join(root, 'release');
const expectedFiles = [
  `HeySolvely-${version}-universal.dmg`,
  `HeySolvely-${version}-universal.zip`,
];

const missing = expectedFiles.filter((fileName) => {
  const filePath = path.join(releaseDirectory, fileName);
  return !fs.existsSync(filePath) || fs.statSync(filePath).size === 0;
});

if (missing.length > 0) {
  throw new Error(`Missing macOS build artifact(s): ${missing.join(', ')}`);
}

console.log(`Verified macOS Universal artifacts for HeySolvely v${version}.`);
