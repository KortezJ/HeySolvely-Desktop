export const WINDOWS_GPU_SANDBOX_FALLBACK_BUILD = 26200;

export function shouldUseWindowsGpuSandboxFallback({
  platform,
  systemVersion,
  envValue,
} = {}) {
  if (platform !== 'win32') return false;
  if (envValue === '1') return true;
  if (envValue === '0') return false;

  const match = String(systemVersion || '').match(/^\d+\.\d+\.(\d+)/);
  const buildNumber = Number(match?.[1] || 0);
  return buildNumber >= WINDOWS_GPU_SANDBOX_FALLBACK_BUILD;
}
