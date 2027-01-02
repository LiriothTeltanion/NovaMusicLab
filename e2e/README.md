# Browser tests

These tests open the museum in a real browser and read it the way a visitor
does. They look for faults a visitor would meet, not for one way of designing
a room, so a room can be redrawn without touching them.

| File | What it protects |
|---|---|
| `smoke.spec.ts` | The main journeys: tour, import, navigation, sharing |
| `screens.spec.ts` | Every room, on a computer and on a phone: no broken values, no text in another language, nothing cut off, sideways or too small, WCAG AA rules |
| `visitor.spec.ts` | A visitor with their own file: none of Kevin's figures shown as theirs, no room that breaks, right dates in every time zone, works offline |
| `content.spec.ts` | Nothing that version 1.6 showed is lost: figures, names, links, controls |
| `keyboard.spec.ts`, `controls.spec.ts` | The museum without a mouse |
| `motion.spec.ts` | Still when the visitor asks for no motion, and three motion modes that differ |
| `detectors.spec.ts` | The tests themselves: each detector has to find a planted fault and leave its healthy twin alone |

## Two rounds

```powershell
npm run build
npm run test:e2e                                         # every change

$env:NML_E2E_TIER = 'release'; npm run test:e2e          # before a release
```

The short round visits each room once per window size and lets the three
languages take turns. With one worker, as GitHub runs it, it takes about nine
minutes. The release round visits every room in every language and adds the
keyboard, the controls, the motion modes and the phone visits of the visitor
tests. It needs several jobs side by side: `npx playwright test --shard=1/3`.

## Faults that are already known

A fault that was in the museum before these tests is written down in
`support/knownFaults.ts`, with what a visitor sees and where it comes from. It
shows up as a note in the report instead of stopping unrelated work. A new
fault, or one more of a known kind than the ledger allows, fails the run.

- **When you fix one, delete its entry.** From then on the tests protect the fix.
- `baseline/small-text.json` counts the kinds of text under 12 pixels in each
  room. The numbers may go down, never up.
- `NML_E2E_STRICT=1` forgives nothing. Use it on release day to see everything
  that is still open.

Never add an entry to make a new fault pass.

## Content baseline

`baseline/museum-1.6.json` holds what each room of 1.6 showed, taken from public
pages only. When something leaves a room on purpose, remove it from the file in
the same change and say why.
