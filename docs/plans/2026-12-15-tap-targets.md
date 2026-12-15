# tap-targets: Implementation Plan

**Spec:** docs/specs/2026-12-15-tap-targets-design.md
**Goal:** The scroll cue link and the blog author social links are at least 24 by 24 px.
**Architecture:** Two CSS declarations. Padding on `.scrollCue` in `src/pages/index.module.css`, and the theme's `--docusaurus-blog-social-icon-size` variable in `src/css/custom.css`.

## Global constraints
- Only `src/pages/index.module.css` and `src/css/custom.css` change.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

### Task 1: Grow both tap targets to 24 px → verify: `npm run typecheck && npm run build` exits 0, then with `npx docusaurus serve --port 3916 --no-open` running, `node /home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/yolo/seo-reaudit-fixes/task-6.check.cjs http://localhost:3916` exits 0

**Blocked by:** none

**Files:**
- Modify: `src/pages/index.module.css:79-88`
- Modify: `src/css/custom.css:89-93`

- [ ] Step 1: In `src/pages/index.module.css`, add `padding: 4px 8px;` to the `.scrollCue` rule, after `transform: translateX(-50%);`.
- [ ] Step 2: In `src/css/custom.css`, after the Search (DocSearch) `:root` block, add:

```css

/* ---- Blog author socials: 24 px tap targets (WCAG 2.5.8) ---- */
:root {
  --docusaurus-blog-social-icon-size: 1.5rem;
}
```

- [ ] Step 3: Run `npm run typecheck && npm run build`
- [ ] Step 4: Serve the build with `npx docusaurus serve --port 3916 --no-open` and run `node /home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/yolo/seo-reaudit-fixes/task-6.check.cjs http://localhost:3916`
- [ ] Step 5: Commit with `fix: raise the scroll cue and author social links to 24 px tap targets`
