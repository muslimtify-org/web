---
title: category-description-length
date: 2026-12-15
status: approved
---

# category-description-length: Design

## Problem

The 2026-12-15 re-audit found docs category pages whose meta description runs past 160 characters, so search engines cut it off. Docusaurus takes a generated-index page's meta description from `link.description` in its `_category_.json`. Eleven of the eleven category descriptions under `docs/` run from 189 to 304 characters.

## Goals

1. Every `link.description` in `docs/**/_category_.json` is 160 characters or fewer.
2. Each rewritten description keeps the facts a reader needs to pick the page: the language or tool, the package or header name, and what the pages cover.
3. `npm run typecheck` and `npm run build` pass.

## Non-goals

- Doc page frontmatter descriptions and blog descriptions.
- Category labels, titles, positions and slugs (task 3 handles the slugs).

## Constraints

- Only the `description` strings in `docs/**/_category_.json` change.
- No em dashes in the new text.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Rewrite each description by hand to 160 characters or fewer, dropping the repeated "Start with the overview, follow the quick start, then dive into the full API reference" tail and other filler.

Pushback: no simpler framing. Truncating with an ellipsis would keep the length but read badly on the page, where the same text shows as the subtitle.

## Alternatives considered

- Add a separate shorter meta description per category. Docusaurus generated-index has no separate field for it, so the page subtitle and the meta description stay one string.

## Testing

A script reads every `_category_.json` under `docs/` and fails if any `link.description` is over 160 characters. Then `npm run typecheck` and `npm run build`.

## Open questions

N/A: none left.
