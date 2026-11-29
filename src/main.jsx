import { ConfirmProvider } from "./components/ConfirmDialog.jsx";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ConfirmProvider><App /></ConfirmProvider>
    </BrowserRouter>
  </StrictMode>,
);
