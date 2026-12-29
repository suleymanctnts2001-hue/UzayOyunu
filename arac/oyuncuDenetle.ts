// Oyuncu derlemesinde (out/) admin paneli, test kodu ya da sahte oyuncu kalmış mı diye bakar. Kalmışsa paketleme durur.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { oyuncuyaCevir } from './oyuncuSurumu';

const surum = process.env['SURUM'] === 'deneme' ? 'deneme' : 'oyuncu';
/** Arkadaş denemesinde serbest, Steam paketinde yasak. */
const YONETICI = [/admin/i, /#yonetici/, /olumsuz\b/, /bossSkilli['"`]?\s*,\s*sektor/, /ölümsüz|immortal/i, /skill dene/i];
const YASAK = [
  ...(surum === 'oyuncu' ? YONETICI : []), /(ozelDepo|dlcSinif)Deneme['"`]?\s*:\s*!/,
  /ornek-\$|OrnekSiralama|GeceAvcısı|Karadelik42/, /publisher.?key|partner\.steam-api\.com/i, /#gelistirici/, /SahteSteam|sahteSteam|Sahte Steam/,
];
const dosyalar = (k: string): string[] => readdirSync(k, { withFileTypes: true, recursive: true }).filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name));

const bulunan: string[] = [];
let bakilan = 0;
for (const dosya of dosyalar('out').filter((d) => ['.js', '.cjs', '.mjs', '.css', '.html', '.json', '.map'].includes(extname(d)))) {
  bakilan++;
  const metin = readFileSync(dosya, 'utf8');
  for (const y of YASAK) {
    const m = y.exec(metin);
    if (m) bulunan.push(`${dosya}: ${y} → …${metin.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ')}…`);
  }
}

// Geliştirici kodu silinince geriye kalan da tip denetiminden geçmeli.
const kopya = 'dist/oyuncu-kaynak';
rmSync(kopya, { recursive: true, force: true });
mkdirSync(kopya, { recursive: true });
cpSync('src', join(kopya, 'src'), { recursive: true });
if (surum === 'oyuncu') rmSync(join(kopya, 'src/mantik/admin.ts'));
rmSync(join(kopya, 'src/mantik/sahteSteam.ts'));
rmSync(join(kopya, 'src/mantik/ornekSiralama.ts'));
if (surum === 'oyuncu') rmSync(join(kopya, 'src/cizim/envanter/admin.ts'));
for (const d of dosyalar(join(kopya, 'src'))) writeFileSync(d, oyuncuyaCevir(d, readFileSync(d, 'utf8'), surum));
for (const d of dosyalar('gorseller').filter((x) => x.endsWith('.json'))) cpSync(d, join(kopya, d));
const ayar = JSON.parse(readFileSync('tsconfig.json', 'utf8')) as Record<string, unknown>;
writeFileSync(join(kopya, 'tsconfig.json'), JSON.stringify({ ...ayar, include: ['src'] }));
try {
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '-p', kopya], { stdio: 'pipe' });
} catch (hata) {
  bulunan.push(`tip denetimi: ${String((hata as { stdout?: Buffer }).stdout).slice(0, 2000)}`);
}
rmSync(kopya, { recursive: true, force: true });

if (bulunan.length > 0) {
  console.error(`Oyuncu derlemesinde geliştirici kodu kalmış:\n${bulunan.join('\n')}`);
  process.exit(1);
}
console.log(`${surum === 'deneme' ? 'Deneme' : 'Oyuncu'} derlemesi temiz: ${bakilan} dosyaya bakıldı.`);
