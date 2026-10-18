import React, { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider} from "react-router-dom";
import { routes } from "./routes";

import "./App.styles.scss";
import "@fortawesome/fontawesome-free/css/all.min.css";

const browserRouter = createBrowserRouter(
	routes,
	{ basename: import.meta.env.BASE_URL }
);

const App: React.FC = () => (
	<StrictMode>
		<RouterProvider router={browserRouter} />
	</StrictMode>
);

ReactDOM.createRoot(document.getElementById("app")).render(<App />);
