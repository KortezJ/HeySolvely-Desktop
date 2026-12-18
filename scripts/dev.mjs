import { build as buildVite, createServer } from 'vite';
import { spawn } from 'node:child_process';
import electron from 'electron';
import { RELAUNCH_EXIT_CODE } from '../electron/visibilityPolicy.js';

// Local development uses the configured Supabase/AI APIs by default and
// requires the normal desktop sign-in. Opt into simulated answers only when
// explicitly requested for UI work. Production builds reject preview flags.
const previewMode = process.env.ELECTRON_LOCAL_PREVIEW === '1'
  || process.env.ELECTRON_LIVE_AI === '0';
process.env.ELECTRON_LOCAL_DEV = '1';
process.env.VITE_ENABLE_AUTH_BYPASS = previewMode ? 'true' : 'false';
process.env.ELECTRON_AUTH_BYPASS = previewMode ? '1' : '0';
process.env.ELECTRON_PREMIUM_UNLOCK = previewMode ? '1' : '0';
process.env.ELECTRON_LOCAL_PREVIEW = previewMode ? '1' : '0';

const server = await createServer({ configFile: 'vite.config.mjs' });
await server.listen();

const url = server.resolvedUrls.local[0];
server.printUrls();

let overlayWatcher = null;
try {
  overlayWatcher = await buildVite({
    configFile: 'vite.overlay.config.js',
    build: { watch: {} },
  });
  overlayWatcher.on('event', (event) => {
    if (event.code === 'ERROR') {
      console.error('[overlay] Local rebuild failed:', event.error?.message || event.error);
    }
  });
} catch (error) {
  console.error('[overlay] Could not start the local rebuild watcher:', error?.message || error);
}

function launchElectron() {
  const child = spawn(electron, ['.'], {
    stdio: 'inherit',
    env: { ...process.env, VITE_DEV_SERVER_URL: url },
  });

  child.on('close', async (code) => {
    // The app asked for a full relaunch. Keep Vite alive and start Electron
    // again instead of tearing down the dev server.
    if (code === RELAUNCH_EXIT_CODE) {
      launchElectron();
      return;
    }
    await overlayWatcher?.close?.();
    await server.close();
    process.exit(0);
  });
}

launchElectron();
