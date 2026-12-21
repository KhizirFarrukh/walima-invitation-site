# Plan 19: Site and card follow the final printed card

Source: the owner's photo of the printed card (`invitation_card.jpeg`, private, git-ignored) and the owner's notes
of 21 December 2026. Work happens on GREEN only; BLUE (live) is untouched until the owner says yes.

## 1. Facts (in `site/config/site-content.json` only)

| Item | Change |
|---|---|
| Hosts («چشم براہ») | four names, as printed; English spelling from the owner: Mr & Mrs Atta Ur Rehman Barry |
| Second host list | «اہلیہ و شیخ محمد فرخ چاؤلہ» without «جناب», as printed |
| Groom line | «فرزند» as printed |
| Letter | the printed paragraph («ہمارے لئے») |
| Notes | one note, the printed bridal no-photography request; the punctuality note is removed |
| Venue prefix | «بمقام:» |

## 2. Website

- A lone note under the programme spans the full row on wide screens, instead of half a row.

## 3. Card (`site/card.html`)

- Order as on the printed card: the two host lists side by side, then the date, times and venue at the bottom.
- Portrait 4:5 artboard (8 × 10 in, the printed card's shape) so the original text sizes fit with clear space above
  and below the host lists; nothing is shrunk.
- Paper option renamed to `card` (8 × 10 in, print shop); `square` stays as an alias. A4, A5 and Letter centre the
  card with trim marks.
- Card pictures (`walima-card.jpg` 2400 × 3000, preview 720 × 900, link preview) are regenerated.
- The root template (`Walima Invitation Card.html`) keeps its square shape, with the same four hosts.

## 4. Checks

- CD-01 (4:5 and fit), CD-06 (paper options), CD-14 ink clearance, CD-16 word spacing, CD-17 «باسمہٖ تعالیٰ» balance,
  PR-00 (576 × 720 pt), static image sizes (4:5), visual baselines VR-01 and VR-02 updated.
- Full suite, `npm run validate`, `node tools/check.mjs`, sync check; GREEN checked with `tools/verify-prod.mjs` and
  compared with local using `tools/compare-sites.mjs`; then the full audit (AUDIT-GUIDE §14).
