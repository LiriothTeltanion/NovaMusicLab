import memberImages from '../data/member_images.json';
import memberEnrichment from '../data/member_enrichment.json';

const IMAGES = memberImages as Record<string, string>;
const ENRICHMENT = memberEnrichment as Record<string, { photo?: string | null }>;

/**
 * The checked photo of a band member, or undefined. Every one of them has an
 * identity and a credit in member_image_credits.json, and a test enforces it.
 */
export function memberPhotoUrl(name: string): string | undefined {
  // JSON keys are NFC; a macOS export can write the same name as NFD.
  const key = name.normalize('NFC').trim().toLowerCase();
  const metadata = Object.hasOwn(ENRICHMENT, key) ? ENRICHMENT[key] : undefined;
  return metadata?.photo || (Object.hasOwn(IMAGES, key) ? IMAGES[key] : undefined);
}
