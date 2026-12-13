import React, { lazy } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ViewerBoundary } from "./components/ViewerBoundary";
import "./i18n";
import "./index.css";

const ViewerPreview = lazy(() => import("./features/viewer/ViewerPreview"));

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

// "?preview3d" shows only the 3D model (works in a normal browser, no database needed).
const preview = new URLSearchParams(window.location.search).has("preview3d");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    {preview ? (
      <ViewerBoundary>
        <ViewerPreview />
      </ViewerBoundary>
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
