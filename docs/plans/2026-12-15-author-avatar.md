# author-avatar: Plan

Spec: `docs/specs/2026-12-15-author-avatar-design.md`

## Task 1: shrink the avatar and set its dimensions

Files:

- `blog/authors.yml`: `image_url: https://github.com/rizukirr.png?size=224`
- `src/theme/Blog/Components/Author/index.tsx` (ejected from `@docusaurus/theme-classic` 3.10): add `width={112}` and `height={112}` to the `<img className={clsx('avatar__photo', styles.authorImage)}>`.
- `src/theme/Blog/Components/Author/styles.module.css` (ejected, unchanged, imported by the index).

Covers goals 1 to 4.

→ verify: `npm run typecheck && npm run build` exit 0, then `npx docusaurus serve --port 3918 --no-open` and `node ../task-7.check.cjs http://localhost:3918` exit 0, and `git diff --stat origin/main` lists only the three files above.
