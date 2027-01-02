import { toPng } from 'html-to-image';
import { fetchBase64Image } from '../../utils/imageLoader';

/** Width of the file. Enough for a full-width post on any phone. */
const EXPORT_WIDTH = 1080;

/**
 * Draws the poster into a PNG.
 *
 * A cover lives on another server, and one that forbids reading would spoil
 * the whole canvas. So every picture is read first: those that answer are
 * placed inside the file, and the rest stay out and leave the poster's colour.
 */
export async function posterToPng(poster: HTMLElement): Promise<string> {
  // Wait for the print-in, but not for a loading shimmer that never ends.
  await Promise.allSettled(
    (poster.getAnimations?.({ subtree: true }) ?? [])
      .filter(animation => Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)))
      .map(animation => animation.finished),
  );

  const images = [...poster.querySelectorAll('img')].map(image => ({ image, source: image.src }));
  const unreadable = new Set<Node>();

  try {
    await Promise.all(images.map(async ({ image, source }) => {
      const inlined = await fetchBase64Image(source);
      if (!inlined.startsWith('data:')) {
        unreadable.add(image);
        return;
      }
      image.src = inlined;
      await image.decode?.().catch(() => unreadable.add(image));
    }));

    return await toPng(poster, {
      pixelRatio: poster.offsetWidth > 0 ? EXPORT_WIDTH / poster.offsetWidth : 2,
      filter: node => !unreadable.has(node),
    });
  } finally {
    for (const { image, source } of images) image.src = source;
  }
}

export function downloadImage(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
}
