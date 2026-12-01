# DESIGN

Direction: **The Notary's Desk after midnight.** Warm grey-white paper, deep ink, one vermilion wax-seal accent, and QoreChain's violet and teal as a glow that appears only where the chain is speaking. Light theme only.

## Tokens

| Token | Value | Role |
|---|---|---|
| paper | #F3F1EC | page |
| paper-2 | #E9E6DF | cards, hairline fields |
| ink | #17161C | text |
| ink-2 | #4A4852 | secondary text |
| seal | #E2482B | one accent per view: primary button, the wax seal |
| qore-violet | #7C4DFF | glow only: chain-verified states, focus rings, card hover |
| qore-teal | #2ED3B7 | glow only |
| ok | #1F8A5B | success state |
| warn | #C8871C | warning state |

## Type

Display Zodiak 600 (Fontshare, web use allowed by its licence), text General Sans 400/500/600 (Fontshare), numerals and labels Martian Mono (SIL OFL). Self-hosted in `public/fonts/`.

## Ornament

1px hairlines at 12% ink, numbered mono section labels (`01 · WRITE`), dotted stitch borders for sealed boundaries only, paper grain from an SVG noise layer at 4% opacity.

## Motion

One signature motion on the landing hero: the wax seal presses in (scale 1.08 to 1.0 with a shadow bloom) and a violet-teal light traces the lattice impression. Everything else moves only to explain change (timeline fill, countdown). `prefers-reduced-motion` removes transforms.

## Components

Navbar is a floating square-cornered capsule (radius 10px) with a gradient hairline below, a connect control showing the short qor1 address and a key-status dot, and a power button that disconnects. Feature cards are paper with a hairline; a radial violet-to-teal gradient follows the pointer. Evidence states appear on every claim: OBSERVED (read from chain now, with link), REVIEW (needs a person), NOT OBSERVED (absent from bounded reads).

## Hero

Photograph of a wax-sealed letter on a writing desk (supplied by the author) sits to the right behind a paper-coloured mask; the headline column never overlaps it. Below 900px the image moves above the headline.

## Accessibility

AA contrast on paper, teal focus rings, aria-labels on every icon button, keyboard paths for every action, 44px touch targets.
