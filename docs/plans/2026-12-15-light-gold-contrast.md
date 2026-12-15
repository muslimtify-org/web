# light-gold-contrast: Implementation Plan

**Spec:** docs/specs/2026-12-15-light-gold-contrast-design.md
**Goal:** Light-mode primary gold reaches at least 4.5:1 contrast on white.
**Architecture:** One CSS block, the light-mode `:root` primary scale in `src/css/custom.css`, gets new hex values. Nothing else changes.

## Global constraints
- Only the light-mode `:root` primary block in `src/css/custom.css` changes.
- Same hue and saturation as the current gold.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

### Task 1: Darken the light-mode primary scale → verify: `python3 /home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/yolo/seo-reaudit-fixes/task-1.check.py src/css/custom.css` exits 0, and `npm run typecheck && npm run build` exits 0

**Blocked by:** none

**Files:**
- Modify: `src/css/custom.css:65-71`

- [ ] Step 1: Replace lines 65-71 of `src/css/custom.css` with:

```css
  --ifm-color-primary: #886e1a;
  --ifm-color-primary-dark: #7b6318;
  --ifm-color-primary-darker: #745e16;
  --ifm-color-primary-darkest: #5f4d12;
  --ifm-color-primary-light: #96791d;
  --ifm-color-primary-lighter: #9d7e1e;
  --ifm-color-primary-lightest: #b18f22;
```

- [ ] Step 2: Run `python3 /home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/yolo/seo-reaudit-fixes/task-1.check.py src/css/custom.css`
- [ ] Step 3: Run `npm run typecheck && npm run build`
- [ ] Step 4: Commit with `fix: darken the light-theme gold to reach 4.5:1 contrast on white`
