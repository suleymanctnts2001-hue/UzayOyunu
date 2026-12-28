/** Denge simülasyonu: `npm run denge`. Oyunun savaş kodunu penceresiz çalıştırır. */
import { BOLUM_SAYISI, bolumBul, bolumYazisi } from '../src/mantik/bolum';
import { VARSAYILAN_DESTEKLER, type Destek, type DestekSecimi } from '../src/mantik/destek';
import { yeniDurum } from '../src/mantik/kayit';
import { beklenenSeviye, oyuncuOzellikleri } from '../src/mantik/gelisimProfili';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import veri from '../src/veri/savas.json';
import siniflar from '../src/veri/siniflar.json';

const DENEME = Number(process.argv[2] ?? 400);
const ADIM = 0.05;
const EN_UZUN = 600;
const yuzde = (x: number) => `%${(x * 100).toFixed(0)}`;

const destekler = (process.argv[3]?.split(',') ?? VARSAYILAN_DESTEKLER) as Destek[];
console.log('Destekler:', destekler.join(' + '));

let hedefDisi = 0;
const satirlar = [];
for (let n = 0; n < BOLUM_SAYISI; n++) {
  const oyuncu = oyuncuOzellikleri(siniflar.avci.temel, beklenenSeviye(n));
  let sure = 0, kalan = 0, kazanan = 0;
  for (let i = 0; i < DENEME; i++) {
    const s = new Savas(n, oyuncu, rastgeleKur(n * 100_003 + i), destekler);
    while (s.sonuc === 'suruyor' && s.sure < EN_UZUN) s.ilerle(ADIM);
    if (s.sonuc !== 'kazandi') continue;
    kazanan++;
    sure += s.sure;
    kalan += s.can / oyuncu.can;
  }
  const [enAz, enCok] = veri.hedefSureler[bolumBul(n).tur] as [number, number];
  const ort = sure / kazanan;
  const uygun = ort >= enAz && ort <= enCok;
  if (!uygun) hedefDisi++;
  satirlar.push({
    bölüm: bolumYazisi(n), oda: bolumBul(n).tur, seviye: beklenenSeviye(n), saldırı: +oyuncu.saldiri.toFixed(1),
    'süre sn': +ort.toFixed(1), hedef: `${enAz}-${enCok}`, 'kalan can': kazanan ? yuzde(kalan / kazanan) : '-',
    'ölüm': yuzde(1 - kazanan / DENEME), sonuç: uygun ? 'uygun' : 'HEDEF DIŞI',
  });
}
console.table(satirlar);

console.log(`Hedef süre dışında kalan bölüm: ${hedefDisi}/${BOLUM_SAYISI}`);

/** Sıfırdan başlayan oyuncu, tecrübe kazanarak sektörü ne kadar sürede bitirir? */
const oyun = new Oyun({ ...yeniDurum(0), destekler: destekler as unknown as DestekSecimi }, rastgeleKur(1));
let sure = 0, yenilgi = 0, bitti = false;
const EN_COK_SAAT = 60;
const ilkGelis = new Map<number, string>();
while (!bitti && sure < EN_COK_SAAT * 3600) {
  const once = oyun.savas.sonuc;
  const { n } = oyun.durum;
  if (!ilkGelis.has(n)) ilkGelis.set(n, `${(sure / 3600).toFixed(1)} sa, sv ${oyun.seviye}`);
  oyun.ilerle(ADIM);
  sure += ADIM;
  if (once === 'suruyor' && oyun.savas.sonuc === 'yenildi') yenilgi++;
  bitti = n === BOLUM_SAYISI - 1 && oyun.savas.sonuc === 'kazandi';
}
const { durum } = oyun;
console.log('İlk varış:', [4, 9, 14, 19, 24, 29].map((n) => `${bolumYazisi(n)}: ${ilkGelis.get(n) ?? '-'}`).join(' | '));
console.log(`Sektör ${bitti ? 'bitti' : 'BİTMEDİ'}: ${(sure / 3600).toFixed(1)} saat (hedef 24 saatlik kazanç = 2 gün), seviye ${oyun.seviye} (hedef 35), ${yenilgi} yenilgi`);
console.log(`Altın ${Math.round(durum.altin)}, öz ${durum.yasamOzu}, materyal ${JSON.stringify(durum.materyal)}`);
