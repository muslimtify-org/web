# category-description-length: Plan

Spec: `docs/specs/2026-12-15-category-description-length-design.md`

### Task 1: Rewrite the eleven category descriptions → verify: `python3 /home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/yolo/seo-reaudit-fixes/task-2.check.py` exits 0, and `npm run typecheck && npm run build` exits 0

**Blocked by:** none

**Files:**
- Modify: every `docs/**/_category_.json` with a `link.description` (11 files)

- [ ] Step 1: Replace each `link.description` with a rewrite of 160 characters or fewer that keeps the language, package or header name, and what the pages cover.
- [ ] Step 2: Run `python3 /home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/yolo/seo-reaudit-fixes/task-2.check.py`
- [ ] Step 3: Run `npm run typecheck && npm run build`
- [ ] Step 4: Commit with `docs: shorten the docs category descriptions to 160 characters`
