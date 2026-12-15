import { Buffer } from 'node:buffer';
import { existsSync } from 'node:fs';

if (existsSync('.env.production.local')) process.loadEnvFile('.env.production.local');

const url = process.env.VITE_SUPABASE_URL?.trim();
const key = (process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
let validUrl = false;
try {
  const parsed = new URL(url);
  validUrl = parsed.protocol === 'https:' && /^[a-z0-9]+\.supabase\.co$/.test(parsed.hostname);
} catch { /* Report the missing or invalid URL below. */ }

let publicKey = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
if (!publicKey && key.split('.').length === 3) {
  try {
    publicKey = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role === 'anon';
  } catch { /* Reject malformed or non-public keys. */ }
}
if (!validUrl || !publicKey || process.env.ELECTRON_AUTH_BYPASS === '1' || process.env.VITE_ENABLE_AUTH_BYPASS === 'true') {
  console.error('Production builds require a Supabase HTTPS project URL, a publishable or anon key, and disabled auth bypass.');
  process.exit(1);
}
console.log('Production desktop configuration is present.');
