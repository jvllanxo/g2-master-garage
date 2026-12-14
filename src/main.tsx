import React, { lazy } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ViewerBoundary } from "./components/ViewerBoundary";
import "./i18n";
import "./index.css";

const ViewerPreview = lazy(() => import("./features/viewer/ViewerPreview"));
const PartPreview = lazy(() => import("./features/viewer/PartPreview"));

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

// "?preview3d" shows only the 3D model (works in a normal browser, no database needed).
// "?previewPart" shows a single internal part (currently the controller) up close.
const params = new URLSearchParams(window.location.search);
const preview = params.has("preview3d");
const partPreview = params.has("previewPart");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    {partPreview ? (
      <ViewerBoundary>
        <PartPreview />
      </ViewerBoundary>
    ) : preview ? (
      <ViewerBoundary>
        <ViewerPreview />
      </ViewerBoundary>
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
