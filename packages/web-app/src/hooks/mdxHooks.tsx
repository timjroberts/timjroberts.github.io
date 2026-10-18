import React, { useMemo } from "react";
import * as _jsx_runtime from "react/jsx-runtime";

export function useCompiledMdx(mdxCode: string): React.FC<{ components?: any }> {
	return useMemo(() => {
		if (!mdxCode?.length) return null;

		// MDX function bodies receive the JSX runtime as their first argument.
		const { default: Component } = new Function(mdxCode)(_jsx_runtime);

		return Component;
	}, [ mdxCode ]);
}
