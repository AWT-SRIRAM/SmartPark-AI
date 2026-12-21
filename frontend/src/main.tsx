import { Suspense } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./pages/App";
import "./styles.css";
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <Suspense fallback={<div className="loader">Loading campus…</div>}>
      <App />
    </Suspense>
  </HashRouter>,
);
