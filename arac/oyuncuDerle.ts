// Oyuncu sürümünü derler ve içinde geliştirici kodu kalmadığını denetler (Windows'ta da çalışsın diye ortam değişkeni burada verilir).
import { execSync } from 'node:child_process';

execSync('npx electron-vite build', { stdio: 'inherit', env: { ...process.env, SURUM: 'oyuncu' } });
await import('./oyuncuDenetle');
