import React from "react";
import type { RouteObject } from "react-router-dom";
import { Home } from "./Home";
import { Page } from "./Page";
import { Post } from "./Post";
import { Category } from "./Category";

export const routes: RouteObject[] = [
	{ path: "/pages/:slug", element: <Page /> },
	{ path: "/posts/:slug", element: <Post /> },
	{ path: "/categories/:slug", element: <Category /> },
	{ path: "/", element: <Home /> }
];
