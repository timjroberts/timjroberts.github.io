import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { buildContent } from "./build.mjs";

async function fixture(t) {
	const directory = await mkdtemp(join(tmpdir(), "blog-content-"));
	t.after(() => rm(directory, { recursive: true, force: true }));
	await mkdir(join(directory, "pages"));
	await mkdir(join(directory, "posts"));
	return directory;
}

test("generates the static post contract and a newest-first summary index", async t => {
	const directory = await fixture(t);
	await writeFile(join(directory, "pages", "about.mdx"), "---\ntitle: About\nrenderType: paper\n---\n# About me\n");
	await writeFile(join(directory, "posts", "older.mdx"), "---\ntitle: Older\ndate: 2024-01-01:09:00\n---\nAn older post.\n");
	await writeFile(join(directory, "posts", "newer.mdx"), "---\ntitle: Newer\ndate: 2024-05-23:09:00\ncategory: typescript, web\nsummary: A summary\n---\n# Heading\n\n<Picture src=\"example.png\" alt=\"Example\" />\n");
	await writeFile(join(directory, "posts", "newer.png"), "thumbnail");
	const { allPages, allPosts } = await buildContent(directory);
	const summaries = JSON.parse(await readFile(join(directory, ".generated", "posts.json"), "utf8"));
	assert.equal(allPages[0].renderType, "paper");
	assert.equal(allPages[0].url, "/pages/about");
	assert.deepEqual(summaries.map(post => post.slug), ["newer", "older"]);
	assert.deepEqual(summaries[0].category, ["typescript", "web"]);
	assert.equal(summaries[0].hasThumbNail, true);
	assert.equal(summaries[1].hasThumbNail, false);
	assert.deepEqual(summaries[1].category, ["general"]);
	assert.equal(summaries[1].renderType, "article");
	assert.equal(summaries[1].summary, null);
	assert.equal(summaries[0].timeStamp, Date.parse("2024-05-23:09:00"));
	assert.match(summaries[0].readTime, /min read$/);
	assert.ok(!("body" in summaries[0]) && !("_id" in summaries[0]) && !("_raw" in summaries[0]));
	for (const post of allPosts) {
		const payload = JSON.parse(await readFile(join(directory, ".generated", "Post", post.fetchPath.split("/").at(-1)), "utf8"));
		assert.deepEqual(payload, post);
		assert.equal(post.url, `/posts/${post.slug}`);
		assert.ok(post.body.code.length > 0);
	}
});

test("removes deleted posts from both payloads and indexes on rebuild", async t => {
	const directory = await fixture(t);
	const file = join(directory, "posts", "deleted.mdx");
	await writeFile(file, "---\ntitle: Deleted\ndate: 2024-01-01\n---\nTemporary post.\n");
	await buildContent(directory);
	await rm(file);
	await buildContent(directory);
	assert.deepEqual(await readdir(join(directory, ".generated", "Post")), ["_index.json"]);
	assert.deepEqual(JSON.parse(await readFile(join(directory, ".generated", "posts.json"), "utf8")), []);
	assert.deepEqual(JSON.parse(await readFile(join(directory, ".generated", "Post", "_index.json"), "utf8")), []);
});

test("builds and exports Category MDX documents alongside pages and posts", async t => {
	const directory = await fixture(t);
	await mkdir(join(directory, "categories"));
	await writeFile(join(directory, "categories", "typescript.mdx"), '---\ntitle: TypeScript\nrenderType: paper\n---\n# Posts\n\n<CategoryPosts category="typescript" />\n');
	await writeFile(join(directory, "categories", "general.mdx"), "---\ntitle: General\n---\nGeneral posts.\n");
	const { allCategories } = await buildContent(directory);
	const category = allCategories.find(category => category.slug === "typescript");
	assert.equal(category.type, "Category");
	assert.equal(category.title, "TypeScript");
	assert.equal(category.url, "/categories/typescript");
	assert.equal(category.renderType, "paper");
	assert.equal(allCategories.find(category => category.slug === "general").renderType, "article");
	assert.ok(category.body.code.length > 0);
	assert.deepEqual(JSON.parse(await readFile(join(directory, ".generated", "Category", "categories__typescript.mdx.json"), "utf8")), category);
	assert.deepEqual(JSON.parse(await readFile(join(directory, ".generated", "Category", "_index.json"), "utf8")), allCategories);
	assert.deepEqual(JSON.parse(await readFile(join(directory, ".generated", "posts.json"), "utf8")), []);
	const generated = await import(pathToFileURL(join(directory, ".generated", "index.mjs")).href);
	assert.deepEqual(generated.allCategories, allCategories);
	assert.deepEqual(generated.allDocuments, allCategories);
});

test("removes deleted category documents from the generated collection", async t => {
	const directory = await fixture(t);
	await mkdir(join(directory, "categories"));
	const file = join(directory, "categories", "deleted.mdx");
	await writeFile(file, "---\ntitle: Deleted\n---\nTemporary category.\n");
	await buildContent(directory);
	await rm(file);
	const { allCategories } = await buildContent(directory);
	assert.deepEqual(allCategories, []);
	assert.deepEqual(await readdir(join(directory, ".generated", "Category")), ["_index.json"]);
	assert.deepEqual(JSON.parse(await readFile(join(directory, ".generated", "Category", "_index.json"), "utf8")), []);
});

test("validates category frontmatter without requiring a post date", async t => {
	const directory = await fixture(t);
	await mkdir(join(directory, "categories"));
	const file = join(directory, "categories", "invalid.mdx");
	await writeFile(file, "---\nrenderType: paper\n---\nBody\n");
	await assert.rejects(buildContent(directory), /categories\/invalid.mdx: 'title'/);
	await writeFile(file, "---\ntitle: Example\nrenderType: invalid\n---\nBody\n");
	await assert.rejects(buildContent(directory), /categories\/invalid.mdx: 'renderType'/);
	await writeFile(file, "---\ntitle: Example\n---\nBody\n");
	assert.equal((await buildContent(directory)).allCategories.length, 1);
});

for (const [name, source, message] of [
	["missing title", "date: 2024-01-01", /'title'/],
	["missing date", "title: Example", /'date'/],
	["invalid date", "title: Example\ndate: invalid", /valid date/],
	["invalid render type", "title: Example\ndate: 2024-01-01\nrenderType: other", /'renderType'/],
	["invalid category", "title: Example\ndate: 2024-01-01\ncategory: [web]", /'category'/]
]) {
	test(`rejects ${name} with the source filename`, async t => {
		const directory = await fixture(t);
		await writeFile(join(directory, "posts", "invalid.mdx"), `---\n${source}\n---\nBody\n`);
		await assert.rejects(buildContent(directory), error => /posts\/invalid.mdx:/.test(error.message) && message.test(error.message));
	});
}
