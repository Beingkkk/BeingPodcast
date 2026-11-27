import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 24200,
    strictPort: false,
  },
  preview: {
    port: 24201,
    strictPort: false,
  },
});
