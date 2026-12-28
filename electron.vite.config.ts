import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';

const kok = import.meta.dirname;

export default defineConfig({
  main: {
    build: {
      outDir: 'out/main',
      rollupOptions: { input: { index: resolve(kok, 'src/pencere/ana.ts') } },
    },
  },
  preload: {
    build: {
      outDir: 'out/preload',
      rollupOptions: {
        input: { index: resolve(kok, 'src/pencere/kopru.ts') },
        // Korumalı (sandbox) pencerede köprü dosyası CommonJS olmak zorunda.
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    root: resolve(kok, 'src/cizim'),
    server: { fs: { allow: [kok] } },
    build: {
      outDir: resolve(kok, 'out/renderer'),
      assetsInlineLimit: 0,
      rollupOptions: { input: { 
          index: resolve(kok, 'src/cizim/index.html'),
          envanter: resolve(kok, 'src/cizim/envanter/index.html'),
        } },
    },
  },
});
