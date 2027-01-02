# Third-Party Notices

Nova Music Lab combines original application code and curated project content with third-party libraries, fonts, structured metadata, artwork links and optional external services. Each third-party component remains subject to its own license and terms.

This file is an attribution and boundary guide, not a replacement for the license text distributed by each dependency.

## Runtime and build libraries

The package lock is the authoritative dependency inventory. Principal packages include:

- [React](https://react.dev/) and React DOM;
- [Vite](https://vite.dev/);
- [TypeScript](https://www.typescriptlang.org/);
- [Tailwind CSS](https://tailwindcss.com/);
- [Framer Motion](https://motion.dev/);
- [Recharts](https://recharts.org/);
- [Lucide](https://lucide.dev/);
- [Vitest](https://vitest.dev/) and Testing Library;
- [Playwright](https://playwright.dev/) and [axe-core](https://github.com/dequelabs/axe-core) for browser and accessibility checks;
- [`gifenc`](https://github.com/mattdesl/gifenc) for deterministic release-tour encoding;
- `canvas-confetti` and `html-to-image`.

Consult `package-lock.json` and the installed package license files for exact versions and license texts.

## Fonts

Archivo, Inter, Space Grotesk and Noto Sans Hebrew are served from `public/fonts/` as WOFF2 subsets. Each family is licensed under the [SIL Open Font License 1.1](https://openfontlicense.org/). Visitors no longer contact Google Fonts.

## Structured music metadata

Development-time enrichment may use public structured information from services such as MusicBrainz, Wikidata and Deezer. Their respective data licenses, attribution requirements and platform terms apply. Nova Music Lab stores compact source-aware facts and writes original project prose rather than bundling copied biographies.

## Artwork and media

Curated artwork URLs may point to Wikimedia Commons, Cover Art Archive, Apple/iTunes artwork, Spotify CDN, Deezer CDN or other documented public sources. Copyright and reuse rights belong to the original rightsholders; inclusion or linking does not transfer those rights. Deezer artist-image URLs are treated as remote presentation references, validated to reject known empty-placeholder patterns and never described as locally owned artwork.

YouTube, Spotify, Wikipedia and official artist links are external destinations. Their platform terms and privacy policies apply when a visitor opens an embed or link.

## Optional Gemini integration

The Gemini assistant is opt-in and uses a visitor-supplied API key. Google API terms and privacy policies apply to those requests.

## Project content and licensing status

The repository contains original Nova Music Lab interface code, design, generated art, curated narratives and an intentionally published flagship aggregate dataset. These are deliberately **not** all covered by the same terms:

- **Software** — MIT, see [`LICENSE`](./LICENSE).
- **Flagship dataset, generated visuals, narrative copy and brand** — reserved, see [`DATA_LICENSE.md`](./DATA_LICENSE.md). The dataset is one person's listening history published for demonstration and verification, not for redistribution.
- **Third-party artwork** — linked as remote presentation references and never claimed as locally owned; compact, source-aware metadata may be bundled under its applicable terms. Rights stay with the original holders, as described above.

Each stable release must continue to document separate treatment where appropriate for software code, original creative content, public datasets and third-party media.

## Cover photographs

The 19 local thumbnail files in [src/assets/portraits](./src/assets/portraits) are unchanged Wikimedia Commons images. Two resolutions are provided for Bring Me the Horizon. The images are clipped only in the browser. The [credit page](./public/portrait-credits.html) lists the creator, original and license for each photograph. These files do not inherit the software license.

Content-hashed local URLs are used for exact matches in the existing public portrait catalog. The existing remote image remains a fallback. This does not enable downloads for unknown members, proxy external assets, or add third-party origins. The service worker can retain local thumbnails after a visit; previously unseen photos may still require a connection.
