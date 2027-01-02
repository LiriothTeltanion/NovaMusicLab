<div align="center">

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/nova-music-lab-banner.svg">
  <img src="./assets/readme/nova-music-lab-banner-animated.svg" width="100%" alt="Nova Music Lab — Living Sonic Cartography: your listening history as a living, evidence-linked digital museum. Local-first, artist intelligence, generative identity, in English, Spanish and Hebrew.">
</picture><br>
  <strong>Nova Music Lab · A browser museum drawn from Kevin Cusnir’s listening history.</strong><br>
  <sub>Animated evolution of the original Living Sonic Cartography banner (pure SVG/SMIL, no JavaScript); reduced-motion readers get the static original.</sub>

<br>

[![CI](https://img.shields.io/github/actions/workflow/status/LiriothTeltanion/NovaMusicLab/quality-and-pages.yml?branch=main&label=CI&logo=githubactions&logoColor=white)](https://github.com/LiriothTeltanion/NovaMusicLab/actions/workflows/quality-and-pages.yml)
[![Live](https://img.shields.io/badge/live-open%20the%20museum-0e7490?logo=googlechrome&logoColor=white)](https://liriothteltanion.github.io/NovaMusicLab/)
[![Latest release](https://img.shields.io/github/v/release/LiriothTeltanion/NovaMusicLab?label=release&logo=github&color=2563eb)](https://github.com/LiriothTeltanion/NovaMusicLab/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?logo=opensourceinitiative&logoColor=white)](LICENSE)
[![Repository size](https://img.shields.io/github/repo-size/LiriothTeltanion/NovaMusicLab?label=repo%20size&logo=github&color=7c3aed)](https://github.com/LiriothTeltanion/NovaMusicLab)
[![Last commit](https://img.shields.io/github/last-commit/LiriothTeltanion/NovaMusicLab?logo=git&logoColor=white&color=ea580c)](https://github.com/LiriothTeltanion/NovaMusicLab/commits/main)

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white)
![Languages](https://img.shields.io/badge/languages-EN%20%C2%B7%20ES%20%C2%B7%20HE-be185d?logo=googletranslate&logoColor=white)

### Kevin / Lirioth's listening history — and a private museum you can build from yours 🎧

Explore Kevin Cusnir / Lirioth Teltanion's real public listening archive, or import a Spotify, Last.fm, Apple Music, ListenBrainz or YouTube history and optionally attach a private MusicBee library snapshot. Nova Music Lab processes selected exports in the browser and turns supported evidence into timelines, artists, genres, obsessions, cultural journeys and transparent interpretive readings. Those emotional and personality readings are creative reflection tools, not clinical assessments or diagnoses.

[Explore the live flagship](https://liriothteltanion.github.io/NovaMusicLab/) ·
[Read the architecture](./docs/architecture/OVERVIEW.md) ·
[Follow the product roadmap](./ROADMAP.md)

<a href="https://liriothteltanion.github.io/NovaMusicLab/"><img src="./assets/releases/v1.6.0/home-desktop-en-cyber.jpg" width="100%" alt="Nova Music Lab v1.6.0 home on desktop: the unified wordmark over the living artist constellation — click to enter the live museum"></a>
<br><strong>Step inside:</strong> the v1.6.0 flagship home, captured from the frozen release source. One click enters the live museum; no account, and your own archive never leaves your device.

</div>

---

## At a glance

| | |
|---|---|
| **What it is** | A web museum built from a listening history. Visit mine, or import your own files and keep them in your browser. |
| **Try it** | [Open the museum](https://liriothteltanion.github.io/NovaMusicLab/). It needs no account. |
| **My part** | Product design, React app, import parsers, charts, artwork system, three languages, tests and deployment. |
| **Built with** | React 19, TypeScript, Vite, IndexedDB with Dexie, Recharts, Vitest and Playwright. |
| **Checks** | More than 800 unit tests, browser journeys, data and privacy audits, and bundle budgets in GitHub Actions. |
| **Limits** | Each service exports different fields, so some rooms stay closed for some files. Mood and personality texts are creative readings, not diagnoses. |

## ⚡ Try it in 30 seconds

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/first-spin-material-ii-still.svg">
  <img src="./assets/readme/studio/first-spin-material-ii.svg" width="100%" alt="First spin. A cyan-label vinyl record with individual grooves turns underneath a metallic tonearm.">
</picture>
<br><sub>Material Studio II · 2027-01-02 · original artwork retained below</sub><br>
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/first-spin-still.svg">
  <img src="./assets/readme/studio/first-spin.svg" width="100%" alt="First spin. A turntable stylus traces the grooves of a cyan-label record.">
</picture>
<br><sub>Edition I · 2027-01-02 · visible historical artwork</sub>

1. Open the [live flagship](https://liriothteltanion.github.io/NovaMusicLab/) and enter the museum.
2. Start in **Explore**, the visual default; switch to **Guided** whenever you want simpler language and essential context.
3. Open **Artists** to browse the complete Atlas by listens, A–Z, letter or search.
4. Switch to **Deep Dive** when you want methodology and provenance.

No account is required for the public exhibition or local archive import.

### One tap back to the top

Open the [Dashboard](https://liriothteltanion.github.io/NovaMusicLab/#/dashboard) and scroll down to the listening totals. The **↑** button sits just above the phone’s room controls. Tap it to return to the start of the room, or press **Enter** when it has keyboard focus.

<p align="center">
  <a href="./assets/readme/dashboard-return-en.jpg"><img src="./assets/readme/dashboard-return-en.jpg" width="39%" alt="English Dashboard in the Cyber theme. The focused up arrow sits on the right above the room controls."></a>
  <a href="./assets/readme/dashboard-return-he.jpg"><img src="./assets/readme/dashboard-return-he.jpg" width="39%" alt="Hebrew Dashboard in the Daylight theme. The same up arrow moves to the left for right-to-left reading."></a>
</p>

The arrow stays on the right in English and Spanish and moves to the left in Hebrew. It joins the tab order only after you scroll past 280 pixels. If your device requests reduced motion, the return skips the smooth scroll.

<sub>Public Dashboard at 390 × 844 pixels, captured on 27 December 2026 from <a href="https://github.com/LiriothTeltanion/NovaMusicLab/commit/451eeb783b41c61545f2a7a76f454b841402340c">build 451eeb7</a>. Select either image for the full view.</sub>

---

## 🖼️ v1.6.0 release visuals — source-fingerprinted

These nine captures were regenerated from the frozen `1.6.0` product source
on **2026-08-09**, passed the release-media hash/dimension audit and received a
desktop/mobile EN/ES/HE visual review. The manifest binds them to the committed
product source; they are immutable visual evidence for the deployed release. The live
[`build-meta.json`](https://liriothteltanion.github.io/NovaMusicLab/build-meta.json)
remains the authoritative identity for the currently served artifact. The annotated
tag stays anchored to the reviewed product commit even when a later
documentation-only deployment receives its own commit SHA.

<table>
  <tr>
    <td width="50%">
      <img src="./assets/releases/v1.6.0/home-desktop-en-cyber.jpg" alt="Nova Music Lab v1.6.0 release home on desktop with the unified wordmark and living artist constellation">
      <br><strong>One stronger identity</strong> — the refined wordmark, release story and living portraits invite exploration without duplicating the title.
    </td>
    <td width="50%">
      <img src="./assets/releases/v1.6.0/artist-atlas-desktop-en-cyber.jpg" alt="Living Artist Atlas in the v1.6.0 release with artist portrait, sourced biography, evidence and media">
      <br><strong>The archive finds its voice</strong> — sourced artist stories, reviewed portraits, deterministic fallbacks and listening evidence share one navigable room.
    </td>
  </tr>
</table>

**Phone, visitor museum, animated tour and Hebrew captures**

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./assets/releases/v1.6.0/home-mobile-es-cyber.jpg" width="390" alt="Inicio móvil en español de Nova Music Lab v1.6.0">
      <br><strong>A welcoming mobile entrance</strong> — Spanish copy and the responsive room navigation remain readable at 390 px.
    </td>
    <td width="50%" align="center">
      <img src="./assets/releases/v1.6.0/genres-mobile-en-cyber.jpg" width="390" alt="Mobile Genres room showing the v1.6.0 provenance-aware genre view">
      <br><strong>Genres without clipping</strong> — the deep link, tabs and evidence chart fit the mobile viewport.
    </td>
  </tr>
</table>

<p align="center">
  <img src="./assets/releases/v1.6.0/guest-museum-desktop-en-cyber.jpg" width="100%" alt="Guest Museum entry with an optional local name and bounded private listening-history importer">
  <br><strong>A museum your friends can make their own</strong> — no account is required to name a local museum, import compatible files and begin a private comparison.
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="./assets/releases/v1.6.0/product-tour-static-en-cyber.jpg">
    <img src="./assets/releases/v1.6.0/product-tour-animated-en-cyber.gif" width="560" alt="Short Nova Music Lab v1.6.0 tour moving from Home to the Living Artist Atlas and Genres">
  </picture>
  <br><strong>Three rooms, one story</strong> — Overview → Artists → Genres shows how the invitation becomes evidence; reduced-motion readers receive a static frame.
</p>

<p align="center">
  <img src="./assets/releases/v1.6.0/share-he-mobile-daylight.jpg" width="390" alt="Nova Music Lab v1.6.0 Share and Feedback room in Hebrew RTL and daylight theme on mobile">
  <br><strong>One system across contexts</strong> — mobile, Hebrew RTL and a light theme use the same information architecture.
</p>

---

## 🌌 Why Nova Music Lab exists

Streaming platforms usually reduce years of listening to a short recap. Nova Music Lab begins with Kevin / Lirioth's published personal archive and treats it as a cultural artifact: something to investigate, revisit and interpret. The same browser experience lets another listener choose supported exports and build a private local museum without surrendering the raw history to a Nova analytics backend.

The project is built around five commitments:

1. **Evidence before spectacle.** Unknown information remains unknown; estimates and interpretations must be distinguishable from observed facts.
2. **Local-first ownership.** Visitor-selected archives are parsed and stored in the browser.
3. **Source awareness.** Each provider exposes different fields, so rooms only claim capabilities their active archive can support.
4. **A museum, not a spreadsheet.** Motion, sound-inspired art, narrative and exploration make the evidence emotionally legible.
5. **Reflection, not diagnosis.** Emotional and personality language is an evidence-aware creative interpretation; it does not assess mental health or replace professional care.

---

## 🪞 Two museum modes

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/two-sides-material-ii-still.svg">
  <img src="./assets/readme/studio/two-sides-material-ii.svg" width="100%" alt="Side A / Side B. Two detailed cassette shells with spinning reels distinguish the public exhibit from the private archive.">
</picture>
<br><sub>Material Studio II · 2027-01-02 · original artwork retained below</sub><br>
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/two-sides-still.svg">
  <img src="./assets/readme/studio/two-sides.svg" width="100%" alt="Side A and Side B. Two cassettes keep the public exhibit and private archive separate.">
</picture>
<br><sub>Edition I · 2027-01-02 · visible historical artwork</sub>

| Mode | Purpose | Data boundary |
|---|---|---|
| **Kevin / Lirioth Exhibition** | Kevin Cusnir / Lirioth Teltanion's real personal listening history, presented as the public museum and Nova's complete visual demonstration. | A reviewed aggregate dataset is intentionally published with the static site and governed by [`public_dataset_manifest.json`](./src/data/public_dataset_manifest.json). |
| **My Museum** | A visitor imports supported listening-history exports and rebuilds every view the source can honestly support, including derived and clearly labelled interpretive rooms. | Raw files stay in the browser; the app does not upload them to a Nova Music Lab server. Missing source capabilities remain unavailable rather than being invented. |

`1.4.0` — deployed **2026-07-29** — makes **My Museum** a clear
Guest Museum journey. A visitor may add an optional browser-local display name,
but that label is not a login, password or public account. Compare Museums loads
the reviewed public artist catalog only when needed and labels older
top-list-only datasets as partial instead of overstating their overlap.

The evidence-first milestone, completed in `1.0.0` — published **2026-07-16** and now superseded — formalized this boundary everywhere: flagship-only stories must never masquerade as visitor-derived analysis, and every interpretive room must disclose its evidence level.

---

## 🛰️ Supported listening archives and library snapshots

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/source-constellation.svg">
  <img src="./assets/readme/source-constellation-animated.svg" width="100%" alt="Five listening sources orbit a local browser analysis core (animated)">
</picture>

| Source | Supported export | Strongest evidence | Role |
|---|---|---|---|
| **Last.fm** | CSV export | Long chronology, scrobbles, sessions and streaks | Event timeline |
| **Spotify** | Extended Streaming History JSON | Duration, platforms, country, skips and short plays | Event timeline |
| **Apple Music** | `Play Activity.csv` | Apple listening activity and playback history | Event timeline |
| **ListenBrainz** | Listen JSON export | Open timestamped listening records | Event timeline |
| **YouTube / YouTube Music** | Google Takeout JSON or HTML history | Music video and YouTube Music activity | Event timeline |
| **MusicBee** | iTunes-compatible library XML | Local artists, albums, tracks, genres and saved counters | Separate library snapshot |
| **Combined museum** | Any supported combination | Source labels, normalization and evidence-aware overlap handling | Evidence-aware view |

Imports can be mixed. Source-specific fields remain source-specific: for example, Last.fm alone cannot prove Spotify device or skip behavior.

Repository operators can create a complete private Last.fm CSV with the
[local Last.fm export guide](./docs/product/LASTFM_LOCAL_EXPORT.md). The tool
prompts for the key locally and stores the raw result outside Git and OneDrive;
it is a manual snapshot, not a live connection and does not alter the public
flagship exhibition.

MusicBee is intentionally different: it shows what is in a local library, but
its cumulative play counts are not added to Spotify, Last.fm or the historical
timeline. Read the [MusicBee import guide](./docs/product/MUSICBEE_LIBRARY_SNAPSHOT.md)
for the simple export steps, retained fields and privacy boundary.

### Flagship snapshot freshness

The public exhibition is a **local historical snapshot**, not a live account
connection:

| Evidence date | Verified value |
|---|---|
| Observed listening period | 2015-03-01 through 2026-08-06 |
| Dataset generated | 2026-08-07 in Asia/Jerusalem (`2026-08-06T21:44:39.498Z`) |
| Artist enrichment generated | 2026-07-29 |
| Recent Pulse synchronized | 2026-07-02 |
| Automatic synchronization | No |

The app never labels this archive “updated 2026-08-09.” These dates describe
different evidence layers, not a live Spotify, Last.fm or MusicBee connection.
Any future refresh must be compiled privately, reconciled and pass the
public-bundle privacy audit before it can replace them.

---

## 🏛️ Museum hubs and experience depth

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/museum-journey.svg">
  <img src="./assets/readme/museum-journey-animated.svg" width="100%" alt="Nova Music Lab journey from private archive to evidence-linked report (animated)">
</picture>

The museum is organized into five stable hubs. Their visible names prioritize
plain purpose; internal routes remain stable for old links:

- **Overview** — orientation, archive purpose, sharing and feedback.
- **Pulse** — recent movement, loops, achievements and yearly summaries.
- **Artists** — Living Artist Atlas, rankings and cultural geography.
- **Stories** — eras, identity, emotion and the final narrative.
- **Create** — import a private museum, local audio, comparisons, quality and advanced statistics.

Three persistent depths change how information is presented without hiding rooms or changing the URL:

- **Guided** — uses simpler language and keeps essential context visible.
- **Explore** — the balanced default: a calm, visual, self-directed museum visit.
- **Deep Dive** — opens methodology and prioritizes evidence, limits and advanced controls.

The **Expedition Console** keeps depth and the active-archive capsule visible across desktop and mobile. `Ctrl/Cmd+K` opens Nova Command for keyboard-first access to the complete museum. Read the [experience contract](./docs/product/EXPERIENCE_MODEL.md).

Representative rooms include:

| Experience | What it explores |
|---|---|
| **Dashboard** | Archive identity, coverage and high-level signals |
| **Era Explorer** | How listening identity changes across years |
| **Top Histórico** | Artist, track and album dossiers with evidence-linked context |
| **Obsession Detector** | A cover-led spotlight, visual replay loops, streaks and concentrated listening periods |
| **Emotional Map** | Interpretive mood stations grounded in available signals |
| **Cultural Map** | Artist origins and listening geography |
| **Living Artist Atlas** | The complete exact-name catalog by listens or A–Z, with search, letter filters, human-first artist stories, galleries, tracks, albums, provenance and opt-in official media |
| **Share & Feedback** | Browser sharing, WhatsApp invitation and structured local feedback without requiring an account |
| **Audio Lab** | Private local preview and file evidence boundary; advanced acoustic analysis is explicitly not run yet |
| **Source Observatory** | Last.fm, Spotify, YouTube, Apple Music and ListenBrainz coverage, field capabilities and honest missing-source states |
| **Data Quality Center** | Coverage, limitations and enrichment priorities |
| **Final Report** | A guided closing narrative and exportable summary |

Heavy rooms and data catalogs are lazy-loaded so the museum shell can appear before rarely visited analysis code is downloaded.

---

## 🔒 Privacy and network boundary

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/privacy-pulse.svg">
  <img src="./assets/readme/privacy-pulse-animated.svg" width="100%" alt="Nova Music Lab local-first privacy boundary (animated)">
</picture>

### What stays local

- Visitor-selected raw exports are parsed in the browser.
- A selected MusicBee XML is reduced to an allowlisted library snapshot; local file paths and persistent IDs are discarded.
- Imported museum state is stored in browser IndexedDB, not in a Nova backend database.
- Raw Spotify fields that are not required for analysis, such as IP addresses, are not retained.
- Clearing browser storage removes the local visitor museum from that browser profile.

### What is public

- The GitHub repository and Pages site contain a reviewed flagship aggregate dataset.
- Exact-granularity flagship sections require an explicit declaration in the public dataset manifest.
- CI audits the bundle for undeclared sections and raw identity/network fields.

### Optional and external requests

| Request | When it happens | What leaves the device |
|---|---|---|
| Google Fonts | Initial document load | Normal font request metadata |
| Remote artwork | A room displays curated external media | Image request metadata |
| YouTube/Spotify media | A visitor opens an embed or verified external link | The provider receives the request |
| Gemini | Only after a visitor explicitly configures a personal key and sends a question | The question and a bounded aggregate summary; never the raw export file |
| Share / WhatsApp | A visitor explicitly opens the share sheet or WhatsApp draft | The chosen app receives the prepared public link and text |

Nova Music Lab is therefore **local-first**, not network-isolated. A stricter no-remote-media Privacy Mode is tracked in the [roadmap](./ROADMAP.md).

Read the full [privacy threat model](./docs/architecture/PRIVACY_THREAT_MODEL.md) and [public data policy](./docs/data/PUBLIC_DATA_POLICY.md).

---

## 🧠 Evidence contract

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/signal-check-material-ii-still.svg">
  <img src="./assets/readme/studio/signal-check-material-ii.svg" width="100%" alt="Signal check. Two engraved analog VU meters with moving needles.">
</picture>
<br><sub>Material Studio II · 2027-01-02 · original artwork retained below</sub><br>
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/signal-check-still.svg">
  <img src="./assets/readme/studio/signal-check.svg" width="100%" alt="Signal check. Two analog meters introduce the distinction between observations and interpretations.">
</picture>
<br><sub>Edition I · 2027-01-02 · visible historical artwork</sub>

Every analytical or narrative output should be classified as one of:

- **Observed** — directly supported by normalized archive events.
- **Derived** — deterministically calculated from observed data.
- **Inferred** — an interpretation with visible evidence and limitations.
- **Unavailable** — the active source cannot support the claim.

The project deliberately rejects plausible-looking fabricated numbers. Data reconciliation, source coverage, media identities and public-bundle privacy are enforced through scripts and tests.

## 🎨 Living Artist Atlas and Living Sonic Cartography

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/on-stage-material-ii-still.svg">
  <img src="./assets/readme/studio/on-stage-material-ii.svg" width="100%" alt="On stage. A polished studio microphone with woven grille, metal mount and animated signal illustration.">
</picture>
<br><sub>Material Studio II · 2027-01-02 · original artwork retained below</sub><br>
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/on-stage-still.svg">
  <img src="./assets/readme/studio/on-stage.svg" width="100%" alt="On stage. A chrome microphone catches the light before the artist atlas.">
</picture>
<br><sub>Edition I · 2027-01-02 · visible historical artwork</sub>

The generated artist manifest currently contains **100 artist records** and **295 provenance-aware visual assets**. Artist aliases, MusicBrainz/Wikidata identifiers, countries, genres, releases, members and official links remain separate from private play counts. Each image record carries its source, license-review state, attribution, focal point and cache/privacy policy; after the reviewed Wikimedia Commons metadata pass, **6 assets remain visibly queued for license review** rather than being mislabeled as reusable.

The Living Artist Atlas turns those records into explorable territories. Its
lazy navigator opens all **6,593 exact-name catalog entries** by listening rank,
A–Z, letter or search without placing the complete catalog in the entry bundle.
Artist copy starts with a readable introduction before technical evidence.
Progressive galleries, archive-ranked tracks and albums, documented
discography, official links and an on-demand evidence panel remain available.
The primary portrait index matches **5,691 / 6,593** catalog rows by normalized
exact name; unavailable or failed remote images use deterministic generated art
rather than a wrong face. Spotify and YouTube players stay behind an explicit
privacy gate, and remote gallery images disclose their provider and network
boundary instead of being described as local assets.

The `1.6.0` release deployed **2026-08-09** explains three different coverage
layers instead of collapsing them into one number. Analytical genre families
cover **94.2% of 82,661 plays**; detailed evidence exists for **457 of 6,593
catalog entries**; and **1,648 entries** remain unclassified. The evidence bundle
contains **1,290 assertions**: **85 accepted**, **1,203 candidate** and **2
rejected**. Accepted assertions appear as documented facts, candidates remain
visible suggestions, rejected relationships stay hidden and unresolved entries
say “To research.” `Observed` means an automatic classification derived from
listening evidence. **Unclassified always stays separate**; compact charts name
the number of smaller classified families they group, while the complete view
shows all 36 rows without inventing an `Other` genre. Emotional readings remain
a separate, non-clinical interpretive layer rather than masquerading as genres.

The track-art index contains **170 exact artist/title mappings** and covers all
**50 / 50** bundled Obsessions moments. This describes exact metadata matches,
not guaranteed network availability; deterministic generated covers remain the
honest runtime fallback.

The 6,593-entry catalog is not a claim of 6,593 unique people or canonical artist
identities. The current reversible identity registry documents **182 known
normalized-name variant groups**; this release does not delete or merge the
historical rows.

External identity relationships and rejected matches are governed by [`artist_external_identity_policy.json`](./src/data/artist_external_identity_policy.json). The identity audit detects duplicate external IDs unless an exact transliteration or historical-rename relationship is declared; it also prevents known bad matches, including the rejected `nightlife` MusicBrainz identity, from returning silently.

The manifest installs into the local Dexie database only when its source fingerprint changes. Returning visitors download the small metadata fingerprint during idle bootstrap, not the complete artist catalog on every visit.

The interface uses a shared **Living Sonic Cartography** registry for room palettes, atmospheric geometry and semantic navigation icons. The Nova orbit/waveform mark now drives crisp favicon, PWA, maskable and monochrome icon variants as well as the repository's static social preview.

---

## 🧩 Architecture

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/signal-path-material-ii-still.svg">
  <img src="./assets/readme/studio/signal-path-material-ii.svg" width="100%" alt="Signal path. Six-channel studio patchbay with three connected braided signal cables.">
</picture>
<br><sub>Material Studio II · 2027-01-02 · original artwork retained below</sub><br>
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/signal-path-still.svg">
  <img src="./assets/readme/studio/signal-path.svg" width="100%" alt="Signal path. Three patch cables connect studio modules, like the steps from source files to rooms.">
</picture>
<br><sub>Edition I · 2027-01-02 · visible historical artwork</sub>

```mermaid
flowchart LR
    F["Listening exports"] --> P["Source adapters"]
    P --> N["Normalize and validate"]
    N --> D["Cross-source deduplication"]
    D --> A["Shared analytics"]
    A --> S["Archive capability and provenance"]
    S --> R["Lazy museum rooms"]
    R --> V["Charts, stories and exports"]
    S --> I["Browser IndexedDB"]
    A -. "bounded aggregate, opt-in" .-> G["Gemini"]
    A --> C["Local museum comparison"]
    K["Lazy public artist catalog"] --> C
```

| Layer | Primary responsibility |
|---|---|
| `src/utils/parser.ts` | Source parsing, normalization and merged dataset construction |
| `src/utils/musicBeeSnapshot.ts` | Privacy-safe MusicBee XML parsing into a separate local library snapshot |
| `src/utils/analytics.ts` | Shared quantitative calculations |
| `src/utils/datasetStorage.ts` | Local browser persistence and portable dataset validation |
| `src/db/` | Dexie/IndexedDB schema revision 4, typed storage outcomes, atomic museum activation and compatibility stores |
| `src/knowledge/` | Validated artist-knowledge manifest and provenance-rich visual records |
| `src/components/museumVisualIdentity.ts` | Shared room families, palettes, motion atmospheres and icon identity |
| `src/utils/identityEngine.ts` | Deterministic generative identity |
| `src/context/AppContext.tsx` | Language, theme and navigation state |
| `src/context/ExperienceContext.tsx` | Guided, Explore and Deep Dive preference with additive legacy migration |
| `src/components/shell/museumNavigation.ts` | Five-hub room ownership and canonical hub entry points |
| `src/App.tsx` | Museum shell, routing, transitions and data gate |
| `src/data/` | Curated public enrichment and the reviewed flagship bundle |

Database design, migrations and failure states are documented in [Storage and migrations](./docs/architecture/STORAGE_AND_MIGRATIONS.md).

---

## 🌍 Language, themes and accessibility

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/theme-spectrum.svg">
  <img src="./assets/readme/theme-spectrum-animated.svg" width="100%" alt="Fourteen dark and light museum themes with English, Spanish and Hebrew support (animated)">
</picture>

- English, Spanish and Hebrew interfaces.
- Correct Hebrew RTL document direction and `he-IL` formatting.
- Fourteen dark and light museum themes.
- Keyboard-aware navigation, focus restoration and mobile drawer behavior.
- Open the room map with **Enter** and dismiss it with **Escape**. The trigger keeps focus even if the dashboard finishes loading afterward. [See the 360 px keyboard check](./docs/design/ACCESSIBILITY.md#room-map-focus-on-a-slow-connection).
- Expressive, Calm and Static atmosphere modes; Expressive is the default and the operating-system reduced-motion preference overrides animation.
- Reduced-motion behavior across application transitions, charts, canvas art and static repository artwork.
- Exact-value chart tables and CSV exports for non-visual access.

`1.2.0` — deployed **2026-07-29** — adds Playwright browser checks at 1440×900 and 390×844 plus automated axe WCAG A/AA checks. Automated scans catch only some issues, so keyboard, screen-reader semantics, contrast, RTL and visual review remain ongoing manual quality gates. See [Accessibility](./docs/design/ACCESSIBILITY.md).

---

## ✅ Quality gates

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/quality-gates.svg">
  <img src="./assets/readme/quality-gates-animated.svg" width="100%" alt="Nova Music Lab verification pipeline (animated)">
</picture>

```bash
npm run verify
node scripts/audit_public_bundle_privacy.mjs
```

The verified Pages pipeline runs:

```text
lint
→ strict data audit
→ artist-identity relationship audit
→ strict media-link audit
→ artist-knowledge manifest audit
→ public-bundle privacy audit
→ PWA/installability contract audit
→ tests
→ TypeScript + production build
→ bundle budgets
→ Pages artifact
→ exact commit/version deployment smoke test
```

GitHub also runs CodeQL and dependency review. The Pages job can only deploy the artifact produced by the successful verification job.

---

## 💻 Local development

Requirements: Git and the Node version declared in `.nvmrc`.

```bash
git clone https://github.com/LiriothTeltanion/NovaMusicLab.git
cd NovaMusicLab
npm ci
npm run dev
```

Before opening a pull request:

```bash
npm run verify
node scripts/audit_public_bundle_privacy.mjs
git diff --check
git status
```

Useful commands:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the local Vite server |
| `npm run build:check` | Build and enforce bundle budgets |
| `npm run verify` | Run the canonical code/data/test/build gate |
| `npm run audit:data` | Print current data coverage and priority queues |
| `npm run audit:identity` | Reject undeclared duplicate artist identities and known bad external matches |
| `npm run audit:links` | Validate curated media profiles and embeds |
| `npm run compile:data -- --source-dir <path> [--lastfm-file <csv>]` | Compile an explicitly selected local archive; ambiguous CSVs require an explicit path |
| `npm run preview` | Preview the production bundle locally |

The compiler never searches personal directories automatically. Use a review output and run the public-data audit before replacing any bundled flagship data.

### Optional build configuration

The creator CV call-to-action is **off by default** and is never bundled as a file. `CreatorCvLink` reads a public HTTPS URL from the environment, validates the protocol, and omits the link entirely when unset — so a fork never ships a broken or borrowed CV link.

| Variable | Effect |
|---|---|
| `VITE_CREATOR_CV_EN_URL` | Enables the CV link in English |
| `VITE_CREATOR_CV_ES_URL` | Enables the CV link in Spanish |
| `VITE_CREATOR_CV_HE_URL` | Enables the CV link in Hebrew (falls back to the English URL when unset, and the Hebrew label says so) |

Set them in `.env.local` for local runs, or as repository variables for the Pages build:

```bash
VITE_CREATOR_CV_EN_URL="https://example.com/cv-en.pdf"
```

Only `https:` URLs are accepted; anything else is ignored and the link stays hidden.

---

## 📚 Documentation

| Guide | Purpose |
|---|---|
| [Current status](./CURRENT_STATUS.md) | Verified public status, snapshot dates and release evidence |
| [Architecture overview](./docs/architecture/OVERVIEW.md) | System boundaries and data flow |
| [Guest Museum](./docs/product/GUEST_MUSEUM.md) | Account-free visitor import, comparison and optional future identity |
| [Storage and migrations](./docs/architecture/STORAGE_AND_MIGRATIONS.md) | IndexedDB, dataset envelopes and recovery |
| [Privacy threat model](./docs/architecture/PRIVACY_THREAT_MODEL.md) | Assets, imports, network and public-data risks |
| [Data sources](./docs/product/DATA_SOURCES.md) | Source capabilities and honest limitations |
| [Private Last.fm export](./docs/product/LASTFM_LOCAL_EXPORT.md) | Hidden-key local download, validation and private import workflow |
| [MusicBee library snapshot](./docs/product/MUSICBEE_LIBRARY_SNAPSHOT.md) | MusicBee XML export, retained fields, privacy and non-timeline limits |
| [Public data policy](./docs/data/PUBLIC_DATA_POLICY.md) | Rules for the published flagship bundle |
| [Artwork schema](./docs/data/ARTWORK_SCHEMA.md) | Artist, album, track and gallery asset contracts |
| [Visual system](./docs/design/VISUAL_SYSTEM.md) | Living Sonic Cartography, icons and motion tiers |
| [Quality gates](./docs/operations/QUALITY_GATES.md) | Local and CI verification |
| [Release guide](./docs/operations/RELEASE.md) | Versioning, tags, Pages and rollback process |
| [Contributing](./CONTRIBUTING.md) | Branch, commit, privacy and review expectations |
| [Security](./SECURITY.md) | Private vulnerability reporting |
| [Roadmap](./ROADMAP.md) | Ordered current and future product priorities |
| [Changelog](./CHANGELOG.md) | Durable release history |

---

## 🚀 Deployment and releases

**Release evidence for 1.6.0 and what each version added**

**Current public version:** `1.6.0` — **deployed 2026-08-09**. **The Living Archive Finds Its Voice** refreshes the complete archive through 2026-08-06, clearly separates Kevin / Lirioth's exhibition from the local build-your-own path, opens the full artist catalog through A–Z/listening navigation and makes genres, obsessions and interpretive boundaries easier to understand.

**Verified release identity:** pull request [#38](https://github.com/LiriothTeltanion/NovaMusicLab/pull/38) merged the reviewed source; workflow [`31319814024`](https://github.com/LiriothTeltanion/NovaMusicLab/actions/runs/31319814024) verified, deployed and smoke-tested commit `e0d49d2940343fe2ebd7cfb4eee4cbd4d8d39cae`; annotated tag `v1.6.0` and the [GitHub Release](https://github.com/LiriothTeltanion/NovaMusicLab/releases/tag/v1.6.0) resolve to that same product commit.

**Verified public engineering evidence:** React 19 · TypeScript · Vite · Dexie/IndexedDB · Web Workers · **803 passing Vitest tests with 1 intentional private-fixture skip** · **18/18 Playwright journeys** · EN/ES/HE RTL · protected GitHub Pages CI. These figures describe the accepted v1.6.0 release gate. IndexedDB **schema revision 4** is a storage contract, not the product version.

**v1.6.0 verification state (2026-08-09):** the exact released source passed one uninterrupted Node 22.13.0 `npm run verify:release` run: 132 test files passed with 1 intentional private-fixture skip, **803 tests passed with 1 intentional skip**, every strict data/privacy/build budget passed and all nine source-fingerprinted visuals passed audit and visual review. Playwright passed **18/18** desktop/mobile journeys with one worker, and the protected Pages workflow completed its live identity smoke test.

- In `1.2.0` — deployed **2026-07-29** — **Share & Feedback** prepares a WhatsApp invitation and **Audio Lab** previews a permitted local audio file without uploading it.
- In `1.4.0` — deployed **2026-07-29** — a guest can add an optional local museum name, import compatible files and compare the resulting private museum directly with Kevin's public exhibition.
- In `1.5.0` — deployed **2026-08-01** — portrait fallbacks, genre evidence, snapshot dates and bounded local imports become easier to trust.
- In `1.6.0` — deployed **2026-08-09** — the archive grows through August 6, the first screen explains whose museum this is, **Create** opens the private visitor path, the full Atlas becomes navigable and genre/obsession stories become easier to read.

The production museum is deployed through GitHub Pages from the verified `main` artifact:

**https://liriothteltanion.github.io/NovaMusicLab/**

`main` is intended to remain deployable. Product work should use focused branches and pull requests; the release process is documented in [`docs/operations/RELEASE.md`](./docs/operations/RELEASE.md).

`1.5.0` — deployed **2026-08-01** — was superseded by `1.6.0` on 2026-08-09. Pull request [#27](https://github.com/LiriothTeltanion/NovaMusicLab/pull/27) and workflow run [`30693829107`](https://github.com/LiriothTeltanion/NovaMusicLab/actions/runs/30693829107) preserve its historical release evidence.

`1.6.0` — **deployed 2026-08-09** — integrates the clearer purpose, navigation, Atlas, Genres, Obsessions, media fallback and interpretive boundary described above. Pull request [#38](https://github.com/LiriothTeltanion/NovaMusicLab/pull/38) promoted the reviewed source, and workflow run [`31319814024`](https://github.com/LiriothTeltanion/NovaMusicLab/actions/runs/31319814024) verified, deployed and smoke-tested release commit `e0d49d2940343fe2ebd7cfb4eee4cbd4d8d39cae`. The annotated tag and [GitHub Release](https://github.com/LiriothTeltanion/NovaMusicLab/releases/tag/v1.6.0) target that commit. The [live build metadata](https://liriothteltanion.github.io/NovaMusicLab/build-meta.json) remains the authoritative artifact identity after documentation-only deployments. Product versions and IndexedDB schema versions remain deliberately independent.

---

## What I learned

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/rewind-material-ii-still.svg">
  <img src="./assets/readme/studio/rewind-material-ii.svg" width="100%" alt="Rewind. A metallic reel-to-reel tape deck threads tape over its head assembly.">
</picture>
<br><sub>Material Studio II · 2027-01-02 · original artwork retained below</sub><br>
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme/studio/rewind-still.svg">
  <img src="./assets/readme/studio/rewind.svg" width="100%" alt="Rewind. A tape recorder turns as the builder looks back on the project.">
</picture>
<br><sub>Edition I · 2027-01-02 · visible historical artwork</sub>

- Every music service exports different fields. I label values as observed, derived or inferred, so a chart cannot claim data the file does not have.
- Local-first is not the same as offline. The privacy table lists each external request and what leaves the device.
- Bundle budgets in CI show which room became heavier before visitors notice it.

---

## 👨‍💻 Creator

**Kevin Cusnir** — [LiriothTeltanion on GitHub](https://github.com/LiriothTeltanion)

Nova Music Lab combines frontend engineering, data visualization, music technology, privacy-conscious personal analytics, multilingual interaction, accessibility and generative art.

Built with AI-assisted tooling; I reviewed, tested and can explain every change.

## 📄 License

The **software** is [MIT licensed](./LICENSE) — fork it, learn from it, build your own museum with it.

The **flagship dataset, generated visuals, narrative copy and brand** are reserved: that dataset is one person's listening history, published so the analysis is verifiable rather than as a dataset to redistribute. See [`DATA_LICENSE.md`](./DATA_LICENSE.md).

Album art, artist photographs and structured metadata are **linked, never redistributed**, and remain with their rightsholders; see [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).

<div align="center">

### Your archive is not just a list of plays. It is a map of who you were, what you felt and how your sound evolved. ✨

</div>

**Previous project artwork**

<img src="./public/social-preview-v2.png" width="100%" alt="Nova Music Lab — a living atlas built from verified listening history">

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/kc-lt-signature-v3b-on-dark.svg">
    <img src="./assets/readme/kc-lt-signature-v3b-on-light.svg" width="160" alt="Kevin Cusnir / Lirioth Teltanion signature">
  </picture>
</p>
