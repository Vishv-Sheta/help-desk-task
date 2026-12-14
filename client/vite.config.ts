import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Requests to /api go to the Express server, so no CORS setup is needed.
    proxy: { "/api": "http://localhost:3001" },
  },
});
