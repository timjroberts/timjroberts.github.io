import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router-dom";
import { createServer } from "vite";
import { buildContent } from "../content/build.mjs";

let server;
let fixtureDirectory;
let allCategories;
let routes;
let CategoryPosts;
let DocumentPage;

before(async () => {
	fixtureDirectory = await mkdtemp(join(tmpdir(), "blog-category-tests-"));
	await Promise.all(["pages", "posts", "categories"].map(directory => mkdir(join(fixtureDirectory, directory))));
	const sources = {
		"categories/typescript.mdx": `---
title: Fixture TypeScript
---
An introduction from the TypeScript category fixture.

### Fixture posts

<CategoryPosts category="typescript" />
`,
		"categories/general.mdx": `---
title: Fixture General
---
An introduction from the general category fixture.

<CategoryPosts category="general" />
`,
		"posts/fixture-older.mdx": `---
title: Older TypeScript post
date: 2024-01-01
category: typescript
---
An older post.
`,
		"posts/fixture-newer.mdx": `---
title: Newer TypeScript post
date: 2024-03-01
category: typescript, patterns
---
A newer post with more than one category.
`,
		"posts/fixture-general.mdx": `---
title: General post
date: 2024-02-01
category: general
---
A general post.
`,
		"pages/terms-of-use.mdx": `---
title: Fixture Terms
renderType: paper
---
# Fixture section

A paper page from the test fixtures.
`
	};
	await Promise.all(Object.entries(sources).map(([file, source]) => writeFile(join(fixtureDirectory, file), source)));
	await writeFile(join(fixtureDirectory, "posts", "fixture-general.png"), "thumbnail fixture");
	({ allCategories } = await buildContent(fixtureDirectory));
	// Exercise the real renderer and content compiler without depending on editable blog copy.
	server = await createServer({
		root: fileURLToPath(new URL(".", import.meta.url)),
		cacheDir: join(fixtureDirectory, ".vite"),
		resolve: {
			alias: [
				{ find: /^@timjroberts\/content$/, replacement: join(fixtureDirectory, ".generated", "index.mjs") },
				{ find: /^@timjroberts\/content\/posts\.json$/, replacement: join(fixtureDirectory, ".generated", "posts.json") }
			]
		},
		server: { middlewareMode: true, hmr: false, ws: false, watch: null },
		appType: "custom",
		ssr: { noExternal: ["react-syntax-highlighter", "react-nanny"] }
	});
	({ routes } = await server.ssrLoadModule("/src/routes.tsx"));
	({ CategoryPosts } = await server.ssrLoadModule("/src/components/category-posts/index.tsx"));
	({ DocumentPage } = await server.ssrLoadModule("/src/Page.tsx"));
});

after(async () => {
	try {
		await server?.close();
	} finally {
		if (fixtureDirectory) await rm(fixtureDirectory, { recursive: true, force: true });
	}
});

test("category routes render authored MDX and the matching post cards", async () => {
	const router = createMemoryRouter(routes, { initialEntries: ["/categories/typescript"] });
	try {
		const render = () => renderToStaticMarkup(React.createElement(RouterProvider, { router }));
		const typescript = render();
		assert.match(typescript, /An introduction from the TypeScript category fixture/);
		assert.match(typescript, /href="\/posts\/fixture-newer"/);
		assert.match(typescript, /href="\/posts\/fixture-older"/);
		assert.ok(typescript.indexOf('href="/posts/fixture-newer"') < typescript.indexOf('href="/posts/fixture-older"'));
		assert.doesNotMatch(typescript, /href="\/posts\/fixture-general"/);
		await router.navigate("/categories/general");
		const general = render();
		assert.match(general, /An introduction from the general category fixture/);
		assert.match(general, /href="\/posts\/fixture-general"/);
		assert.match(general, /src="\/c\/post\/fixture-general.png"/);
		assert.doesNotMatch(general, /href="\/posts\/fixture-(?:newer|older)"/);
	} finally {
		router.dispose();
	}
});

test("the MDX component matches whole category names and handles empty results", () => {
	const html = renderToStaticMarkup(React.createElement(MemoryRouter, null,
		React.createElement(CategoryPosts, { category: "script" })));
	assert.match(html, /No posts have been published in this category yet/);
	assert.doesNotMatch(html, /post-summary-container/);
});

test("existing pages still use the shared MDX renderer and paper contents", () => {
	const router = createMemoryRouter(routes, { initialEntries: ["/pages/terms-of-use"] });
	try {
		const html = renderToStaticMarkup(React.createElement(RouterProvider, { router }));
		assert.match(html, /Fixture Terms/);
		assert.match(html, /class="page-sidebar"/);
		assert.match(html, /href="#fixture-section"/);
	} finally {
		router.dispose();
	}
});

test("paper categories support the post-list component alongside the table of contents", () => {
	const page = { ...allCategories.find(category => category.slug === "typescript"), renderType: "paper" };
	const html = renderToStaticMarkup(React.createElement(MemoryRouter, null,
		React.createElement(DocumentPage, { page })));
	assert.match(html, /href="#fixture-posts"/);
	assert.match(html, /href="\/posts\/fixture-newer"/);
});
