export type MDX = { raw: string; code: string };

type Document = {
	_id: string;
	_raw: {
		sourceFilePath: string;
		sourceFileName: string;
		sourceFileDir: string;
		contentType: "mdx";
		flattenedPath: string;
	};
	title: string;
	renderType: "article" | "paper";
	body: MDX;
	url: string;
	slug: string;
};

export type Page = Document & { type: "Page" };
export type Category = Document & { type: "Category" };

export type Post = Document & {
	type: "Post";
	date: string;
	summary: string | null;
	category: string;
	fetchPath: string;
	timeStamp: number;
	readTime: string;
	hasThumbNail: boolean;
};

export declare const allPages: Page[];
export declare const allPosts: Post[];
export declare const allCategories: Category[];
export declare const allDocuments: (Page | Post | Category)[];
