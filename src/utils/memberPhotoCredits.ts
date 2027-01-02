export interface MemberPhotoCredit {
  author: string;
  license: string;
  licenseUrl?: string | null;
  /** The Wikimedia Commons page where photo, author and licence can be checked. */
  source: string;
}

const COMMONS_ADDRESSES = [
  /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/,
  /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^/?#]+)/,
];

/** The name of a Wikimedia Commons file, as its page writes it, or null. */
export function commonsFileName(url: string): string | null {
  for (const address of COMMONS_ADDRESSES) {
    const file = address.exec(url)?.[1];
    if (file) return decodeURIComponent(file).normalize('NFC').replace(/_/g, ' ');
  }
  return null;
}

/** The page of a Wikimedia Commons file, which always names author and licence. */
export function commonsFilePage(url: string): string | null {
  const file = commonsFileName(url);
  return file && `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`;
}

/**
 * Author, licence and source of every member photo, by file name. Loaded on
 * request: the landing bundle is full, and most visits never open a credit.
 */
export async function loadMemberPhotoCredits(): Promise<Record<string, MemberPhotoCredit>> {
  const { files } = await import('../data/member_image_credits.json');
  return files;
}
