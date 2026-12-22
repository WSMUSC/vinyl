import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Using relative base './' so the built site works at any GitHub Pages
// repository path (https://<username>.github.io/<repo-name>/) automatically.
export default defineConfig({
  plugins: [react()],
  base: './',
});
