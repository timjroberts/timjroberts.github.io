import React, { PropsWithChildren, memo, useMemo } from "react";
import { useParams } from "react-router-dom";
import { usePage, useCompiledMdx } from "./hooks";
import { HeaderPanel, Picture, Link, Code, CategoryPosts } from "./components";
import type { Page as PageDocument, Category as CategoryDocument } from "@timjroberts/content";
import { getChildrenByTypeDeep } from "react-nanny";

import "./Page.styles.scss";

/**
 * Coverts a string to a valid HTML identifier.
 * 
 * @param source An object that can be converted to a string via a `toString()` method.
 * @returns A string representation of `source` that is also a valid HTML identifer.
 */
export const toHtmlId: (source: {toString(): string}) => string = (source) =>
	source.toString()
		.toLowerCase()
		.replace(/\s/g, '-');

export const mdxComponents = {
	Picture: Picture,
	Link: Link,
	CategoryPosts: CategoryPosts
};

export const pageComponents = {
	...mdxComponents,
	pre: props => <div className="code-block" {...props} />,
	code: (() => {
		const AdaptedCode = props => {
			return props.className
				? <Code lang={props.className.split('-')[1]} code={props.children} />
				: <code>{props.children}</code>
		}
		return memo(AdaptedCode);
	})(),
	h1: (() => {
		const H1 = props => {
			const target = toHtmlId(React.Children.toArray(props.children)[0]);

			return (
				<div id={target}>
					<h2 {...props} />
				</div>
			);
		}

		return memo(H1);
	})(),
	h2: (() => {
		const H2 = props => {
			const target = toHtmlId(React.Children.toArray(props.children)[0]);

			return (
				<div id={target}>
					<h3 {...props} />
				</div>
			);
		}

		return memo(H2);
	})(),
	h3: (() => {
		const H3 = props => {
			const target = toHtmlId(React.Children.toArray(props.children)[0]);

			return (
				<div id={target}>
					<h4 {...props} />
				</div>
			);
		}

		return memo(H3);
	})()
}

export type ArticleContentProps = PropsWithChildren;

export const ArticleContent: React.FC<ArticleContentProps> = ({ children }: ArticleContentProps) => {
	return (
		<div className="page-container container">
			<article className="content article">
				{ children }
			</article>
		</div>
	);
}

export type Heading = [type: string, target:string, displayText: string];
export type PaperContentProps = PropsWithChildren<{
	headings: Heading[];
}>;

export const PaperContent: React.FC<PaperContentProps> = ({ headings, children }: PaperContentProps) => {
	const contents = (
		<ol className="toc-list">
			{headings.map(([type, target, displayText]) => (
				<li key={target} className={`toc toc-${type}`}>
					<a href={`#${target}`}>{displayText}</a>
				</li>
			))}
		</ol>
	);

	return (
		<div className="page-container container page-container--paper">
			<aside className="page-sidebar">
				<nav className="desktop-contents" aria-label="Table of contents">
					<div className="title">On this page</div>
					{contents}
				</nav>
				<details className="compact-contents">
					<summary>On this page</summary>
					<nav aria-label="Table of contents">{contents}</nav>
				</details>
			</aside>
			<article className="content paper">
				{ children }
			</article>
		</div>
	);
}

export const DocumentPage: React.FC<{ page: PageDocument | CategoryDocument }> = ({ page }) => {
	const Content = useCompiledMdx(page.body.code);
	const asPaper = page.renderType === "paper";
	const headings = useMemo(
		() => asPaper
					? getChildrenByTypeDeep(
							Content({ components: mdxComponents }), ["h1", "h2", "h3"])
								.map((child: any) => ([
									child.type,
									toHtmlId(React.Children.toArray(child.props.children)[0]),
									React.Children.toArray(child.props.children)[0].toString()
								] as Heading))
					: [],
		[ Content, page ]);

	return (
		<main>
			<HeaderPanel title={page.title} />
			{asPaper
				? <PaperContent headings={headings}><Content components={pageComponents} /></PaperContent>
				: <ArticleContent><Content components={pageComponents} /></ArticleContent>}
		</main>
	);
}

export const Page: React.FC = () => {
	const { slug } = useParams();
	const page = usePage(slug);

	return <DocumentPage page={page} />;
};
