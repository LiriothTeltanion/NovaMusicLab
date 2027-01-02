import { runListeningImport } from './pipeline';
import { serializeFailure, type ListeningImportMessage, type ListeningImportRequest } from './protocol';
import { readTextsInChunks } from './readTexts';

export type PostImportMessage = (message: ListeningImportMessage, transfer?: Transferable[]) => void;

/**
 * Runs one import for the page. There is no cancel message: the page ends the
 * worker, which stops a long parse at once instead of at its next pause.
 */
export async function handleListeningImport(
  request: ListeningImportRequest,
  post: PostImportMessage,
): Promise<void> {
  // ZIP entries are inflated in nested workers, which Safari gained in 15.5.
  const hasArchive = request.files.some(file => /\.zip$/i.test(file.name));
  if (hasArchive && typeof Worker === 'undefined') {
    post({ type: 'unsupported' });
    return;
  }
  try {
    const outcome = await runListeningImport({
      files: request.files,
      readTexts: readTextsInChunks,
      onProgress: progress => post({ type: 'progress', progress }),
    });
    post({ type: 'done', outcome }, outcome.discovery ? [outcome.discovery] : []);
  } catch (error) {
    post({ type: 'failed', failure: serializeFailure(error) });
  }
}
