# Changelog

All notable Nova Music Lab changes are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and formal releases follow [Semantic Versioning](https://semver.org/).

No GitHub release or version tag existed before the v1 release foundation. Earlier waves are summarized as pre-release history rather than presented as published versions.

## [Unreleased]

### Added

- Added a **back to top** control to every room in English, Spanish and
  Hebrew. It appears after 280 px, sits above the phone dock and stays out of
  the tab order while hidden.
- Added the **On This Day · En un día como hoy** room to the Stories hub
  (`#/on-this-day`). It reads one calendar date across every observed year
  (observed plays, with years outside the archive omitted rather than shown
  as zero), the artists whose earliest counted play falls on that date
  (derived), and the curated repeat peaks that landed on it. Day stepping
  works from the keyboard, and copy ships in English, Spanish and Hebrew/RTL.
- Visitor imports now compute `artist_first_listens` (earliest local play day
  per exact artist name, top 1,500 by plays) in the browser. The flagship
  compiler strips the section unless `--include-first-listens` is passed, so
  the public bundle only gains these exact dates after a manifest review;
  until then the room renders first listens as unavailable.
- Recorded author, licence, source page and identity evidence for every
  band-member photo in `member_image_credits.json`. A test now fails when a
  member photo ships without them.
- Named the author and licence of each band-member photo, with a link to its
  source page, on the member card and in a list under the line-up in the Atlas
  and in Top. It opens with a tap or the keyboard, works in English, Spanish
  and Hebrew, and its data loads only when asked for.

### Fixed

- Corrected band-member portraits that showed a namesake or an object, such as
  a footballer, a 1726 church clock or the actor Jordan Fisher in place of
  Jordan Fish, and four that no longer load. Members without a verified open
  photo show their initials.
- The Atlas said "No free portrait on record" beside members who do have one.
  The note now appears only when there is no photo.
- Band members without an own photo no longer borrow an artist photo matched
  only by name. Cacophony, Christian Älvestam, Vixen, Young Money and Zeta show
  their initials.
- Removed birth dates and links that belonged to namesakes from the cards of
  Jordan Fish, Chris Roberts, Darren White and Jimmy Jay.
- Preserve keyboard focus and scroll position when a museum room finishes loading after a visitor dismisses the map. A 360 px browser test now delays the dashboard until Escape has returned focus to its trigger.

- Preserved audited release media across same-version documentation-only
  deployments while keeping the full media audit mandatory whenever the
  product version changes.

### Changed

- Dimmed the living background of the rooms in the dark theme, so the page
  reads as night again and the side menu keeps its contrast.
- The long introductions of the rooms now load with the rooms, in Spanish and
  English, so the cover downloads about 15 KB less. The texts are unchanged.

## [1.6.0] - 2026-08-09

Status: **deployed 2026-08-09**.

Title: **The Living Archive Finds Its Voice · El archivo vivo encuentra su voz**.

### Added

- Replayed the complete reviewed Spotify, Last.fm and YouTube archive through
  2026-08-06, preserving an explicit local-snapshot boundary instead of
  presenting the refresh as a live account connection.
- Added a complete lazy Atlas navigator for all **6,593 exact-name catalog
  entries**, with search, A–Z, archive listening rank, letter filters and
  incremental 24-card loading.
- Added a cover-led Obsessions spotlight, a visual loop grid and direct routes
  to the matching track or artist territory.
- Added a shared interpretive boundary for emotional and personality rooms:
  readings describe creative patterns in listening evidence and are never
  presented as clinical assessments or diagnoses.

### Changed

- Refreshed the released archive to **82,661 plays**, **20,908 tracks** and
  **6,593 exact artist-name catalog entries**. Dataset generation occurred at
  `2026-08-06T21:44:39.498Z`, or 2026-08-07 in the declared
  `Asia/Jerusalem` analysis timezone.
- Updated the reversible identity count to **182 known normalized-name variant
  groups** without deleting or silently merging historical entries.
- Updated genre coverage to **94.2%** of plays, detailed evidence for **457 / 6,593**
  entries and **1,648** unclassified entries. Assertions remain distinct:
  **85 accepted**, **1,203 candidate** and **2 rejected and hidden**.
- Made Data Quality and Genre Lab derive catalog counts from the reviewed
  manifest or active archive rather than release-specific UI literals.
- Kept **Unclassified** as its own visible genre row and changed the former
  generic `Other` label into a localized count of smaller known families. The
  complete genre view shows all 36 rows without a synthetic `Other` genre.
- Reframed the first visit around two clear paths: explore Kevin Cusnir /
  Lirioth Teltanion's real public archive or build a private local museum from
  supported listening-history exports rather than MP3 files.
- Rewrote artist introductions to lead with a readable human story before
  identifiers, provenance and detailed genre evidence.
- Expanded the exact track-art map to **170 entries**, covering **50 / 50**
  bundled obsession moments. The Atlas media stage now consults the lazy
  primary-portrait index before its deterministic generated fallback; **5,691
  / 6,593** catalog rows currently match that index by normalized exact name.
- Connected social-preview metrics to the same share-metrics and public-manifest
  contracts used by the application, with a drift check for the editable SVG.
- Kept enrichment dated **2026-07-29** and Recent Pulse dated **2026-07-02**;
  neither date is overstated as part of the August listening refresh.

### Verification status

- A clean Node `22.13.0` `npm ci` installed 255 packages with zero known
  vulnerabilities. Strict data, genre, identity, media-link, knowledge,
  privacy, PWA, share and bundle-budget checks passed on the integrated release source.
- One uninterrupted `npm run verify:release` run passes: 132 test files pass
  with 1 intentional private-fixture skip, 803 tests pass with 1 intentional
  skip, and all strict data/privacy/build-budget gates are green. Playwright
  passes 18/18 desktop/mobile journeys with one worker.
- All nine release assets were regenerated from committed product source,
  passed the release-media audit and received desktop/mobile EN/ES/HE visual
  review.
- Pull request [#38](https://github.com/LiriothTeltanion/NovaMusicLab/pull/38)
  passed the protected checks and merged the reviewed source. Workflow run
  [`31319814024`](https://github.com/LiriothTeltanion/NovaMusicLab/actions/runs/31319814024)
  verified, deployed and smoke-tested commit
  `e0d49d2940343fe2ebd7cfb4eee4cbd4d8d39cae`.
- Annotated tag `v1.6.0` and the
  [GitHub Release](https://github.com/LiriothTeltanion/NovaMusicLab/releases/tag/v1.6.0)
  resolve to that same product commit.

### Known limitations

- This is still a historical, browser-local snapshot with no backend, account,
  OAuth or automatic Spotify/Last.fm synchronization.
- Screenshots, animated tour and raster social preview are immutable,
  source-fingerprinted evidence for the deployed release.
- DAW, FL Studio, MIDI, Tauri and desktop packaging remain outside this release.

## [1.5.0] - 2026-08-01

Status: **deployed 2026-08-01**.

Title: **The Living Archive Gets a Face · El archivo vivo cobra rostro**.

### Added

- A shared snapshot-freshness contract separating the observed-through date,
  dataset generation, enrichment generation and Recent Pulse synchronization;
  the public flagship explicitly declares that it has no live connection.
- Archive-expansion budgets for compressed size, entry count, individual
  entries, total expanded bytes and compression ratio, with recoverable
  English, Spanish and Hebrew guidance.
- Browser-storage safety wrappers that keep language and theme usable when
  `localStorage` is blocked.
- A trilingual skip link, clearer route headings and deterministic browser-test
  worker limits.

### Changed

- Reframed 6,413 as **catalog rows**, not unique people or canonical artists;
  181 known normalized-name variant groups remain documented without a
  destructive merge.
- Separated play-weighted analytical-family coverage (**94.1%**) from detailed
  genre evidence (**453 / 6,413 rows**) and open classification work (**1,662
  rows**). The evidence layer records 85 accepted, 1,170 candidate and 2
  rejected assertions.
- Described `observed` as an automatic observed classification and `Other` as
  grouped smaller known families instead of treating either as missing data.
- Made Recent Pulse disclose its 2026-07-02 synchronization date and route its
  refresh action to the local Upload journey.
- Gave the Hero wordmark one exact accessible name, `NOVA MUSIC LAB`, while
  retaining its decorative visual echoes.
- Updated release imagery to include Spanish mobile Home, mobile Genres,
  Hebrew RTL daylight evidence and a short Home → Atlas → Genres tour.

### Fixed

- Rejected invalid Deezer artist-image placeholders with empty artist paths or
  the empty-content hash: **53** invalid patterns were removed and **5,321**
  usable image keys remain, with deterministic fallbacks for affected artists.
- Prevented unsupported ZIP entries from being expanded, rejected flattened
  duplicate names and bounded concurrent text reads and cancellation cleanup.
- Repaired the 360/390-pixel Genres deep link, chart sizing and horizontal
  overflow behavior.
- Corrected Hebrew counter direction, decorative avatar semantics, translated
  expedition copy and visible clipping in key mobile paths.
- Prevented Share & Feedback from generating a localhost invitation URL.
- Removed the conflicting iframe fullscreen permission declaration.
- Stabilized the 365-cell heatmap keyboard regression without weakening its
  semantics or increasing the test timeout.

### Verification status

- The frozen product source passes `npm run verify` on Node `22.13.0`: 118 test
  files pass and 1 private-fixture file is intentionally skipped; 710 tests
  pass and 1 private-fixture test is intentionally skipped. Lint, strict data,
  genre, identity, media-link, artist-knowledge, privacy, PWA, TypeScript,
  production build and every configured bundle budget are green.
- Playwright passes 18/18 Chromium journeys with one worker. The explicit
  public-bundle privacy audit passes across 27 public JSON payloads and 445
  repository text files; `npm audit` reports zero known vulnerabilities and
  `git diff --check` passes.
- The post-capture `npm run verify:release` gate passes in one complete run,
  including 9/9 source-fingerprinted release assets. A second post-capture
  Playwright pass is green at 18/18.
- Pull request [#27](https://github.com/LiriothTeltanion/NovaMusicLab/pull/27)
  passed Verify, browser/accessibility, Dependency Review and CodeQL before
  Kevin's explicit approval and squash merge.
- Workflow run
  [`30693829107`](https://github.com/LiriothTeltanion/NovaMusicLab/actions/runs/30693829107)
  verified, deployed and smoke-tested initial release commit
  `0e00227cb03d3bb2cbc1c3eead4ed3a5e6603b7d`. The live `build-meta.json` and
  release-profile manifest agreed on version `1.5.0`, deployed status and date
  2026-08-01.
- `v1.4.0` — deployed 2026-07-29 — was superseded by `v1.5.0` on 2026-08-01.

### Known limitations

- The flagship remains a historical snapshot observed through 2026-07-03,
  generated 2026-07-14, with Recent Pulse synchronized 2026-07-02. It is not a
  live Spotify, Last.fm or MusicBee connection.
- No DAW, FL Studio, MIDI, Tauri, desktop package, backend, account, OAuth or
  automatic synchronization is included.
- The complete alias migration and long-tail reviewed genre expansion remain
  reversible future work.

## [1.4.0] - 2026-07-29

Status: **deployed 2026-07-29**.

### Added

- Guest Museum entry with an optional sanitized browser-local display name;
  the label is explicitly not an account, password or globally reserved
  username.
- Automatic private comparison between a visitor archive and Kevin's public
  flagship, with archive-wide artist catalogs when available and an honest
  partial-scope notice for older datasets.
- A versioned genre ontology with 2,257 terms and an evidence artifact covering
  453 of 6,413 artist-name catalog entries through accepted, candidate and rejected
  assertions.
- Source-aware genre and subgenre profiles in Living Artist Atlas, with
  documented facts, suggestions and honest research gaps kept separate from
  heuristic emotional readings.
- A human-readable “The story of Nova” Hero section with exact version dates
  and publication states.
- A Guest Museum product contract and a more specific optional Supabase
  control-plane plan for anonymous identity, later Google linking and bounded
  safe snapshots; no backend dependency or cloud sync is active.
- Versioned release-media generation and audit contracts for screenshots, GIF,
  static reduced-motion alternatives, social preview and profile-repository
  synchronization.

### Changed

- Moved the five hubs into the main NOVA MUSIC LAB title bar and consolidated
  depth, room map, archive/version disclosure and expandable search into one
  sticky expedition console.
- Replaced the duplicate content rail and mobile dock with the same accessible
  room navigator at every breakpoint.
- Made the visitor-to-flagship comparison load the public 6,413-row artist-name catalog
  only when needed instead of pulling it into the entry bundle.
- Preserved the Living Constellation from the private `1.3.0` checkpoint while
  integrating that work into the deployed `1.4.0` release.

### Fixed

- Normalized artist identities case-, accent- and punctuation-insensitively
  before merging genre evidence or museum comparisons.
- Prevented rejected genre assertions from returning through merged artist
  identities.
- Stopped the museum comparator from describing a top-list-only percentage as
  a complete archive comparison.

### Verified

- `npm run verify` passes locally on 2026-07-29: 112 test files, 648 tests,
  TypeScript production build and every configured data, genre, identity,
  media-link, knowledge, privacy, PWA, release-media and bundle-budget gate.
- Playwright passes 18/18 desktop/mobile scenarios, including first entry,
  compact navigation, Guest Museum import/save/restore/compare, Atlas deep
  links, Spanish Guest entry, Hebrew RTL, daylight theme, axe WCAG A/AA and
  overflow checks.
- Genre audit passes with 2,257 terms, 1,257 assertions, 80,550 reconciled
  plays and explicit unresolved coverage.
- Nine versioned release visuals were regenerated and reviewed locally,
  including desktop/mobile Hero, Genres, Living Artist Atlas, Guest Museum,
  Hebrew RTL, the five-frame tour, reduced-motion fallback and social preview.
- Public-bundle privacy passes across 24 public JSON payloads and 1,797
  repository text files; `git diff --check` passes.
- Pull request [#22](https://github.com/LiriothTeltanion/NovaMusicLab/pull/22)
  promoted the candidate to `main`; workflow run
  [`30459224429`](https://github.com/LiriothTeltanion/NovaMusicLab/actions/runs/30459224429)
  verified, deployed and smoke-tested commit
  `0e6c1e3cbd667dddd78053c7e824b14c030e821b`.
- For the initial `v1.4.0` deployment, the live `build-meta.json` and
  release-profile manifest independently agreed on deployed status, commit
  `0e6c1e3cbd667dddd78053c7e824b14c030e821b` and date 2026-07-29.

### Known limitations

- No Google, Supabase, Spotify OAuth or live Last.fm connector is deployed;
  Guest Museum names remain browser-local labels rather than accounts.
- Raw visitor files remain local, and 5,960 long-tail artist rows remain
  intentionally unclassified pending trustworthy genre evidence.
- The separate GitHub profile repository is synchronized through a
  post-deployment handoff and is not part of the application artifact.

## [1.3.0] - 2026-07-29

Status: **private checkpoint; never published or deployed; superseded by
`1.4.0` — deployed 2026-07-29**.

### Added

- Living Constellation hero with a deterministic daily set of four
  Wikimedia-hosted artist portraits, direct Living Artist Atlas navigation and
  EN/ES/HE curiosity copy.
- Proposed optional-cloud-control-plane ADR and threat-model boundary.
- Browser regression coverage for the sticky museum map and Hero-to-Atlas
  artist deep links.

### Changed

- Rebuilt the NOVA MUSIC LAB wordmark as a more distinctive editorial
  signature while preserving LTR brand isolation in Hebrew.
- Made Living Artist Atlas honor and update the selected artist in shareable
  deep-link state.

### Fixed

- Synchronized artist-knowledge companion metadata with the canonical manifest.
- Restricted the public Hero portrait pool to the rights-eligible primary
  Wikimedia images derived from the canonical manifest.
- Made candidate screenshot capture wait for a ready central portrait with a
  bounded fallback.

### Verified

- The private checkpoint passed its recorded local verification and browser
  matrix before being retained as a Git checkpoint.
- It was not tagged, released or served from GitHub Pages.

## [1.2.0] - 2026-07-29

Status: **deployed 2026-07-29**.

### Added

- Five durable museum hubs: Home, Pulse, Atlas, Stories and Data Lab.
- Guided, Explore and Deep Dive presentation depths that never hide rooms or change a shared URL.
- Local Share & Feedback room with Web Share, clipboard and WhatsApp drafts plus a musician-friendly feedback composer.
- Local Audio Lab foundation with a 100 MB safety boundary, temporary preview URLs and explicit `Not run` analysis slots.
- Playwright desktop/mobile smoke coverage and automated axe WCAG A/AA checks.
- Versioned social preview with verified play, track and artist counts.
- Quiet semantic Web Audio cues with a persistent Subtle/Off control and no external audio asset.
- Shared accessible provider icons across Current Pulse, Spotify/Last.fm comparison and the legal media portal.
- Source Observatory with explicit Last.fm, Spotify, YouTube, Apple Music and ListenBrainz presence, raw-event share and capability states.
- A reusable seven-second remote-image timeout for portraits, covers, Current Pulse and the Living Artist Atlas.
- Background MusicBee XML parsing with cancellation, a bounded non-DOM plist reader and the existing paths/IDs allowlist.
- An optional account-free weekly pulse contract for saved official Last.fm API or user-provided export summaries; it accepts no profile handle, URL, artwork or raw events.

### Changed

- Simplified first entry by defaulting new visitors to Explore while keeping Guided explanations and direct room links free of onboarding overlays.
- Reorganized the sidebar and previous/next route around the active hub while Nova Command retains access to every room.
- Reframed the Emotional Map with observed, inferred, interpretive and not-measured evidence layers; removed synthetic confidence percentages from the UI.
- Updated PostCSS to a non-vulnerable release and added browser QA as a Pages deployment gate.
- Right-sized remote artist and cover images, stabilized compact portraits, delayed the offline knowledge bootstrap and reserved the heavier global backdrop for Expressive motion.
- Added low-opacity artist and cover atmospheres to the Control Room and Obsessions without duplicating every obsession image surface.
- Moved annual-summary and time-capsule visuals before methodology, compacted the historical artist dossier at large widths and reduced duplicated desktop room navigation.
- Clarified the social preview as `FILES STAY LOCAL` while preserving the documented local-first network boundary for remote fonts and media.

### Fixed

- Prevented cached portraits and covers from returning to an invisible loading state after their load event.
- Limited Wikimedia thumbnails to verified sizes, added compact Cover Art Archive variants and retained original-URL fallbacks.
- Made track artwork coverage deterministic instead of depending on whether the album room had already been opened.
- Advanced stalled remote images through optimized URL, original URL, reviewed gallery or deterministic local fallback instead of leaving permanent loading surfaces.
- Prevented an `Unclassified` genre bucket from being presented as the museum's dominant musical language.
- Extended the public privacy gate to reject embedded Last.fm account profile URLs in both public JSON and repository text.
- Restricted remote-image optimizations to parsed, explicitly trusted provider hostnames instead of matching domain-like substrings.
- Validated and attribute-escaped temporary Audio Lab blob URLs, and completed attribute-context escaping in the local media-progress report.

### Verified

- `npm run verify` passed locally and in CI on 2026-07-29: 103 test files, 599 tests, TypeScript production build and every data, identity, media-link, knowledge, public-privacy, PWA and bundle-budget gate.
- Playwright passed 8/8 desktop/mobile scenarios with EN/ES/HE coverage, Hebrew RTL, light/dark surfaces, axe WCAG A/AA checks and horizontal-overflow guards.
- Dependency review and CodeQL passed after hostname validation, local blob-URL validation and context-complete HTML attribute escaping.
- GitHub Pages workflow run `30432979601` deployed and smoke-tested application commit `ba3ff6d7c1b2debb0af5985d34f5bb8fdda2a27e`; the public `build-meta.json` matched that commit and product `1.2.0`.

## [1.1.0] - 2026-07-26

Status: **deployed**.

### Added

- Expedition Console with persistent Quick Tour, Full Museum and Lab Tools journeys across sidebar, room rail, mobile navigation and previous/next sequencing.
- Active archive capsule showing the real exhibition mode, source, dataset date, public/local privacy boundary and browser persistence state.
- Keyboard-accessible Nova Command palette with `Ctrl/Cmd+K` room search and journey switching.
- Living Artist Atlas with searchable territories, progressive galleries, archive-ranked tracks and albums, offline discography, official links and honest deterministic visual fallbacks.
- Opt-in Spotify/YouTube media portal and on-demand artist evidence panel for source confidence, attribution, licensing and review status.
- Explicit external-identity policy and audit for transliterations, historical renames and rejected third-party matches.

### Changed

- Promoted the artist room into a cinematic evidence-led Atlas while retaining the imagined generative identity as a clearly labelled second chapter.
- Extended museum headers with compact and cinematic modes while preserving EN/ES/HE, RTL, theme and reduced-motion behavior.
- Advanced the product from `1.0.0` — published 2026-07-16 and now superseded — to `1.1.0` — deployed 2026-07-26 — while retaining IndexedDB schema v4.

### Fixed

- Replaced the incorrect `nightlife` MusicBrainz match with a curated, source-linked offline profile and blocked the rejected identity from future audits.
- Made targeted artist-knowledge merges preserve the existing catalog order and replace records in place.
- Reset remote artist-image fallback state when the active artist changes and suppress referrer data on artist, gallery, cover and Atlas images.
- Distinguished the reviewed public flagship bundle from local-only visitor data in the archive capsule.
- Prevented the Atlas ambient layer from creating mobile page overflow and kept the sticky sidebar below the Expedition Console.
- Kept compact journey names visible on mobile, replaced invalid button content with phrasing-safe archive details and prevented transitional `Rank #0` output.

### Verified

- 87 test files and 487 tests pass with lint, TypeScript, production build, strict data, artist identity, media-link, artist-knowledge, public-privacy, PWA and bundle-budget gates.
- Browser acceptance passes at 390, 430, 768 and 1440 pixels in light and dark themes across English, Spanish and Hebrew RTL, with zero console errors.
- Identity coverage contains 10 governed names, two declared relationship groups and one rejected external match; the public artist catalog contains 100 artists and 295 visual assets, with 171 assets honestly retained in license review.

## [1.0.0] - 2026-07-16

Status: **published; superseded**.

### Released

- Promoted the accepted Living Sonic Cartography candidate to the first stable Nova Music Lab release.
- Published the protected `main` artifact only after EN/ES/HE, RTL, responsive, reduced-motion, persistence, privacy and live Pages acceptance.
- Preserved `v1.0.0-rc.1` — published 2026-07-16 and now superseded — as the immutable release-candidate checkpoint.

### Verified

- 83 test files and 467 tests pass alongside TypeScript, strict data/media/artist-knowledge/privacy/PWA audits and bundle budgets.
- GitHub CodeQL reports zero open alerts; secret scanning, push protection, Dependabot security updates and private vulnerability reporting are enabled.
- The deployed `build-meta.json` proves the exact release commit and package version served by GitHub Pages.

## [1.0.0-rc.1] - 2026-07-16

Status: **published; superseded**.

### Added

- Evidence-first v1 documentation architecture and durable release guide.
- Public flagship dataset manifest and privacy audit.
- Unified verified-artifact GitHub Pages pipeline with a post-deployment smoke test.
- CodeQL, dependency review, Dependabot, issue forms, pull-request checklist and CODEOWNERS.
- Canonical, Open Graph, Twitter and structured application metadata.
- Dexie-backed IndexedDB schema v4 for museums, imports, listening events, entities, reversible deduplication, issues, capabilities, aggregates, insights, snapshots, settings, artist knowledge and visual assets while retaining the legacy aggregate store.
- Deterministic artist-knowledge manifest with provenance, external ids, source fingerprints, artwork attribution/license state, focal points and cache/privacy policy.
- Living Sonic Cartography visual registry, responsive room identities, Nova orbit/waveform icon family, and a repository-tracked 1280×640 social preview.
- Expressive, Calm and Static atmosphere controls with a Calm default and system reduced-motion override.
- Typed, explicit IndexedDB save/load/clear outcomes and compatibility wrappers for existing callers.
- Declarative identity rules for ambiguous artist galleries, including exact reviewed provider-asset tokens and generator enforcement.
- A PWA contract audit covering manifest paths, installability, scoped shell fallback and isolated cache cleanup.

### Changed

- Corrected all public Pages references to `liriothteltanion.github.io/NovaMusicLab`.
- Rebuilt the README around the flagship/visitor boundary, privacy truth and v1 journey.
- Made creator CV links opt-in HTTPS destinations so absent private PDFs cannot break CI or the public interface.
- Replaced agent-specific handoff history with focused architecture, data and operations documentation.
- Deferred local database bootstrap until load/idle and split the large artist manifest behind a fingerprint check so unchanged catalogs are not downloaded again.
- Stamped Pages artifacts with their source commit and package version; the live smoke test now verifies that exact identity.
- Made sandbox assistant, emotional-map and genre workflows derive from the active archive instead of leaking fixed flagship/demo examples.
- Kept Gemini credentials only in page memory, with no `localStorage` or `sessionStorage` persistence and an explicit forget control.
- Reclassified remote artist artwork by its real browser-loaded cache and privacy behavior instead of implying visitor opt-in.

### Security

- Public bundle checks now reject undeclared sections and raw identity/network fields.
- Public platform telemetry is now reduced to reviewed device families; raw models, OS versions, user-agent signatures and device-like identifiers are rejected by the release audit.
- Pull requests and issues explicitly prohibit raw listening exports, API keys and private CV files.
- GitHub Actions are pinned to reviewed release commits and use job-scoped minimal permissions.
- Maintenance fetchers no longer publish a personal email address in their request user agent.
- External artist links now require credential-free HTTPS URLs and classify providers only by exact hosts or real subdomains.
- YouTube Takeout HTML entities are decoded exactly once, preventing double-unescape ambiguity.
- The local compiler no longer embeds a personalized Last.fm export filename; it uses explicit configuration or safe single-file discovery, and the privacy gate scans repository text as well as public JSON.

### Fixed

- Local schema-v4 bootstrap failures now emit one actionable console warning instead of disappearing in a silent promise rejection.
- Interactive canvas blobs preserve their relative geometry across viewport resizes.
- New `main` pushes cancel stale verification/deployment runs, preventing an older artifact from superseding the latest Pages build.
- Responsive icon, light-theme, RTL, focus and reduced-motion inconsistencies across the museum shell and chapter visuals.
- Removed 20 demonstrably unrelated artist-gallery rows and regenerated the 100-artist knowledge manifest with 295 provenance-aware visual assets.
- Serialized dataset save/load/clear lifecycles so rapid operations converge in invocation order instead of racing IndexedDB state.
- Locked import, backup restore and destructive clear as one awaited lifecycle so a slow parse/save cannot resurrect a cleared archive or be overtaken by a second drop.
- Added a durable cross-tab mutation epoch so a stale import cannot recreate an archive after a newer clear or overwrite a newer import from another tab.
- Clear now requires an accessible localized confirmation naming the exact saved archive and timestamp before deletion.
- Corrupt backup-like files now fail honestly or yield to valid files in mixed imports instead of entering a false backup path.
- Portable backup and IndexedDB restoration now validate every optional dataset section before it can reach a museum room.
- Visitor archives no longer receive flagship-era, inner-world or recent-pulse narratives when their dates happen to overlap the demo archive.
- Visitor cultural maps no longer infer listener roots, language or scene identity from an artist's origin country.
- Empty archives now show localized unavailable states instead of inventing a timeline, genre or peak year; mobile still exposes whether the archive is saved locally or tab-only.
- Static mode and operating-system reduced-motion now stop continuous timers/RAF loops and skip decorative hero canvas generation.
- Service-worker activation only retires Nova Music Lab caches, preserving other GitHub Pages applications on the shared origin.

## Pre-release history

### 2026-07-14 — Multilingual museum and genre lab

- Completed the Hebrew/RTL experience alongside English and Spanish.
- Expanded evidence-first charts, shareable deep links and genre tooling.
- Introduced the strict media-link audit and strengthened bundle budgets.

### 2026-07-10 — Honest-data reconciliation

- Recompiled the flagship archive with source-aware Spotify thresholds and cross-source deduplication.
- Corrected UTC parsing, identity normalization and long-tail enrichment behavior.
- Reconciled globe, generative avatar, uploader-console and hero work.

### 2026-07-07 — Museum expansion

- Added optional Gemini assistance, additional visualizations and cross-room navigation.
- Expanded artist galleries, member enrichment and verified media profiles.
- Added Apple Music and ListenBrainz import support, the museum comparator, IndexedDB persistence, PWA behavior and portable exports across the surrounding waves.
