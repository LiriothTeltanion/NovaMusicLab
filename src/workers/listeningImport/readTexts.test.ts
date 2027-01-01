import { describe, expect, it } from 'vitest';
import { readTextsInChunks } from './readTexts';

async function readAsBrowser(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('unreadable'));
    reader.readAsText(file);
  });
}

describe('chunked text reader', () => {
  it('decodes characters that straddle two chunks like FileReader does', async () => {
    // Three bytes per character, so a 1 MB chunk always ends inside one.
    const text = `a${'א״‏'.repeat(260_000)}`;
    const file = new File([text], 'long.csv');
    const steps: Array<[number, number]> = [];
    const [read] = await readTextsInChunks([file], (bytes, done) => steps.push([bytes, done]));
    expect(read === text).toBe(true);
    expect(steps.length).toBeGreaterThan(2);
    expect(steps[steps.length - 1]).toEqual([file.size, 1]);
  });

  it('follows the byte order mark', async () => {
    const utf16 = (text: string, littleEndian: boolean) => {
      const view = new DataView(new ArrayBuffer(2 + text.length * 2));
      view.setUint16(0, 0xfeff, littleEndian);
      for (let index = 0; index < text.length; index += 1) {
        view.setUint16(2 + index * 2, text.charCodeAt(index), littleEndian);
      }
      return view.buffer;
    };
    const files = [
      new File(['\uFEFFartist,album'], 'utf8.csv'),
      new File([utf16('artist,אלבום', true)], 'le.csv'),
      new File([utf16('artist,אלבום', false)], 'be.csv'),
      new File([], 'empty.csv'),
    ];
    const texts = await readTextsInChunks(files, () => {});
    expect(texts).toEqual(['artist,album', 'artist,אלבום', 'artist,אלבום', '']);
    expect(await readAsBrowser(files[0])).toBe(texts[0]);
  });

  it('names the file that could not be read', async () => {
    const file = new File(['abc'], 'gone.json');
    Object.defineProperty(file, 'slice', { value: () => ({ arrayBuffer: () => Promise.reject(new Error('gone')) }) });
    await expect(readTextsInChunks([file], () => {})).rejects.toMatchObject({ code: 'READ_FAILED', message: 'gone.json' });
  });
});
