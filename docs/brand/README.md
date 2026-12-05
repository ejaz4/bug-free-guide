# Solana Swipe brand files

All colours, type and shapes follow `DESIGN.md` at the repo root.

| File | Use |
| --- | --- |
| `mark.svg` | The logo, "the card that taps": a tilted card face (purple `#7B3FE4` to green `#14C98A`) sending three green `#14F195` contactless waves from its edge, on a Night Ink `#121116` tile with 30% corners. |
| `symbol.svg` | The card and waves alone, with no tile. For places that bring their own background, such as the Android adaptive icon. |
| `mark-on-night.svg` | The mark full-bleed on Night Ink, 1024 × 1024, square corners. The source of the app icon and a social avatar. |
| `lockup-on-dark.svg` | Mark and "Solana Swipe" side by side, text in Mist `#ECE9F1`. Use on dark backgrounds. |
| `lockup-on-light.svg` | The same with text in Night Ink. Use on light backgrounds. |
| `wordmark-on-dark.svg` | "Solana Swipe" alone, in Mist. |
| `cards/*.svg` | The six card faces (ID-1, 1.586 : 1), the same gradients the app picks from each card's address. |

The wordmark is converted to outlines from Momo Trust Sans SemiBold, so it looks right without the font installed.

## Rules

- Leave clear space around the mark of at least a quarter of its width. Don't show it smaller than 24 px.
- Keep the lockup's proportions: the text is 78% of the mark's height (as in the app bar: 28 dp mark, 22 px name).
- Don't recolour the mark, put it on a busy photo, add effects, or use purple as a flat fill.
- On Night Ink the tile disappears and the card and waves stand alone. That's intended.
- The contactless symbol is the brand motif. Draw it from `src/components/ContactlessMark.tsx`.
- Card faces are one gradient, one soft glow and one faint sheen. No patterns or illustrations.
- The app icons in `assets/` (`icon.png`, `adaptive-icon.png`, `splash-icon.png`, `favicon.png`) are rendered from these files. Regenerate them if the mark changes.
