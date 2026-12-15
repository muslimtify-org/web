# prayer-times-category-slugs: Plan

Spec: `docs/specs/2026-12-15-prayer-times-category-slugs-design.md`

### Task 1: Readable prayer times category addresses with redirects → verify: `npm run typecheck && npm run build` exits 0, then `python3 /home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/yolo/seo-reaudit-fixes/task-3.check.py` exits 0

**Blocked by:** none

**Files:**
- Modify: `docs/libmuslim/{c,rust,dart,kotlin}/prayer-times-api/_category_.json`
- Modify: `vercel.json`

- [ ] Step 1: In each of the four `_category_.json` files add `"slug": "/libmuslim/<lang>/prayer-times-api"` inside `link`.
- [ ] Step 2: Append four permanent redirects to `vercel.json`: `/docs/category/prayer-times-api` to `/docs/libmuslim/c/prayer-times-api`, `-1` to rust, `-2` to dart, `-3` to kotlin.
- [ ] Step 3: Run the verify clause.
- [ ] Step 4: Commit with `fix: give the prayer times API category pages readable addresses`
