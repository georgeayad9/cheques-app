import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" عشان الموقع يشتغل على GitHub Pages (رابط فيه اسم الـrepo)
export default defineConfig({
  base: "./",
  plugins: [react()],
});
