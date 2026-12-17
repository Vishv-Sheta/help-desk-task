import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error('Root element with id "root" was not found.');
}

const role = window.location.pathname.startsWith("/staff")
  ? "support_staff"
  : window.location.pathname.startsWith("/customer") ? "customer" : "root";

createRoot(rootElement).render(
  <StrictMode>
    <App role = {role} />
  </StrictMode>,
);