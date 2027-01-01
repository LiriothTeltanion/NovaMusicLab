# Analog Lirioth studio — integration plan (2027-01-01)

Direction confirmed by Kevin at 22:07 IST: A/B/C (#116) rejected at 100%;
the analog Lirioth studio continues — vinyl, metal, blue/cyan glass, KC ✦ LT
signature. Galleries and history are preserved (additive rule).

## Candidate vs main, by SHA-256 manifest (373 paths = 100%)

| Class | Paths | Share |
|---|---:|---:|
| New in candidate `466f653`, absent in main `223c921` | 343 | 92.0% |
| In main identical to candidate base `ef8854a` (clean apply) | 26 | 7.0% |
| Main diverged from base and candidate (reconcile by hand) | 4 | 1.1% |

Reconcile by hand (1.1%): `src/App.tsx`, `src/components/HeroSection.tsx`,
`src/components/HeroSection.css`, `src/components/shell/CommandPalette.tsx`.
The CommandPalette reconciliation must preserve #115 label-in-name
("Search museum Ctrl K", EN/ES/HE) and PrismMark.

Composition of the 373 paths: `public/visuals` 175 (46.9%),
`src/components` 93 (24.9%), `src/engines` 61 (16.4%), `src/workers` 26
(7.0%), rest 18 (4.8%). By type: TS 142, AVIF 73, WebP 73, TSX 32, SVG 29,
CSS 12, JSON 7, MJS 4, JS 1. Engines/workers were staged for evaluation;
they are not assumed wired to the UI and need their own gates
(audio I-A1/I-A2, import I-D1/I-D2) before any merge.

## Art, improved to the maximum within this direction

- Blue/cyan glass leads; magenta/pink becomes an accent, never the field.
  The candidate cover is magenta-dominant, so the hero/shell pass rebalances
  to deep blue, electric cyan and turquoise over metal and vinyl grooves.
- Title and identity stay protagonist; the vinyl is the instrument, not a
  generic backdrop. PrismMark, 25 room crystals, 24 panoramas, 12 year
  glyphs and the vinyl timeline are kept and evolved, never covered.
- Every generative piece ships a static alternative: calm mode rests endless
  loops (as #115 did for the backdrop), `prefers-reduced-motion` freezes the
  SVG, and each animated SVG in this draft has a still PNG twin.
- Before/after evidence is same screen, same size (1440x900): main
  `223c921`, candidate `466f653`, and the improved-art concept.
- `era-2018.avif` was 0 bytes; regenerated from the healthy WebP sibling:
  29,871 B vs 57,808 B WebP (-48.3%), 720x1080, decode-verified.

## Gates before any merge (0% imposed)

1. Reconcile the 4 diverged files preserving #115 and PrismMark.
2. Full local suite + e2e + privacy audit on the integrated branch
   (the 599/599 candidate evidence predates #110/#111/#115).
3. Production build, service-worker cache list, visitor isolation.
4. Real POCO check (emulation is not a phone test), EN/ES/HE RTL.
5. Kevin reviews before/after captures; visual merge only with his OK.

KC ✦ LT
