/**
 * A browser reads `type` from the worker options only if it knows module
 * workers. An older one would load the script as a classic worker and fail on
 * its first import.
 */
export function supportsModuleWorkers(): boolean {
  if (typeof Worker === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
  let supported = false;
  const url = URL.createObjectURL(new Blob([''], { type: 'text/javascript' }));
  try {
    const probe = new Worker(url, {
      get type() {
        supported = true;
        return 'module' as const;
      },
    });
    probe.terminate();
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
  return supported;
}
