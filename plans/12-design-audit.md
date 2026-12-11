# 12 — Design audit: website and invitation card (2026-12-11)

> Prompted by your notes on capitalisation, alignment, and the card's overlapping text.
> Checked against the design system ([03](03-design-system.md)) and the card spec ([06](06-invitation-card.md)), with the design reference (another family's card, style only) for the card's intent.

## How it was checked
- **Screenshots** of every screen:
  - phone in both languages and both themes;
  - 320 px phone, tablet, and desktop in both languages;
  - envelope, calendar sheet, card page and host tool.
  - The card was examined at 2000 px in quarters.
- **Measurements** instead of judging by eye where possible:
  - element boxes;
  - computed styles (fonts, transforms, spacing on Urdu text);
  - focus-ring contrast;
  - **actual ink** of every line on the card: `tools/check-card-ink.mjs`, explained below.
- **Every fix was verified:** a close-up before and after, the full browser matrix, and the screenshot baselines updated only after their differences were reviewed.

## Invitation card

| # | Finding | Fix |
|---|---|---|
| K1 | **Letters collided.** Measured ink gaps: «تقریبِ» touched the greeting line (0.00u); host names 2 and 3 touched (0.00u); «متمنی شرکت» sat 0.13u from the name below; the tail of «فرخ» sat 0.39u from the lineage. The two notes and the venue / address were also crowded. Cause: negative margins plus fonts that paint far outside their line boxes. Box-based tests could not see it. | Negative margins removed or reduced; host list line-height 2.4; a gap under each host heading. **Every pair of lines now keeps ≥ 0.52u of clear ink** (about 1 mm in print), with or without a guest name. |
| K2 | **Text too large.** The formal paragraph and the host names dominated; the closing notes were body size. | **One step smaller** across the card (xs 8.2 · s 9.5 · m 11.1 · l 13.2 · xl 16.7 · venue 18.4 · names 28.8 pt). The paragraph is 1.85u; the notes are fine print. |
| K3 | Text and the QR came within 0.6u of the inner gold frame line. | The content block and the QR are lifted off the bottom frame. |
| K4 | The time rules sat at the middle of the row (high, against Nastaliq). The reference places them on the baseline. | Rules sit **on the baseline**; label and time share a baseline; the venue gets room for its tall strokes. |
| K5 | *Checked, no change:* the programme column, greeting sizes, host heading styles, and column centring. | Measured as intended: centred on one axis; equal 16 px sizes; one shared style. The colon on «چشم براہ:» is from your confirmed draft. |
| K6 | The card page's toolbar labels (English) rendered in the Urdu Nastaliq font. Cause: a selector matched the page's language instead of the button's own. The QR note and edit hint had the same bug. | Selectors test each element's own language. |
| K7 | The "Back" arrow pointed right in the English toolbar. | Mirrored for left-to-right. |
| K8 | A run of the image generator captured the card mid fade-in, giving pale card images. (Found in this audit; the live images were never affected.) | The generator waits for full opacity. New test **AS-06** fails on a faded card. |

**New test CD-14** renders every line of the card on its own and measures the real ink gaps. It fails if any two lines come closer than 0.5u, or any text reaches the frame line. It runs for the blank card and for a long guest name, **at desktop size and at phone size**. The overlaps you saw would have failed it.

**Follow-up (your phone screenshot):** at phone width the card is about 390 px, and letters render slightly differently there; the tail of «فرخ» still met the lineage. Fixes:
- clear air under both names;
- more air above the title, in the host list, and around the venue;
- `text-size-adjust: 100%` on the card page, so older Android text inflation cannot enlarge its small lines.

Every pair now keeps ≥ 0.59u at phone size and ≥ 0.52u at desktop size.

| K9 | Safari: a button below the letter could miss a click. `content-visibility` resized sections after scrolling. | Removed (it was only a speed-up for the first language switch); the switch still meets its budget. |

## Website

| # | Finding | Fix |
|---|---|---|
| W1 | **Capitalisation** was inconsistent: "Walima"/"walima", lowercase lineage lines, "assalamu alaikum", "in sha Allah", "pm", "dinner" in derived texts. | **Walima** everywhere; **Son / Grandson / Daughter / Granddaughter of**; **Assalam Alaikum**; **In Sha Allah**; **10:00 PM**; "Gathering 10:00 PM, Dinner 10:30 PM" in the calendar and messages. |
| W2 | Cormorant's old-style figures made "17 January 2027" and the counts bounce. | Lining figures site-wide, and in the link preview. |
| W3 | On desktop, the hero names broke over four lines. | Sized to fit the arch, one line each. |
| W4 | On desktop, the lineage lines ran side by side as one line; the host columns were left-aligned under a centred letter. | Stacked; centred. |
| W5 | Several one-word last lines ("Wale", "start", "A", «بھی ہے۔», "reminders"). | Balanced or orphan-free wrapping where it matters. |
| W6 | In Urdu, icons sat above the visual middle of Nastaliq text; «اردو» sat high in the switch. | Nudged to the text's middle. |
| W7 | The Urdu envelope address touched the wax seal. | Spacing and size tuned; checked with and without a guest name. |
| W8 | **320 px phones:** the label and names touched the arch; "Shahrah-e-Faisal" split at a hyphen; the vines crossed the text. | Narrow-screen sizes; the name and address never split; smaller, fainter vines at the edges. |
| W9 | No `font-synthesis: none`, so browsers faked bold on single-weight Gulzar. | Added (spec §3.1); Urdu headings use the real Gulzar strokes. |
| W10 | The Urdu countdown labels carried `text-transform: uppercase` (spec §3.3: none on Urdu). | Removed. |
| W11 | The focus ring was gold-500 everywhere: 2.36:1 on ivory, under the 3:1 needed. | Emerald (7.5:1) on light surfaces, pale gold (8.6:1) on the emerald ones; the host tool is emerald. |
| W12 | "Save card image" used the scroll-cue chevron. | A proper download icon (spec §6). |
| W13 | Host tool: in the bulk list, Urdu lines displayed their columns out of order ("1234567 0300"); the guest column mixed alignments. | The list reads left to right with invisible direction marks (stripped when reading); guest names are aligned. |
| W14 | The link preview's English line read "Sunday 17 January" with old-style figures. | "Walima · Sunday, 17 January 2027" in lining figures. |

## Not changed, by decision
- **Hero arch width on tablets and desktop:** it stays a contained arch (it reads as a frame), with more emerald around it.
- **The card's columns are centred vertically against each other,** as now: balanced on the double rule.
- **"with"** between the English names stays lowercase italic, as on formal invitations.
- The **root template card** (`Walima Invitation Card.html`) was checked; its leaders already sit on the baseline and its lines clear each other.
