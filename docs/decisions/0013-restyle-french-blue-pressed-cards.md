# 0013: One look for all sites: French blue, dark first, pressed cards

Status: accepted. Built in commits 0f14d5c (colours, fonts, cards) and 267c7bf (the question stack).

## Context
The app looked sterile: plain white cards, thin grey borders, system fonts. The owner looked at three moods
(`moods.html`) and then a mix, and chose the French site's blue with the "pressed card" style from mood B.

## Decision
- **One colour scheme for all four sites** (French blue), not one per language. Colours are CSS variables at the top of
  `src/style.css`; nothing else should hard-code a colour.
- **Dark is the default**; light is used when the device asks for it (`prefers-color-scheme: light`).
  Dark: bg `#0e1124`, card `#1a1f3d`, edge `#070916`, accent `#6f7cf5`. Light: bg `#e8ebf6`, card `#fff`, accent `#3a46d8`.
- **Pressed cards**: a hard darker edge under the card (`box-shadow: 0 5px 0 var(--edge)`) instead of a border and a soft
  shadow. Primary buttons have an accent edge and a soft glow, and move down when pressed. Tabs, links and whole-row
  buttons stay flat so only real actions look raised.
- **Fonts**: Fredoka for headings and the question word, Nunito Sans for body text. Bundled in `src/fonts/`
  (latin and latin-ext subsets, `font-display: swap`) so no request goes to Google. Hindi text falls back to the system font.
- The question card sits on two tilted ghost cards (`.qcard`), tilted only slightly on wide screens.
- `docs/design/restyle-combo.html` is the approved mock-up (open it in a browser).

## Alternatives rejected
- A colour per language, and the flatter or lighter moods A and C (kept in the owner's earlier previews only).
- Loading the fonts from Google Fonts: a third-party request on every page for no gain.

## Not yet checked
See the "less sterile" item in `docs/backlog.md`: the other three sites, 1v1 screens, signed-in pages, the vocab test, a real phone.
