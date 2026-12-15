---
title: light-gold-contrast
date: 2026-12-15
status: approved
---

# light-gold-contrast: Design

## Problem

In light mode, links and blog author names use `--ifm-color-primary: #9b7d1e`, which has a 3.93:1 contrast ratio on white. WCAG AA needs 4.5:1 for body text. The 2026-12-15 re-audit flagged it.

## Goals

1. Light-mode `--ifm-color-primary` in `src/css/custom.css` has a WCAG contrast ratio of at least 4.5:1 against `#ffffff`, measured by the WCAG relative luminance formula.
2. Light-mode `--ifm-color-primary-dark`, `-darker` and `-darkest` are each darker than the new primary, so hover and button states stay distinct.
3. `npm run typecheck` and `npm run build` pass.

## Non-goals

- Dark mode colors and the `--mt-*` palette.
- The light variants (`-light`, `-lighter`, `-lightest`) reaching 4.5:1. Infima uses none of them for text.

## Constraints

- Only the light-mode `:root` primary block in `src/css/custom.css` changes.
- Same hue and saturation as the current gold.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Regenerate the seven-step scale from a new base at 0.88 times the current HSL lightness, with Docusaurus's multipliers (dark 0.9, darker 0.85, darkest 0.7, light 1.1, lighter 1.15, lightest 1.3). Base `#886e1a` reaches 4.89:1.

Pushback: no simpler framing, the requirement is already one CSS block.

## Alternatives considered

- Change only `--ifm-color-primary` to the current `-dark` value `#8c7019` (4.72:1). Smaller diff, but base and hover become the same color.
- Base at 0.86 (`#856c1a`, 5.05:1). More margin, drifts further from the brand gold.

## Testing

A script computes the contrast of every light-mode primary value read from `src/css/custom.css` and asserts goals 1 and 2. Then `npm run typecheck` and `npm run build`.

## Open questions

N/A: none left.
