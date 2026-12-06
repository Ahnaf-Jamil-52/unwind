# Third-party assets

Every asset that we did not make ourselves is listed here with its source and licence (plan.md rule 6).

| Asset | Used for | Source | Licence |
|---|---|---|---|
| Fredoka (variable) | Display font: wordmark, titles, numbers | npm `@fontsource-variable/fredoka` (Google Fonts) | SIL Open Font License 1.1 |
| Nunito 600 to 900 | Body font | npm `@fontsource/nunito` (Google Fonts) | SIL Open Font License 1.1 |

Made in-house (no third-party licence):
- All audio: synthesised at runtime with the Web Audio API (`src/client/audio/engine.ts`).
- All board art: drawn at runtime on canvas (`src/client/game/renderer.ts`).
- Icons and the brand mark: hand-written SVG (`src/client/ui/icons.tsx`, `src/client/ui/Brand.tsx`).
- Project scaffold: based on Reddit's official `devvit-template-react`.
