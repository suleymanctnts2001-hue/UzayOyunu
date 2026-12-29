import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import { oyuncuSurumu } from './arac/oyuncuSurumu';

const kok = import.meta.dirname;
/** `SURUM=oyuncu`: satışa giren derleme, `SURUM=deneme`: arkadaş denemesi. İkisinden de geliştirici kodu çıkarılır. */
const surum = process.env['SURUM'];
const plugins = surum === 'oyuncu' || surum === 'deneme' ? [oyuncuSurumu(surum)] : [];

export default defineConfig({
  main: {
    plugins,
    build: {
      outDir: 'out/main',
      rollupOptions: { input: { index: resolve(kok, 'src/pencere/ana.ts') }, external: ['original-fs'] },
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
          sandik: resolve(kok, 'src/cizim/sandik/index.html'),
          envanter: resolve(kok, 'src/cizim/envanter/index.html'),
        } },
    },
  },
});
