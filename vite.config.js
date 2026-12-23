import { defineConfig } from 'vite';

// Relative asset paths work on the GitHub Pages project subpath (/rackdraft/)
// and avoid hard-coding the repository name into the production bundle.
export default defineConfig({
  base: './',
});
