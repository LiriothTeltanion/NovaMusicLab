/** Files the visitor picks: which ones the room takes, and the address that plays them without leaving the browser. */
import type { AudioFileError } from './audioLabCopy';

export const AUDIO_LAB_MAX_FILE_BYTES = 100 * 1024 * 1024;
/** What the file dialog offers. */
export const AUDIO_ACCEPT = 'audio/*,.aac,.flac,.m4a,.mp3,.oga,.ogg,.opus,.wav,.wave';
const AUDIO_EXTENSIONS = /\.(aac|flac|m4a|mp3|oga|ogg|opus|wav|wave)$/i;

/** Why the room will not open a file, or `null` when it will. */
export function refuseFile(file: File): AudioFileError | null {
  const isAudio = file.type.startsWith('audio/') || (!file.type && AUDIO_EXTENSIONS.test(file.name));
  if (!isAudio) return 'unsupported';
  return file.size > AUDIO_LAB_MAX_FILE_BYTES ? 'too-large' : null;
}

/** File name as a title: without extension, and with spaces where it had underscores. */
export function titleOf(fileName: string): string {
  return fileName.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_+/g, ' ').trim() || fileName;
}

export interface LocalAudioUrl {
  objectUrl: string;
  safeMediaSrc: string;
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Temporary address of a local file. Throws, and releases it, if the browser returns anything but a blob address. */
export function createSafeLocalAudioUrl(file: Blob): LocalAudioUrl {
  const objectUrl = URL.createObjectURL(file);

  try {
    if (new URL(objectUrl).protocol !== 'blob:') {
      throw new Error('Unexpected local media URL protocol');
    }
    return {
      objectUrl,
      safeMediaSrc: escapeHtmlAttribute(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}
