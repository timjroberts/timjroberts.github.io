import React from "react";
import { useParams } from "react-router-dom";
import { useCategory } from "./hooks";
import { DocumentPage } from "./Page";

export const Category: React.FC = () => {
	const { slug } = useParams();
	const category = useCategory(slug);

	return <DocumentPage page={category} />;
};
