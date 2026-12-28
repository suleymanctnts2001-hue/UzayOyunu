/**
 * Denge simülasyonu: `npm run denge -- [deneme] [destek1,destek2] [tohum]`. Oyunun kendi kodunu penceresiz çalıştırır.
 * 1) Sıfırdan başlayan bir oyuncu sektörü bitirene kadar oynar, sandık açar, iyi eşyayı takar.
 * 2) Her bölüm, o oyuncunun bölümü ilk geçtiği andaki gücüyle tekrar tekrar denenir.
 */
import { BOLUM_SAYISI, bolumBul, bolumYazisi, SEKTOR_BOLUMU } from '../src/mantik/bolum';
import { destekBedeli, VARSAYILAN_DESTEKLER, type DestekSecimi, type DestekSeviyeleri } from '../src/mantik/destek';
import { ekipmanEtkisi, type EkipmanEtkisi } from '../src/mantik/ekipman';
import { esyaOzellikleri, YUVALAR } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { DAL_DUGUMLERI, DALLAR, seviyesi, type HayatBonusu } from '../src/mantik/hayat';
import { beklenenSeviye } from '../src/mantik/gelisimProfili';
import type { Ozellikler } from '../src/mantik/formuller';
import { yeniDurum } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import { agac, bosPuan, savasYetenekleri, type SavasYetenekleri, type Yetenek } from '../src/mantik/yetenek';
import destekVerisi from '../src/veri/destekler.json';
import { birlestirmeAdaylari } from '../src/mantik/uretim';
import veri from '../src/veri/savas.json';
import sektorler from '../src/veri/sektorler.json';

const DENEME = Number(process.argv[2] ?? 200);
const destekler = (process.argv[3]?.split(',') ?? VARSAYILAN_DESTEKLER) as unknown as DestekSecimi;
const ADIM = 0.05;
/** URETIM=0 üretimi ve kartları kapatır, etkileri karşılaştırılabilir. */
const URETIM = process.env.URETIM !== '0';
const EN_COK_SAAT = Number(process.env.SAAT ?? 480);
const tohumlar = process.argv[4] ? [Number(process.argv[4])] : [1, 2, 3];
/** Günde 8 saat açık, kalanında en çok 8 saat %50 kazanç. */
const GUNLUK_SAAT = 12;
// Farklı saldırı artışlarını denemek için: SALDIRI=1.097,1.03,1.03,1.03,1.03
if (process.env.BOSS) process.env.BOSS.split(',').forEach((x, i) => (sektorler[i]!.boss.can = Number(x)));
if (process.env.SALDIRI) veri.formul.saldiriArtis = process.env.SALDIRI.split(',').map(Number);
// Destek denemesi: DESTEK='{"tank":{"can":1}}'
for (const [ad, deger] of Object.entries(JSON.parse(process.env.DESTEK ?? '{}'))) Object.assign(destekVerisi[ad as keyof typeof destekVerisi], deger);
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

/** Takılı eşyanın boş yuvalarına kart basar, eldekinden iyisi beklenen parçaları üretir. */
async function uretVeBas(oyun: Oyun): Promise<void> {
  const { depo, durum } = oyun;
  const { sektor } = bolumBul(durum.enYuksek);
  const takili = () => durum.kusanilan.avci ?? {};
  for (let i = 0; i < 5; i++) {
    const ilk = depo.uret('gelismis', sektor);
    const sonuc = ilk.tamam ? ilk : depo.uret('temel', sektor);
    if (!sonuc.tamam) break;
    uretilen++;
    const eski = takili()[sonuc.esya.yuva];
    if (!eski || deger(sonuc.esya) > deger(eski)) depo.kusan(sonuc.esya.id);
  }
  // Kartlar önce uzun süre kalacak Epik ve Efsanevi parçalara
  for (const e of Object.values(takili()).sort((a, b) => b.nadirlik - a.nadirlik)) {
    while (e.sektor === sektor && e.nadirlik >= 2 && (await depo.kartBas(e.id, true)).tamam);
  }
}
let uretilen = 0;
let birlesen = 0;

/** O sektörün eşyalarını 9 olana kadar biriktirir, eskileri parçalar. */
async function birlestirVeParcala(oyun: Oyun): Promise<void> {
  const { depo, durum } = oyun;
  const { sektor } = bolumBul(durum.enYuksek);
  for (let nadirlik = 0; nadirlik < 4; nadirlik++) {
    for (;;) {
      const sonuc = await depo.birlestir(birlestirmeAdaylari(durum.canta, sektor, nadirlik).slice(0, 9).map((e) => e.id));
      if (!sonuc.tamam) break;
      birlesen++;
      const eski = durum.kusanilan.avci?.[sonuc.esya.yuva];
      if (!eski || deger(sonuc.esya) > deger(eski)) depo.kusan(sonuc.esya.id);
    }
  }
  for (const e of [...durum.canta]) if (e.sektor < sektor) await depo.parcala(e.id);
}

async function sandiklariAc(oyun: Oyun): Promise<void> {
  const { depo, durum } = oyun;
  for (const tur of ['boss', 'normal'] as const) while (durum.sandiklar[tur].length > 0) await depo.sandikAc(tur);
  for (const yuva of YUVALAR) {
    const takili = durum.kusanilan.avci?.[yuva];
    const [iyi] = durum.canta.filter((e) => e.yuva === yuva).sort((a, b) => deger(b) - deger(a));
    if (iyi && (!takili || deger(iyi) > deger(takili))) depo.kusan(iyi.id);
  }
  if (URETIM) await uretVeBas(oyun);
  await birlestirVeParcala(oyun);
  oyun.gucuYenile();
}

async function oyna(tohum: number) {
  let no = 0;
  const kaynak = new YerelKaynak(rastgeleKur(tohum + 99), () => String(no++));
  const oyun = new Oyun({ ...yeniDurum(0), destekler, otomatikAcma: false }, rastgeleKur(tohum), kaynak);
  const gecis = new Map<number, { saat: number; seviye: number; guc: Ozellikler; yetenek: SavasYetenekleri; destekSeviye: DestekSeviyeleri; hayat: HayatBonusu; ekipman: EkipmanEtkisi }>();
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
      gecis.set(n, { saat: sure / 3600, seviye: oyun.seviye, guc: oyun.savas.oyuncu, yetenek: savasYetenekleri(agac('avci'), oyun.yetenek), destekSeviye: { ...oyun.durum.destekSeviye }, hayat: oyun.hayat, ekipman: ekipmanEtkisi(oyun.durum.kusanilan.avci ?? {}) });
      // TUR=2: ilk tur bitince resetler, ölçülen ikinci turdur
      if (n === BOLUM_SAYISI - 1 && oyun.durum.reset + 1 < Number(process.env.TUR ?? 1)) {
        console.log(`${oyun.durum.reset + 1}. tur ${(sure / 3600).toFixed(1)} saat, ağaçta ${hayatOzu(oyun)} öz, altın ${Math.round(oyun.durum.altin)}`);
        await oyun.depo.islem;
        console.log('Reset:', await oyun.resetle());
        gecis.clear();
        sure = yenilgi = 0;
      }
    }
  }
  return { oyun, gecis, sure, yenilgi };
}

const hayatOzu = (oyun: Oyun) => DAL_DUGUMLERI.reduce((t, d) => t + d.oz * seviyesi(oyun.durum.hayat, d.id), 0);

console.log('Destekler:', destekler.join(' + '));
const oyunlar = await Promise.all(tohumlar.map(oyna));
const { gecis } = oyunlar[0]!;

console.log(`Üretilen: ${uretilen}, birleştirme: ${birlesen}`);
let hedefDisi = 0;
const satirlar = [];
for (const [n, { saat, seviye, guc, yetenek, destekSeviye, hayat, ekipman }] of gecis) {
  let sure = 0, kalan = 0, kazanan = 0;
  for (let i = 0; i < DENEME; i++) {
    const s = new Savas(n, guc, rastgeleKur(n * 100_003 + i), destekler, yetenek);
    s.destekSeviyeleri = destekSeviye;
    s.hayat = hayat;
    s.ekipman = ekipman;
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
if (DENEME > 0) console.table(satirlar);
console.log(`Hedef süre dışında kalan bölüm: ${hedefDisi}/${BOLUM_SAYISI}`);
const HEDEF_GUN = [2, 6, 12, 20, 30];
console.table(HEDEF_GUN.map((hedef, i) => {
  const son = (i + 1) * SEKTOR_BOLUMU - 1;
  const goster = (f: (g: { saat: number; seviye: number }) => number) => oyunlar.map((o) => (o.gecis.has(son) ? f(o.gecis.get(son)!) : '-')).join(' / ');
  // Bir bölümde en çok kaç saat takılındı ve hangisinde
  const takilma = oyunlar.map(({ gecis }) => {
    let [enUzun, yer] = [0, 0];
    for (let n = i * SEKTOR_BOLUMU; n <= son && gecis.has(n); n++) {
      const fark = gecis.get(n)!.saat - (gecis.get(n - 1)?.saat ?? 0);
      if (fark > enUzun) [enUzun, yer] = [fark, n];
    }
    return `${enUzun.toFixed(0)} (${bolumYazisi(yer)})`;
  });
  return { sektör: i + 1, 'takılma sa': takilma.join(' / '), 'hedef gün': hedef, gün: goster((g) => +(g.saat / GUNLUK_SAAT).toFixed(1)), 'hedef seviye': beklenenSeviye(son), seviye: goster((g) => g.seviye) };
}));
for (const { oyun, gecis: g, sure, yenilgi } of oyunlar) {
  const { altin, yasamOzu, materyal } = oyun.durum;
  console.log(
    `Tur ${g.has(BOLUM_SAYISI - 1) ? 'bitti' : `BİTMEDİ (${bolumYazisi(oyun.durum.enYuksek)})`}: ${(sure / 3600).toFixed(1)} saat, ` +
      `seviye ${oyun.seviye}, ${yenilgi} yenilgi, altın ${Math.round(altin)}, öz ${yasamOzu}, ağaçta ${hayatOzu(oyun)} öz, ${JSON.stringify(materyal)}`,
  );
}
