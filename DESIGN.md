---
name: "Aaron Novicio Portfolio & Client Showcase"
colors:
  background: "#070b14"
  card: "#0b101b"
  surfaceDeep: "#071323"
  foreground: "#eef3fa"
  muted: "#151c28"
  mutedForeground: "#b5c2d3"
  primary: "#3b9eff"
  primaryForeground: "#070b14"
  border: "#172536"
typography:
  displayFont: "Syne"
  bodyFont: "DM Sans"
  weights:
    regular: 400
    medium: 500
    semibold: 600
    bold: 700
    extrabold: 800
  scale:
    display: "clamp(1.875rem, 4vw, 3rem)"
    subheading: "1.25rem"
    body: "1rem"
    small: "0.875rem"
    micro: "0.75rem"
rounded:
  card: "1rem"
  control: "0.75rem"
  badge: "0.5rem"
  pill: "9999px"
spacing:
  sectionY: "6rem"
  containerX: "5%"
  maxContainer: "72rem"
  cardPadding: "1.75rem"
  gridGap: "1.25rem"
motion:
  duration:
    fast: "180ms"
    base: "240ms"
    reveal: "530ms"
  timingFunction:
    standard: "cubic-bezier(0.22, 1, 0.36, 1)"
    linear: "linear"
components:
  buttonPrimary:
    background: "{colors.primary}"
    color: "{colors.primaryForeground}"
    radius: "{rounded.control}"
    minHeight: "3rem"
  cardSurface:
    background: "{colors.card}"
    border: "{colors.border}"
    radius: "{rounded.card}"
    padding: "{spacing.cardPadding}"
  formInput:
    background: "{colors.background}"
    border: "{colors.border}"
    color: "{colors.foreground}"
    radius: "{rounded.control}"
    minHeight: "3rem"
---

## Overview / Brand & Style

Aaron Novicio's portfolio serves B2B founders, growth teams, and agencies hiring across three connected capabilities: lead generation and CRM operations, conversion-focused websites, and responsive Figma and Klaviyo design. The visual direction pairs a deep midnight navy canvas (`{colors.background}`) with electric sky-blue highlights (`{colors.primary}`) and structured bordered cards (`{colors.card}`).

## Colors

- Canvas background: `{colors.background}` establishes low-glare contrast across full-bleed dark bands and scrollable 3D stages.
- Card surface and deep section bands: `{colors.card}` and `{colors.surfaceDeep}` distinguish grouped offer cards, NOVA CRM callouts, and inquiry panels without heavy drop shadows.
- Primary text and muted copy: `{colors.foreground}` carries headings and primary body copy, while `{colors.mutedForeground}` keeps descriptions and metadata readable above WCAG AA contrast thresholds.
- Accent and interactive focus: `{colors.primary}` marks key metrics, active filters, focus rings, and primary actions paired with `{colors.primaryForeground}` on solid buttons.
- Hairline borders: `{colors.border}` frames cards, form fields, and section dividers cleanly on dark surfaces.

## Typography

- Display headings use `{typography.displayFont}` with tight negative letter spacing and weight `{typography.weights.bold}` or `{typography.weights.extrabold}` at `{typography.scale.display}`.
- Body prose, buttons, navigation links, and metadata use `{typography.bodyFont}` at `{typography.scale.body}` and `{typography.scale.small}` with tabular numerals where counts appear.
- Only `{typography.displayFont}` and `{typography.bodyFont}` are used in the main shell; interactive portfolio demos keep their own domain-matched typography inside `/public/work/*`.

## Layout & Spacing

- Major vertical bands use `{spacing.sectionY}` padding inside `{spacing.containerX}` horizontal gutters and a `{spacing.maxContainer}` centered max width.
- Grids use `{spacing.gridGap}` spacing across 2-column and 3-column desktop tracks, collapsing cleanly to 1 or 2 columns down to 390px mobile without horizontal overflow.
- Top-to-bottom section flow preserves the opening animated hero and rolling work helix, moves proof and testimonials directly behind services, positions credentials ahead of pricing, and ends with dual booking and 3-field inquiry paths.

## Elevation & Depth

- Hierarchy relies on tonal surface steps between `{colors.background}`, `{colors.card}`, and `{colors.surfaceDeep}` plus `1px` `{colors.border}` strokes rather than heavy drop shadows.
- Interactive hover states use selective border brightening and subtle `BorderTrail` highlights on desktop without layout shift.

## Shapes

- Feature cards, pricing panels, testimonials, and contact inquiry boxes use `{rounded.card}` (`1rem`).
- Buttons, form inputs, filter chips, and alert banners use `{rounded.control}` (`0.75rem`) or `{rounded.badge}` (`0.5rem`).
- `{rounded.pill}` is reserved for status indicators, avatars, and icon badges.

## Motion & Micro-interaction

- Interactive transitions run briskly between `{motion.duration.fast}` and `{motion.duration.base}` using `{motion.timingFunction.standard}`.
- The `WebsiteGrid` entrance staggers symmetrically around the center column so left and right cards enter together while the middle card reveals cleanly between them.
- All scroll-driven and CSS animations honor `@media (prefers-reduced-motion: reduce)` with full static visibility fallbacks.

## Voice & Content Strategy

- Headlines and copy stay direct, practical, and specific to measurable VA, CRM, and Figma/Klaviyo outcomes rather than generic filler.
- Fictional showcase brands (`Solera Botanicals`, `Lumea Aesthetics`, `Crestline Solar`, `PulseGrid`, `AMBERLUNE`, `Northvale`, `Lumacoat`) are explicitly labeled alongside real campaign benchmarks from Instantly.ai, Accenture, Carelon, and Pinnacle Logistics.

## Components

- Primary actions use `{components.buttonPrimary.background}` with `{components.buttonPrimary.color}`, `{components.buttonPrimary.radius}`, and at least `{components.buttonPrimary.minHeight}` tap targets.
- Feature and portfolio cards use `{components.cardSurface.background}`, `{components.cardSurface.border}`, `{components.cardSurface.radius}`, and `{components.cardSurface.padding}`.
- Inquiry inputs use `{components.formInput.background}`, `{components.formInput.border}`, `{components.formInput.color}`, `{components.formInput.radius}`, and minimum `{components.formInput.minHeight}` height with explicit `<label>` associations.

## Do's and Don'ts

- Do keep interactive controls, links, and inputs at or above 44px-48px tap targets with visible keyboard focus indicators (`{colors.primary}`).
- Do label decorative SVG icons `aria-hidden="true"` and reserve descriptive labels for interactive links and buttons.
- Do not modify the hero crowd animation or rolling name helix when rearranging downstream sections or portfolio cards.
- Do not introduce extra display fonts, duplicate top-level headings, or unverified metrics into case study sections.
