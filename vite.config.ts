import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { calligraphyCatalogModules } from './deploy/catalog-modules.mjs';
import { catalogSchema } from './src/calligraphy/schema';
export default defineConfig({
  plugins: [react(), calligraphyCatalogModules((works: unknown) => catalogSchema.parse(works))],
  server: { host: '127.0.0.1', port: 5199, strictPort: true },
  build: { target: 'es2022' },
});
