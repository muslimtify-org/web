---
title: tap-targets
date: 2026-12-15
status: approved
---

# tap-targets: Design

## Problem

The 2026-12-15 re-audit flagged two tap targets under the WCAG 2.5.8 minimum of 24 by 24 CSS px. The home page scroll cue link renders 134.6 by 21.7 px. The blog author social links render 16 by 16 px, on the authors page and in every post header.

## Goals

1. The home page scroll cue link is at least 24 px wide and 24 px tall.
2. Every blog author social link, on `/blog/authors` and in post headers, is at least 24 px wide and 24 px tall.
3. `npm run typecheck` and `npm run build` pass.

## Non-goals

- Other links on the site.
- Swizzling the Docusaurus author socials component.

## Constraints

- Only `src/pages/index.module.css` and `src/css/custom.css` change.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Scroll cue: add `padding: 4px 8px` to `.scrollCue`, which grows the link box to about 29.7 px tall while the text stays where it reads.

Social links: set Docusaurus's own `--docusaurus-blog-social-icon-size` to `1.5rem` in the `:root` of `src/css/custom.css`. The theme sizes the link, the icon and the row from that one variable, so all three grow to 24 px together.

Pushback: no simpler framing, two CSS declarations.

## Alternatives considered

- Keep the 16 px icon and pad the link to 24 px through `[class*='authorSocialLink']` selectors. The icon keeps its size, but the selectors lean on hashed CSS module names and the row's fixed height with `overflow: hidden` would also need overriding.
- `min-height: 24px` on the scroll cue. Same result, but the text sits at the top of the box, so padding reads better.

## Testing

`/home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/yolo/seo-reaudit-fixes/task-6.check.cjs` loads the served build in headless Chromium at 390 by 844 and measures every matching link on `/`, `/blog/authors` and one post. It fails before the change (21.7 px and 16 px) and must pass after. Then `npm run typecheck` and `npm run build`.

## Open questions

N/A: none left.
