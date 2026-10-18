# timjroberts.com

Use Node.js 24 (or Node.js 22 from 22.12 onward) and npm. With nvm, run `nvm use` first.

```sh
npm ci
npm test --workspace @timjroberts/content
npm run build
npm test --workspace web-app
npm start
```

`npm run serve` starts the Vite development server. Run `npm run build --workspace @timjroberts/content` first, and again after editing MDX content.

## Content build

`packages/content/build.mjs` reads YAML frontmatter and compiles MDX with `@mdx-js/mdx`. It validates the required fields and writes typed content data to `packages/content/.generated`. The public types live in `packages/content/index.d.ts`; update them alongside the builder when changing the content schema.

Pages are bundled into the frontend; full post bodies are copied to `dist/packages/web-app/c/post/posts__<slug>.mdx.json` and fetched at runtime. Post summaries remain sorted newest-first. The build recreates the generated directory so deleted documents do not remain in the export. MDX uses the shared components supplied by `Page.tsx`, including `Picture`, `Link`, code blocks and remapped headings. The compiler produces function bodies for the React JSX runtime; it does not bundle JavaScript module imports inside MDX.

## Category pages

Add a category definition at `packages/content/categories/<slug>.mdx`, for example `packages/content/categories/typescript.mdx`:

```mdx
---
title: TypeScript
---

Posts and notes about TypeScript.

<CategoryPosts category="typescript" />
```

The filename determines the route (`/categories/typescript`). Category documents require `title` and support the same optional `renderType: article` or `renderType: paper` as pages. They do not require a post date. The build exports the `Category` type and `allCategories` collection, and bundles category bodies into the frontend like pages.

`CategoryPosts` is available to all MDX documents without an import. Its required `category` prop matches a complete category name in each post's comma-separated `category` field. It renders matching post summaries newest-first, or a short message when there are no matches. Both `typescript` and `general` have category definitions; add a file for each additional category that should have a page.

After editing category MDX, rebuild the content package before starting Vite. The web-app tests compile dedicated MDX fixtures with the real content builder and render the actual routes with React's server renderer. They do not depend on the wording, headings or posts in the published blog.

## Dependency maintenance

The dependency update replaces Contentlayer because its dependency tree contains advisories without compatible fixes. The Contentlayer 2 fork also retains affected dependencies. Using the MDX compiler and YAML parser directly removes those chains while keeping the site's static content contract.

The legacy `@nrwl/workspace` dependency brought in older Nx releases even when the root `nx` dependency was upgraded. The repository now uses `nx` directly, with explicit build outputs for caching. Nx selects its own platform-specific native package, so a separate Linux-only optional dependency is unnecessary.

Nx 23.3.0 pins vulnerable Undici 7.29.0. A scoped npm override selects patched Undici 7.30.1 or later within major version 7. Remove the override when Nx itself depends on a patched version.

The lockfile was deduplicated so the app, router and component libraries share React 19. Multiple React runtimes caused a production rendering failure even though TypeScript and Vite compiled successfully.

The local content workspace is named `@timjroberts/content` to avoid npm audit applying advisories for the unrelated public npm package named `content`.

TypeScript 7 enables strict checking by default. `strict: false` explicitly preserves this repository's previous compiler behavior; Vite's client types provide the style-import and environment declarations.

Check future upgrades with `npm audit`, the content tests and `npm run build`. Avoid blindly applying `npm audit fix --force`: its suggestions can include incompatible downgrades of the parent packages.
