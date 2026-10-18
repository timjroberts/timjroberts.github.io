# AGENTS.md

## Purpose

This repository contains the source for a personal blog hosted as a static site on GitHub Pages.

The site is split into two workspace packages:

- `packages/content`: MDX content managed with ContentLayer.
- `packages/web-app`: React + Vite frontend that renders the site.

The build flow is:

1. ContentLayer reads MDX from `packages/content/pages` and `packages/content/posts`.
2. It generates typed content plus a derived `posts.json` summary index.
3. The web app builds a static frontend into `dist/packages/web-app`.
4. A post-build step copies generated post JSON and post images into `dist/packages/web-app/c/post`.

For anything content-related, assume this is a static export first and a client app second.

## Workspace Layout

- `package.json`: root scripts and npm workspaces config.
- `nx.json`: Nx orchestration. Build order matters because `web-app` depends on `content`.
- `packages/content/contentlayer.config.ts`: document schema, computed fields, and derived `posts.json` generation.
- `packages/content/pages/*.mdx`: static pages routed at `/pages/:slug`.
- `packages/content/posts/*.mdx`: blog posts routed at `/posts/:slug`.
- `packages/web-app/src/App.tsx`: router entrypoint.
- `packages/web-app/src/Home.tsx`: homepage using the generated post summaries.
- `packages/web-app/src/Page.tsx`: page renderer and shared MDX component mapping.
- `packages/web-app/src/Post.tsx`: post renderer; fetches full post JSON at runtime from `/c/post/...`.
- `packages/web-app/src/hooks/contentHooks.ts`: content lookup and runtime post fetch logic.

## Commands

Use npm. There is a root `package-lock.json`.

- Install dependencies: `npm install`
- Build everything: `npm run build`
- Run local dev server: `npm run serve`
- Serve built static output: `npm start`

Notes:

- `npm run build` runs `content:build` before `web-app:build`.
- `npm run serve` starts Vite for the web app.
- `npm start` first builds, then serves `dist/packages/web-app` via `http-server`.

## Content Model

### Pages

Pages live in `packages/content/pages/*.mdx` and must include:

- `title`

Optional frontmatter:

- `renderType`: `"article"` or `"paper"`; defaults to `"article"`

Page slugs come from the filename.

### Posts

Posts live in `packages/content/posts/*.mdx` and must include:

- `title`
- `date`

Optional frontmatter:

- `renderType`: `"article"` or `"paper"`; defaults to `"article"`
- `summary`
- `category`: comma-separated string; later converted to `string[]`

Computed fields include:

- `url`
- `slug`
- `fetchPath`
- `timeStamp`
- `readTime`
- `hasThumbNail`

`posts.json` is generated in `packages/content/.contentlayer/generated/posts.json` from the ContentLayer index. It is stripped down for homepage/sidebar usage and sorted newest-first.

## Routing And Rendering

- `/` renders `Home.tsx`
- `/pages/:slug` renders a page directly from imported ContentLayer output
- `/posts/:slug` fetches a generated JSON payload from `/c/post/posts__${slug}.mdx.json`

Important distinction:

- Pages are bundled into the app directly.
- Posts are summarized at build time but their full body is fetched from generated static JSON at runtime.

If you change post fetch paths, generated asset locations, or slug logic, check both `contentlayer.config.ts` and `useAsyncPost()`.

## MDX Conventions

The web app injects custom MDX components from `packages/web-app/src/Page.tsx`:

- `Picture`
- `Link`
- fenced code blocks via `code`

Headings are also remapped:

- MDX `h1` renders inside an HTML `h2`
- MDX `h2` renders inside an HTML `h3`
- MDX `h3` renders inside an HTML `h4`

That remapping also drives the table of contents for `"paper"` pages/posts. If heading behavior changes, check both the rendered heading components and the TOC extraction logic using `react-nanny`.

## Post Image Conventions

Post images are served from `/c/post`.

The `Picture` MDX component expects filenames derived from the post slug:

- large image: `/c/post/${slug}-600w-${src}`
- optional small image: `/c/post/${slug}-300w-${src}`

Example:

- post slug: `here-we-go-again`
- MDX: `<Picture src="gobutton.png" alt="..." />`
- expected built asset: `here-we-go-again-600w-gobutton.png`

Current build only copies `../content/posts/*.png`, so keep post images as top-level PNGs in `packages/content/posts` unless you also update the build step.

## Important Implementation Details

- The repo currently has no dedicated lint or test scripts. Validate changes with `npm run build` at minimum.
- `useCompiledMdx()` evaluates compiled MDX with `new Function(...)`. Be careful when changing the MDX runtime contract.
- `useAsyncPost()` fetches with an absolute `/c/post/...` path. That is fine for the production root domain, but if you change the hosting base path, re-check asset routing carefully.
- `createBrowserRouter()` uses `basename: import.meta["BASE_URL"]`.
- `packages/web-app/package.json` declares an implicit Nx dependency on `content`.
- `hasThumbNail` is typed as `"string"` in the ContentLayer schema even though it resolves to booleans. Treat that as suspicious if you touch thumbnail behavior.
- `Link` and `Picture` depend on current routing and slug assumptions. Keep them aligned with file naming conventions.
- Generated ContentLayer output may go stale when source posts are deleted. At the time this file was written, `.contentlayer/generated` still referenced `effect-shared-memory.mdx` even though no source file existed in `packages/content/posts`, and that stale artifact was copied into `dist`.

## Safe Change Patterns

- For new posts/pages, prefer editing MDX only unless behavior changes are required.
- For schema changes, update `packages/content/contentlayer.config.ts` first, then rebuild and inspect generated output.
- For route or asset pipeline changes, verify both local dev (`npm run serve`) and built static output (`npm run build`, then `npm start`).
- For UI changes that affect MDX rendering, inspect both pages and posts because they share component mappings but load content differently.
- If generated content does not match the source tree, clear `packages/content/.contentlayer` and rebuild before assuming the app logic is wrong.

## Things To Check Before Finishing A Task

- Run `npm run build`.
- If content or routing changed, confirm generated files exist under `packages/content/.contentlayer/generated` and `dist/packages/web-app/c/post`.
- If a deleted post/page still appears, treat `.contentlayer/generated` as suspect and inspect for stale JSON before debugging the frontend.
- If post images were added, confirm their filenames match the `Picture` component convention.
- If headings or `renderType="paper"` behavior changed, verify TOC generation still works.

## First Places To Read In A New Session

When starting a future task, read these files first:

- `package.json`
- `packages/content/contentlayer.config.ts`
- `packages/web-app/src/App.tsx`
- `packages/web-app/src/hooks/contentHooks.ts`
- `packages/web-app/src/Page.tsx`
- `packages/web-app/package.json`
