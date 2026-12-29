/** Steam eşya tanımlarını üretir: npm run steam:esya. Çıktı dist/ içindedir, Steamworks sayfasına elle yüklenir. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { cevirici } from '../src/dil';
import { steamTanimlari } from '../src/mantik/steamTanim';
import steam from '../src/veri/steam.json';

const dosya = steamTanimlari(steam.appId, steam.ozelDepoAppId, cevirici('tr'), cevirici('en'));
mkdirSync('dist', { recursive: true });
const metin = JSON.stringify(dosya, null, 1);
writeFileSync('dist/steam_esyalar.json', metin);
console.log(`${dosya.items.length} tanım, ${(metin.length / 1e6).toFixed(2)} MB → dist/steam_esyalar.json${steam.appId ? '' : ' (AppID henüz 0)'}`);
