import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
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
      <Suspense fallback={null}>
        <ViewerPreview />
      </Suspense>
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
