import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import IconSheet from "./ui/IconSheet.jsx";
import "./index.css";

// /icons is the dev-only icon sheet; everything else is the app.
const isIconSheet = import.meta.env.DEV && window.location.pathname.replace(/\/$/, "") === "/icons";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isIconSheet ? <IconSheet /> : <App />}
  </React.StrictMode>
);
