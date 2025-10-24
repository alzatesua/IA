import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";    // <- Tailwind
import "./App.css";      // si lo usas
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
