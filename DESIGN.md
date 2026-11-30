# ΦARK Design System (DESIGN.md)

## Visual World
Minimalist Swiss Institutional Editorial. Light-first (`#F8F7F4` archival paper / `#0B0B0C` ink) with full Obsidian Dark toggle (`#0A0A0B` / `#F4F3EF`).

## Liveliness Dials
- Public Landing: ENERGY 3 / RHYTHM 4 / MOTION 3
- Auth: ENERGY 2 / RHYTHM 2 / MOTION 2
- Member Hub & Admin CRM: ENERGY 1 / RHYTHM 2 / MOTION 1

## Color Tokens
- Light: canvas `#F8F7F4`, surface `#FFFFFF`, subtle `#EFECE6`, ink-primary `#0B0B0C`, ink-secondary `#4A4A4F`, ink-muted `#595960`, border-subtle `#DFDDD7`, border-strong `#8A8984`, profit `#146C43`, loss `#B42318`, accent-phi `#785616`
- Dark: canvas `#0A0A0B`, surface `#121214`, subtle `#1C1C20`, ink-primary `#F4F3EF`, ink-secondary `#B8B8C0`, ink-muted `#9898A2`, border-subtle `#27272C`, border-strong `#6E6E78`, profit `#34D399`, loss `#F87171`, accent-phi `#D4B26A`

## Typography
- Display / Editorial Heading: Cormorant Garamond (500, 600)
- UI & Body: Plus Jakarta Sans (400, 500, 600)
- Financial & Data Mono: IBM Plex Mono (400, 500) with `tabular-nums`

## Radii & Surfaces
- Badge: `2px`, Control/Button/Input: `4px`, Panel/Card: `6px`, Modal/Drawer: `8px`
- Member Hub & Admin CRM: flat hairline surfaces by default; shadows strictly for floating layers (modal, dropdown, lightbox, drawer)
- Public Landing: stepped tonal bands (`--bg-subtle` sections) and `--shadow-float` on focal interactive product stages are permitted, with a maximum of 2 box nesting levels (no nested bordered cards inside bordered cards)
- Icons: Phosphor Icons (`@phosphor-icons/react`), zero decorative emojis
- Custom SVGs & Kinetic Unicode: custom authored geometric SVGs (price/R-multiple schematics, `Φ` architectural marks, node-and-signal routing diagrams) must reference CSS custom properties (`var(--ink-primary)`, `var(--border-subtle)`, `var(--accent-phi)`, `var(--semantic-profit)`, `var(--semantic-loss)`), paired with mathematical/editorial Unicode glyphs (`Φ`, `Δ`, `◇`, `◈`, `◆`, `↗`, `↘`, `⇄`, `∶`, `✓`) strictly as kinetic domain notation and state cues

## Motion
- Archetype: Corporate / Premium Precision (`0%` overshoot on modals/drawers)
- Curves: UI `(0.2, 0, 0, 1)`, Entrance `(0.16, 1, 0.3, 1)` / `(0.05, 0.7, 0.1, 1)`, Exit `(0.3, 0, 1, 1)`
- Role Split: GSAP + `ScrollTrigger` (`gsap.matchMedia()`) handles hero mount choreography, divider sweeps, and SVG `stroke-dashoffset` draws; Motion (`motion/react`) handles shared `layoutId` controls and `AnimatePresence` interactive state transitions
- Bounded Ambient Loops: permitted on Public Landing solely for SVG signal-flow lines and active-live `BorderBeam` indicators (max 1 to 2 loops visible in any viewport, zero decorative glowing status dots on headings)
- Accessibility & Reduced Motion: respect `prefers-reduced-motion: reduce`; GSAP `matchMedia("(prefers-reduced-motion: no-preference)")` must leave all content at `opacity: 1` when reduced motion is active, and CSS signal/beam loops must pause

## Responsive & Theme Invariants
- Zero horizontal overflow (`overflow-x-clip`) across `320px`, `390px`, and `1440px`; complex horizontal diagrams provide a dedicated vertical `< 640px` layout
- Every theme mode and custom SVG maintains WCAG AA text contrast (`>= 4.5:1` body, `>= 3.0:1` large display) and `>= 3.0:1` graphic contrast
