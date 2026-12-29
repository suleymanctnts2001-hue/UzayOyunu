import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import { oyuncuSurumu } from './arac/oyuncuSurumu';

const kok = import.meta.dirname;
/** `SURUM=oyuncu`: satışa giren derleme, geliştirici kodu çıkarılır. */
const plugins = process.env['SURUM'] === 'oyuncu' ? [oyuncuSurumu()] : [];

export default defineConfig({
  main: {
    plugins,
    build: {
      outDir: 'out/main',
      rollupOptions: { input: { index: resolve(kok, 'src/pencere/ana.ts') } },
    },
  },
  preload: {
    plugins,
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
    plugins,
    root: resolve(kok, 'src/cizim'),
    server: { fs: { allow: [kok] } },
    build: {
      outDir: resolve(kok, 'out/renderer'),
      assetsInlineLimit: 0,
      rollupOptions: { input: { 
          index: resolve(kok, 'src/cizim/index.html'),
          acilis: resolve(kok, 'src/cizim/acilis/index.html'),
          envanter: resolve(kok, 'src/cizim/envanter/index.html'),
        } },
    },
  },
});
