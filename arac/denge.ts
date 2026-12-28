/**
 * Denge simülasyonu: `npm run denge -- [deneme] [destek1,destek2]`. Oyunun kendi kodunu penceresiz çalıştırır.
 * 1) Sıfırdan başlayan bir oyuncu sektörü bitirene kadar oynar, sandık açar, iyi eşyayı takar.
 * 2) Her bölüm, o oyuncunun bölümü ilk geçtiği andaki gücüyle tekrar tekrar denenir.
 */
import { BOLUM_SAYISI, bolumBul, bolumYazisi } from '../src/mantik/bolum';
import { destekBedeli, VARSAYILAN_DESTEKLER, type DestekSecimi, type DestekSeviyeleri } from '../src/mantik/destek';
import { esyaOzellikleri, YUVALAR } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { DAL_DUGUMLERI, DALLAR, seviyesi, type HayatBonusu } from '../src/mantik/hayat';
import type { Ozellikler } from '../src/mantik/formuller';
import { yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import { agac, bosPuan, savasYetenekleri, type SavasYetenekleri, type Yetenek } from '../src/mantik/yetenek';
import veri from '../src/veri/savas.json';

const DENEME = Number(process.argv[2] ?? 200);
const destekler = (process.argv[3]?.split(',') ?? VARSAYILAN_DESTEKLER) as unknown as DestekSecimi;
const ADIM = 0.05;
const EN_COK_SAAT = 80;
const yuzde = (x: number) => `%${(x * 100).toFixed(0)}`;

/** Aynı yuvada iki eşyadan iyisi: tek ana özelliği büyük olan. */
const deger = (e: Parameters<typeof esyaOzellikleri>[0]) => Object.values(esyaOzellikleri(e))[0]!;

/** Sıradan bir oyuncu gibi puan dağıtır: önce açık aktif, sonra pasifler sırayla. */
function puanDagit(oyun: Oyun): void {
  const { kademeler, usta } = agac('avci');
  const y = oyun.yetenek;
  while (bosPuan(y, oyun.seviye) > 0) {
    const adaylar: Yetenek[] = [usta[0]!, ...kademeler.flatMap((k) => k.pasif), 'seri_atis', 'plazma_mizragi'];
    // Zinciri açmak için 1 puan yeten aktifler
    for (const id of ['kacis', 'asiri_yuk'] as const) if (!y.puan[id]) adaylar.push(id);
    adaylar.sort((a, b) => (y.puan[a] ?? 0) - (y.puan[b] ?? 0));
    if (!adaylar.some((id) => oyun.yetenekArtir(id).tamam)) return;
  }
  if (oyun.acikYuva > 1) {
    if (y.puan.plazma_mizragi && !y.yuvalar.includes('plazma_mizragi')) oyun.yetenekKusan(1, 'plazma_mizragi');
  } else if (y.puan.plazma_mizragi && y.yuvalar[0] !== 'plazma_mizragi') oyun.yetenekKusan(0, 'plazma_mizragi');
}

/** Önce kök, sonra Savaş ve Dayanıklılık ağırlıklı, en ucuz düğümden başlayarak. */
const DAL_SIRASI = ['savas', 'dayaniklilik', 'zenginlik', 'kesif', 'filo', 'atolye'];
const ALIM_SIRASI = [...DAL_DUGUMLERI].sort((a, b) =>
  a.halka - b.halka || DAL_SIRASI.indexOf(DALLAR[a.dal]!.ad) - DAL_SIRASI.indexOf(DALLAR[b.dal]!.ad));
function agaciGelistir(oyun: Oyun): void {
  if (!seviyesi(oyun.durum.hayat, 'kok') && !oyun.dugumAl('kok').tamam) return;
  while (ALIM_SIRASI.some((d) => oyun.dugumAl(d.id).tamam));
}

async function sandiklariAc(oyun: Oyun): Promise<void> {
  const { depo, durum } = oyun;
  for (const tur of ['boss', 'normal'] as const) while (durum.sandiklar[tur].length > 0) await depo.sandikAc(tur);
  for (const yuva of YUVALAR) {
    const takili = durum.kusanilan.avci?.[yuva];
    const [iyi] = durum.canta.filter((e) => e.yuva === yuva).sort((a, b) => deger(b) - deger(a));
    if (iyi && (!takili || deger(iyi) > deger(takili))) depo.kusan(iyi.id);
  }
  for (const e of [...durum.canta]) await depo.parcala(e.id);
  oyun.gucuYenile();
}

async function oyna(tohum: number) {
  let no = 0;
  const kaynak = new YerelKaynak(rastgeleKur(tohum + 99), () => String(no++));
  const oyun = new Oyun({ ...yeniDurum(0), destekler, otomatikAcma: false }, rastgeleKur(tohum), kaynak);
  const gecis = new Map<number, { saat: number; seviye: number; guc: Ozellikler; yetenek: SavasYetenekleri; destekSeviye: DestekSeviyeleri; hayat: HayatBonusu }>();
  let sure = 0;
  let yenilgi = 0;
  while (!gecis.has(BOLUM_SAYISI - 1) && sure < EN_COK_SAAT * 3600) {
    const suruyordu = oyun.savas.sonuc === 'suruyor';
    oyun.ilerle(ADIM);
    sure += ADIM;
    if (oyun.depo.islem) {
      await oyun.depo.islem;
      await sandiklariAc(oyun);
    }
    if (bosPuan(oyun.yetenek, oyun.seviye) > 0) puanDagit(oyun);
    if (sure % 60 < ADIM) agaciGelistir(oyun);
    // Elindeki altın bedelin 2 katını geçince desteği geliştirir, hepsini harcamaz.
    for (const d of destekler) {
      if (oyun.durum.altin > 2 * destekBedeli(oyun.durum.destekSeviye[d]).altin) oyun.destekGelistir(d);
    }
    if (!suruyordu) continue;
    if (oyun.savas.bitti('yenildi')) yenilgi++;
    const { n } = oyun.durum;
    if (oyun.savas.bitti('kazandi') && !gecis.has(n)) {
      gecis.set(n, { saat: sure / 3600, seviye: oyun.seviye, guc: oyun.savas.oyuncu, yetenek: savasYetenekleri(agac('avci'), oyun.yetenek), destekSeviye: { ...oyun.durum.destekSeviye }, hayat: oyun.hayat });
    }
  }
  return { oyun, gecis, sure, yenilgi };
}

const hayatOzu = (oyun: Oyun) => DAL_DUGUMLERI.reduce((t, d) => t + d.oz * seviyesi(oyun.durum.hayat, d.id), 0);

console.log('Destekler:', destekler.join(' + '));
const oyunlar = await Promise.all([1, 2, 3].map(oyna));
const { gecis } = oyunlar[0]!;

let hedefDisi = 0;
const satirlar = [];
for (const [n, { saat, seviye, guc, yetenek, destekSeviye, hayat }] of gecis) {
  let sure = 0, kalan = 0, kazanan = 0;
  for (let i = 0; i < DENEME; i++) {
    const s = new Savas(n, guc, rastgeleKur(n * 100_003 + i), destekler, yetenek);
    s.destekSeviyeleri = destekSeviye;
    s.hayat = hayat;
    while (s.sonuc === 'suruyor' && s.sure < 600) s.ilerle(ADIM);
    if (s.sonuc !== 'kazandi') continue;
    kazanan++;
    sure += s.sure;
    kalan += s.can / guc.can;
  }
  const [enAz, enCok] = veri.hedefSureler[bolumBul(n).tur] as [number, number];
  const ort = sure / kazanan;
  const uygun = ort >= enAz && ort <= enCok;
  if (!uygun) hedefDisi++;
  satirlar.push({
    bölüm: bolumYazisi(n), oda: bolumBul(n).tur, 'ilk geçiş sa': +saat.toFixed(1), seviye, saldırı: +guc.saldiri.toFixed(1),
    can: Math.round(guc.can), 'süre sn': +ort.toFixed(0), hedef: `${enAz}-${enCok}`,
    'kalan can': kazanan ? yuzde(kalan / kazanan) : '-', ölüm: yuzde(1 - kazanan / DENEME), sonuç: uygun ? 'uygun' : 'HEDEF DIŞI',
  });
}
console.table(satirlar);
console.log(`Hedef süre dışında kalan bölüm: ${hedefDisi}/${BOLUM_SAYISI}`);
for (const { oyun, gecis: g, sure, yenilgi } of oyunlar) {
  const { altin, yasamOzu, materyal } = oyun.durum;
  console.log(
    `Sektör ${g.has(BOLUM_SAYISI - 1) ? 'bitti' : 'BİTMEDİ'}: ${(sure / 3600).toFixed(1)} saat (hedef 24 saatlik kazanç = 2 gün), ` +
      `seviye ${oyun.seviye} (hedef 35), ${yenilgi} yenilgi, altın ${Math.round(altin)}, öz ${yasamOzu}, ağaçta ${hayatOzu(oyun)} öz, ${JSON.stringify(materyal)}`,
  );
}
