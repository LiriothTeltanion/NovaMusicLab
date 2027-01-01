import { unzip } from 'fflate';

function baseName(path: string): string {
  return path.replaceAll('\\', '/').split('/').pop() ?? path;
}

/**
 * Names the files of a ZIP that the import left closed. Only the directory of
 * the archive is read: every entry is refused, so nothing gets inflated.
 */
function directoryOf(bytes: Uint8Array): Promise<string[]> {
  return new Promise(resolve => {
    const names: string[] = [];
    try {
      unzip(bytes, {
        filter: entry => {
          names.push(entry.name);
          return false;
        },
      }, () => resolve(names));
    } catch {
      resolve(names);
    }
  });
}

export async function listArchiveEntries(
  archives: readonly File[],
  openedNames: readonly string[],
  signal?: AbortSignal,
): Promise<string[]> {
  const opened = new Set(openedNames);
  const closed: string[] = [];
  for (const archive of archives) {
    if (signal?.aborted) return closed;
    const names = await directoryOf(new Uint8Array(await archive.arrayBuffer()));
    for (const path of names) {
      const name = baseName(path);
      const isNoise = path.endsWith('/') || path.startsWith('__MACOSX/') || name.startsWith('._');
      if (!isNoise && name && !opened.has(name)) closed.push(name);
    }
  }
  return closed;
}
