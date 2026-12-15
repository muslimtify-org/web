---
title: author-avatar
date: 2026-12-15
status: approved
---

# author-avatar: Design

## Problem

The 2026-12-15 re-audit flagged the blog author avatar. `blog/authors.yml` points at `https://github.com/rizukirr.png`, which serves the full 460 by 460 JPEG (44.6 KB) for an image shown at 57.6 to 112 CSS px. The `<img>` the theme renders carries no `width` or `height` attribute.

## Goals

1. The avatar URL asks GitHub for a 224 px image, enough for the largest 112 px display at 2x density.
2. Every built author `<img class="avatar__photo ...">` carries `width` and `height` attributes.
3. The avatar still renders at its theme sizes: 57.6 px in post headers, 112 px on the author page.
4. `npm run typecheck` and `npm run build` pass.

## Non-goals

- Self-hosting the avatar in `static/`.
- Restyling the author block.

## Constraints

- Changes: `blog/authors.yml`, and an ejected `src/theme/Blog/Components/Author` (index and styles only, Socials stays the theme's).
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Add `?size=224` to `image_url`. GitHub redirects it to `avatars.githubusercontent.com/...?s=224`, a 224 by 224 JPEG of 13.9 KB. Eject the theme's `Blog/Components/Author` in TypeScript and add `width={112} height={112}` to its `<img>`. The infima `.avatar__photo` rule sets the rendered width and height from `--ifm-avatar-photo-size`, so the attributes only give the browser the square aspect ratio before CSS loads and do not change the displayed size.

## Alternatives considered

- Swizzle by wrapping: a wrapper cannot reach the inner `<img>`, so it cannot add the attributes.
- Leave the attributes off and only shrink the image: the audit names both, and the attributes cost two props.
