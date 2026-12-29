// Arkadaş denemesinde sıralamayı canlandıran 10 oyuncu (dokuman/SUNUCU.md). `siralama.mjs` başlatır, Steam'e geçince gerekmez.
// Gerçek oyuncular gibi ad alır ve skor gönderir. Oyun paketine girmez.
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { kayitCoz, SEZON, type OyunDurumu } from '../src/mantik/kayit';
import { skorlar, supheler } from '../src/mantik/siralama';
import { Bot } from './bot';

const ADLAR = ['Cenk', 'Emre', 'Zeynep', 'Kaan34', 'Burak', 'Elif', 'Mert07', 'Deniz', 'Selin', 'Barış'];
const DOSYA = process.env['BOT_DOSYASI'] ?? 'botlar.json';
const ADRES = `http://127.0.0.1:${process.env['SIRALAMA_KAPISI'] ?? 8090}/api`;
const SAAT = 3_600_000;
/** Bir oyuncunun skorları bu aralıkla gider, sunucunun dakikalık istek sınırı aşılmaz. */
const SKOR_ARASI = 180_000;

interface Kayit {
  id: string;
  anahtar: string;
  ad: string;
  /** Oyunu şu an açık mı, ne zaman değişecek? */
  acik: boolean;
  degisim: number;
  durum: OyunDurumu | null;
}
const yeniKayit = (ad: string): Kayit => ({ id: randomUUID(), anahtar: randomBytes(32).toString('hex'), ad, acik: true, degisim: Date.now() + (1 + Math.random() * 3) * SAAT, durum: null });
const durumCoz = (ham: OyunDurumu | null) => {
  const durum = ham && kayitCoz(JSON.stringify(ham));
  return durum && durum.sezon === SEZON ? durum : null; // Yeni sezonda onlar da baştan başlar
};
function oku(): Kayit[] {
  try {
    return (JSON.parse(readFileSync(DOSYA, 'utf8')) as Kayit[]).map((k) => ({ ...k, durum: durumCoz(k.durum) }));
  } catch (hata) {
    if ((hata as NodeJS.ErrnoException).code !== 'ENOENT') throw hata;
    return ADLAR.map(yeniKayit);
  }
}
const oyuncular = oku().map((k, i) => {
  const bot = new Bot(k.durum, Math.floor(Math.random() * 2 ** 31), Date.now());
  k.durum = bot.oyun.durum;
  return { k, bot, sonraki: Date.now() + (k.acik ? 5000 + i * 6000 : 0), gonderilen: {} as Record<string, number>, kayitli: false };
});
type Oyuncu = (typeof oyuncular)[number];

function kaydet(): void {
  writeFileSync(`${DOSYA}.gecici`, JSON.stringify(oyuncular.map(({ k }) => k)), { flush: true });
  renameSync(`${DOSYA}.gecici`, DOSYA);
}

async function yolla({ k }: Oyuncu, yol: string, icerik: object): Promise<number> {
  const y = await fetch(`${ADRES}/${yol}`, { method: 'POST', body: JSON.stringify({ id: k.id, anahtar: k.anahtar, bot: process.env['BOT_ANAHTARI'], ...icerik }) });
  await y.arrayBuffer();
  return y.status;
}
async function skorGonder(o: Oyuncu): Promise<void> {
  if (!o.kayitli) {
    let kod = await yolla(o, 'isim', { ad: o.k.ad });
    // Bu adı gerçek bir oyuncu almışsa sonuna sayı gelir
    for (let i = 0; kod === 409 && i < 5; i++) kod = await yolla(o, 'isim', { ad: (o.k.ad = `${o.k.ad.replace(/\d+$/, '')}${10 + Math.floor(Math.random() * 90)}`) });
    if (kod !== 200) return;
    o.kayitli = true;
  }
  const { durum } = o.bot.oyun;
  if (supheler(durum.istatistik, Date.now()).length > 0) return;
  for (const { liste, puan, ek } of skorlar(durum)) {
    if (o.gonderilen[liste] === puan) continue;
    if ((await yolla(o, 'skor', { liste, puan, ek, sezon: SEZON })) !== 200) return;
    o.gonderilen[liste] = puan;
  }
}

let son = Date.now();
let sonKayit = son;
async function adim(): Promise<void> {
  const simdi = Date.now();
  const gecen = Math.min(5, Math.max(0, (simdi - son) / 1000));
  son = simdi;
  for (const o of oyuncular) {
    const { k, bot } = o;
    if (simdi >= k.degisim) {
      k.acik = !k.acik;
      k.degisim = simdi + (k.acik ? 0.5 + Math.random() * 4 : 0.5 + Math.random() * 7) * SAAT;
    }
    if (!k.acik) continue;
    bot.oyun.zamaniIsle(simdi); // Kapalı kaldığı sürenin kazancı oyundaki gibi işlenir
    await bot.oyna(gecen);
    if (simdi < o.sonraki) continue;
    o.sonraki = simdi + SKOR_ARASI * (0.8 + Math.random() * 0.4);
    await skorGonder(o).catch(() => {}); // Sunucu yanıt vermedi, sonraki turda yeniden
  }
  if (simdi - sonKayit > 60_000) {
    sonKayit = simdi;
    kaydet();
  }
}
for (const x of ['SIGTERM', 'SIGINT'] as const) process.on(x, () => { kaydet(); process.exit(0); });
process.on('disconnect', () => { kaydet(); process.exit(0); }); // Sıralama sunucusu kapandı
console.log(`${oyuncular.length} deneme oyuncusu oynuyor`);
for (;;) {
  await adim();
  await new Promise((tamam) => setTimeout(tamam, 1000));
}
