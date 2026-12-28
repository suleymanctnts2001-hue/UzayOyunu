/** Denge simülasyonu: `npm run denge`. Oyunun savaş kodunu penceresiz çalıştırır. */
import { BOLUM_SAYISI, bolumBul, bolumYazisi } from '../src/mantik/bolum';
import { beklenenOzellikler, beklenenSeviye } from '../src/mantik/gelisimProfili';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import veri from '../src/veri/savas.json';
import siniflar from '../src/veri/siniflar.json';

const DENEME = Number(process.argv[2] ?? 400);
const ADIM = 0.05;
const EN_UZUN = 600;
const yuzde = (x: number) => `%${(x * 100).toFixed(0)}`;

let hedefDisi = 0;
const satirlar = [];
for (let n = 0; n < BOLUM_SAYISI; n++) {
  const oyuncu = beklenenOzellikler(siniflar.avci.temel, n);
  let sure = 0, kalan = 0, kazanan = 0;
  for (let i = 0; i < DENEME; i++) {
    const s = new Savas(n, oyuncu, rastgeleKur(n * 100_003 + i));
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

let toplam = 0, yenilgi = 0;
const TUR = 40;
for (let i = 0; i < TUR; i++) {
  const oyun = new Oyun(rastgeleKur(i));
  let sonNo = 0;
  while (!(oyun.n === BOLUM_SAYISI - 1 && oyun.savas.sonuc === 'kazandi') && toplam < TUR * 36_000) {
    oyun.ilerle(ADIM);
    toplam += ADIM;
    const no = oyun.goruntu().savasNo;
    if (oyun.savas.sonuc === 'yenildi' && no !== sonNo) { yenilgi++; sonNo = no; }
  }
}
console.log(`Hedef süre dışında kalan bölüm: ${hedefDisi}/${BOLUM_SAYISI}`);
console.log(`Baştan sona: ortalama ${(toplam / TUR / 60).toFixed(1)} dakika, ${(yenilgi / TUR).toFixed(1)} yenilgi (güç beklenen eğriyi izlerse)`);
