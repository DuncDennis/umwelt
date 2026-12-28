import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative addresses let the same build run in any folder, such as /umwelt/ on GitHub Pages.
export default defineConfig({ base: "./", plugins: [react()] });
