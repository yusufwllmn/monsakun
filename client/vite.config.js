// Mengimpor helper konfigurasi Vite serta plugin React dan Tailwind CSS
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Daftar plugin yang digunakan: dukungan React (JSX/Fast Refresh) dan integrasi Tailwind CSS v4
  plugins: [react(), tailwindcss()],
  resolve: {
    // Mencegah duplikasi instance React & React DOM agar tidak terjadi error Hooks saat build/dev
    dedupe: ["react", "react-dom"],
  },
});