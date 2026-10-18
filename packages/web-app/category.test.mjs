import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router-dom";
import { createServer } from "vite";
import { allCategories } from "@timjroberts/content";

let server;
let routes;
let CategoryPosts;
let DocumentPage;

before(async () => {
	server = await createServer({
		root: fileURLToPath(new URL(".", import.meta.url)),
		server: { middlewareMode: true, hmr: false, ws: false, watch: null },
		appType: "custom",
		ssr: { noExternal: ["react-syntax-highlighter", "react-nanny"] }
	});
	({ routes } = await server.ssrLoadModule("/src/routes.tsx"));
	({ CategoryPosts } = await server.ssrLoadModule("/src/components/category-posts/index.tsx"));
	({ DocumentPage } = await server.ssrLoadModule("/src/Page.tsx"));
});

after(async () => {
	await server?.close();
});

test("category routes render authored MDX and the matching post cards", async () => {
	const router = createMemoryRouter(routes, { initialEntries: ["/categories/typescript"] });
	try {
		const render = () => renderToStaticMarkup(React.createElement(RouterProvider, { router }));
		const typescript = render();
		assert.match(typescript, /Posts about TypeScript/);
		assert.match(typescript, /href="\/posts\/seeded-uuids"/);
		assert.doesNotMatch(typescript, /href="\/posts\/here-we-go-again"/);
		await router.navigate("/categories/general");
		const general = render();
		assert.match(general, /Updates, thoughts and general notes/);
		assert.match(general, /href="\/posts\/here-we-go-again"/);
		assert.match(general, /src="\/c\/post\/here-we-go-again.png"/);
		assert.doesNotMatch(general, /href="\/posts\/seeded-uuids"/);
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
		assert.match(html, /Terms of Use/);
		assert.match(html, /class="page-sidebar"/);
		assert.match(html, /href="#intellectual-property"/);
	} finally {
		router.dispose();
	}
});

test("paper categories support the post-list component alongside the table of contents", () => {
	const page = { ...allCategories.find(category => category.slug === "typescript"), renderType: "paper" };
	const html = renderToStaticMarkup(React.createElement(MemoryRouter, null,
		React.createElement(DocumentPage, { page })));
	assert.match(html, /href="#posts"/);
	assert.match(html, /href="\/posts\/seeded-uuids"/);
});
