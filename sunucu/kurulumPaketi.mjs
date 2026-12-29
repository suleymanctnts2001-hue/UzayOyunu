// Arkadaşlara gidecek kurulum dosyasını ve güncelleme dosyalarını dist/kurulum içine üretir.
// Adres `STARBELT_ADRES` ile verilir ve oyunun içine yazılır: node sunucu/kurulumPaketi.mjs
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

const adres = process.env.STARBELT_ADRES;
if (!adres || !/^https?:\/\/[\w.:-]+$/.test(adres)) throw new Error('STARBELT_ADRES gerekli, örnek: https://oyun.ornek.com');
// Linux'ta gerçek wine yerine sunucu/arac/wine kullanılır
const yol = process.platform === 'linux' ? `${resolve('sunucu/arac')}:${process.env.PATH}` : process.env.PATH;
const calistir = (komut) => execSync(komut, { stdio: 'inherit', env: { ...process.env, PATH: yol } });
rmSync('dist/kurulum', { recursive: true, force: true });
calistir('npm run derle:oyuncu');
calistir('node arac/koffiWin.mjs');
calistir(`npx electron-builder --config sunucu/kurulum.yml --win nsis-web --x64 --publish never -c.publish.provider=generic -c.publish.url=${adres}`);
