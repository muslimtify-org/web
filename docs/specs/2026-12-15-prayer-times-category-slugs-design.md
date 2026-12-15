---
status: approved
---

# prayer-times-category-slugs: Design

## Problem

The four libmuslim "Prayer times API" categories share a label, so Docusaurus gives their generated index pages the addresses `/docs/category/prayer-times-api` (C), `-1` (Rust), `-2` (Dart) and `-3` (Kotlin). The numbered addresses say nothing about the language. The existing Vercel redirect from `/docs/libmuslim/:lang/Prayer%20times%20API/` lands on `/docs/libmuslim/:lang/prayer-times-api/`, which has no page.

## Goals

1. Each prayer times category index builds at `/docs/libmuslim/<lang>/prayer-times-api` for `c`, `rust`, `dart` and `kotlin`. Criterion: `task-3.check.py` finds each page with its language in the title.
2. No `/docs/category/prayer-times-api*` page is built or listed in the sitemap. Criterion: `task-3.check.py`.
3. Each old address redirects permanently to its new one in `vercel.json`. Criterion: `task-3.check.py`.
4. `npm run typecheck` and `npm run build` pass.

## Non-goals

- The Hijri calendar and language category addresses, which are already unique and readable.

## Approach

Set `link.slug` in each `docs/libmuslim/<lang>/prayer-times-api/_category_.json` to `/libmuslim/<lang>/prayer-times-api`, and add four redirects to `vercel.json`. Alternative considered: `/category/<lang>-prayer-times-api`, which keeps the `/category/` prefix but leaves the existing redirect target empty.

## Constraints

- `vercel.json` is maintainer-only. The user is the sole maintainer.
- Run limits: at most 3 verify rounds, at most $0 on paid runs
