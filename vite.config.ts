import { defineConfig } from 'vite';

export default defineConfig({
  base: '/poly-train/',
  build: {
    target: 'es2022',
    sourcemap: true
  }
});