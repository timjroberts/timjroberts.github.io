import React from "react";
import { usePostsByCategory } from "../../hooks";
import { PostSummaryCard } from "../cards/post-summary";

import "./styles.scss";

export type CategoryPostsProps = {
	category: string;
};

export const CategoryPosts: React.FC<CategoryPostsProps> = ({ category }) => {
	const posts = usePostsByCategory(category);

	return (
		<div className="category-posts">
			{posts.length
				? posts.map(post => <PostSummaryCard key={post.slug} post={post} />)
				: <p>No posts have been published in this category yet.</p>}
		</div>
	);
};
