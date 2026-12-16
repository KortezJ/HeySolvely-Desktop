import { build as buildVite, createServer } from 'vite';
import { spawn } from 'node:child_process';
import electron from 'electron';
import { RELAUNCH_EXIT_CODE } from '../electron/visibilityPolicy.js';

// Local development is an explicit preview environment. It keeps the shell
// and overlay usable without a Supabase login; production builds reject these
// flags in check-production-config.mjs.
process.env.VITE_ENABLE_AUTH_BYPASS = 'true';
process.env.ELECTRON_AUTH_BYPASS = '1';
process.env.ELECTRON_PREMIUM_UNLOCK = '1';
process.env.ELECTRON_LOCAL_PREVIEW = '1';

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
