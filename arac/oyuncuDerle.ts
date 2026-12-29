// Oyuncu sürümünü (`deneme` verilirse arkadaş denemesini) derler ve içinde geliştirici kodu kalmadığını denetler (Windows'ta da çalışsın diye ortam değişkeni burada verilir).
import { execSync } from 'node:child_process';

process.env['SURUM'] = process.argv[2] === 'deneme' ? 'deneme' : 'oyuncu';
execSync('npx electron-vite build', { stdio: 'inherit' });
await import('./oyuncuDenetle');
