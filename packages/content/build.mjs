import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "@mdx-js/mdx";
import readingTime from "reading-time";
import { parse } from "yaml";

const packageDir = dirname(fileURLToPath(import.meta.url));

async function readDocuments(contentDir, directory, type) {
	const files = (await readdir(join(contentDir, directory), { recursive: true }).catch(error => {
		if (type === "Category" && error.code === "ENOENT") return [];
		throw error;
	}))
		.filter(file => file.endsWith(".mdx"))
		.sort();
	const slugs = new Set();

	return Promise.all(files.map(async file => {
		const sourceFilePath = `${directory}/${file.split(sep).join("/")}`;
		const source = await readFile(join(contentDir, sourceFilePath), "utf8");
		const match = source.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/);
		const fail = message => { throw new Error(`${sourceFilePath}: ${message}`); };
		if (!match) fail("expected YAML frontmatter between --- delimiters");
		const fields = parse(match[1]);
		if (!fields || typeof fields !== "object" || Array.isArray(fields)) fail("expected a frontmatter object");
		const stringField = (name, fallback) => {
			const value = fields[name] ?? fallback;
			if (typeof value !== "string" || !value.trim()) fail(`'${name}' must be a non-empty string`);
			return value;
		};
		const slug = basename(file, ".mdx");
		if (!/^[A-Za-z0-9-]+$/.test(slug)) fail("filename must contain only letters, numbers and hyphens");
		if (slugs.has(slug)) fail(`duplicate slug '${slug}'`);
		slugs.add(slug);
		const title = stringField("title");
		const renderType = stringField("renderType", "article");
		if (!["article", "paper"].includes(renderType)) fail("'renderType' must be 'article' or 'paper'");
		const raw = match[2];
		const code = String(await compile({ path: sourceFilePath, value: raw }, {
			outputFormat: "function-body",
			development: false
		}));
		const document = {
			_id: sourceFilePath,
			_raw: {
				sourceFilePath,
				sourceFileName: basename(file),
				sourceFileDir: dirname(sourceFilePath),
				contentType: "mdx",
				flattenedPath: sourceFilePath.slice(0, -4)
			},
			type, title, renderType,
			body: { raw, code },
			url: `/${directory}/${slug}`,
			slug
		};
		if (type === "Post") {
			const date = stringField("date");
			const timeStamp = Date.parse(date);
			if (!Number.isFinite(timeStamp)) fail("'date' must be a valid date");
			if (fields.summary != null && typeof fields.summary !== "string") fail("'summary' must be a string");
			Object.assign(document, {
				date,
				summary: fields.summary ?? null,
				category: stringField("category", "general"),
				fetchPath: `/c/post/posts__${slug}.mdx.json`,
				timeStamp,
				readTime: readingTime(raw).text,
				hasThumbNail: existsSync(join(contentDir, "posts", `${slug}.png`))
			});
		}
		return document;
	}));
}

export async function buildContent(contentDir = packageDir) {
	const [allPages, allPosts, allCategories] = await Promise.all([
		readDocuments(contentDir, "pages", "Page"),
		readDocuments(contentDir, "posts", "Post"),
		readDocuments(contentDir, "categories", "Category")
	]);
	const summaries = allPosts.map(({ body, _id, _raw, ...post }) => ({
		...post,
		category: post.category.split(",").map(category => category.trim())
	})).sort((a, b) => b.timeStamp - a.timeStamp);
	const outputDir = join(contentDir, ".generated");
	// Regenerate from source so deleted documents cannot survive in the static export.
	await rm(outputDir, { recursive: true, force: true });
	const writeJson = (file, data) => writeFile(join(outputDir, file), `${JSON.stringify(data, null, 2)}\n`);
	for (const [type, directory, documents] of [
		["Page", "pages", allPages],
		["Post", "posts", allPosts],
		["Category", "categories", allCategories]
	]) {
		await mkdir(join(outputDir, type), { recursive: true });
		await writeJson(`${type}/_index.json`, documents);
		for (const document of documents) {
			const filename = `${directory}__${document.slug}.mdx.json`;
			await writeJson(`${type}/${filename}`, document);
		}
	}
	await writeJson("posts.json", summaries);
	await writeFile(join(outputDir, "index.mjs"), `import allPages from './Page/_index.json' with { type: 'json' };
import allPosts from './Post/_index.json' with { type: 'json' };
import allCategories from './Category/_index.json' with { type: 'json' };
export { allPages, allPosts, allCategories };
export const allDocuments = [...allPages, ...allPosts, ...allCategories];
`);
	return { allPages, allPosts, allCategories };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const { allPages, allPosts, allCategories } = await buildContent();
	console.log(`Generated ${allPages.length} pages, ${allPosts.length} posts and ${allCategories.length} categories.`);
}
