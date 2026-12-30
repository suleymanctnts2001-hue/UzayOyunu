/**
 * Denge simülasyonu: `npm run denge -- [deneme] [destek1,destek2] [tohum]`. Oyunun kendi kodunu penceresiz çalıştırır.
 * 1) Sıfırdan başlayan bir oyuncu sektörü bitirene kadar oynar, sandık açar, iyi eşyayı takar.
 * IKILI=1 ile bütün destek ikilileri aynı güçte karşılaştırılır.
 * ZAMAN=dosya.json ile tek tohumun saat saat gelişimi yazılır: seviye, derece, birleştirme, boss yenilgileri.
 * DUNYA=1 ile tek tohumun her günkü gücüyle Yıldız Yiyen'e 90 saniyelik saldırının hasarı yazılır.
 * KAPI=dosya.json ile tek tohumun her günkü gemisi yazılır, Kara Delik'te kaçıncı dalgaya ulaştığını `arac/kapiDenge.ts` ölçer. TUR ile birlikte terfiler de sürer.
 * MARKET=al|sat|satdlc|hepsi ile oyuncu Hurdacı'dan alabildiği her şeyi alır, günlük hakkıyla fazla materyalini satar ya da ikisini birden yapar.
 * AVGEMI=dosya.json ile belirli seviyelere ilk varan gemi yazılır, korsanlara verdiği hasarı `arac/avDenge.ts` ölçer.
 * AV=0.25 ile oyuncu açık zamanının bu kadarını Korsan Avı'nda geçirir, parasını AVSIRA sırasıyla mağazada harcar.
 * GEMI=dosya.json ile Zor bitince kayıt yazılır. ORGANIX=dosya.json ile o kayıttan 2. galaksi oynanır: bölüm süreleri, yenilgi, gezegen savaşı ve seviye yazılır.
 * 2) Her bölüm, o oyuncunun bölümü ilk geçtiği andaki gücüyle tekrar tekrar denenir.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { BOLUM_SAYISI, enIleriBolum, Galaksi2, bolumBul, bolumYazisi as yazi, ZORLUK_BOLUMU, ZORLUK_SAYISI } from '../src/mantik/bolum';
import { cevirici } from '../src/dil';
import { bolumSeviyesi } from '../src/mantik/esyaSeviyesi';
import { destekBedeli, DESTEKLER, VARSAYILAN_DESTEKLER, type DestekSecimi, type DestekSeviyeleri } from '../src/mantik/destek';
import { ekipmanEtkisi, type EkipmanEtkisi } from '../src/mantik/ekipman';
import { esyaOzellikleri, YUVALAR } from '../src/mantik/esya';
import { YerelKaynak } from '../src/mantik/esyaKaynagi';
import { DAL_DUGUMLERI, DALLAR, seviyesi, type HayatBonusu } from '../src/mantik/hayat';
import type { KapiGemisi } from './kapiDenge';
import type { Ozellikler } from '../src/mantik/formuller';
import { yeniDurum, type OyunDurumu, type Sinif } from '../src/mantik/kayit';
import { Oyun } from '../src/mantik/oyun';
import { rastgeleKur } from '../src/mantik/rastgele';
import { Savas } from '../src/mantik/savas';
import { agac, agacPasifleri, bosPuan, savasYetenekleri, type Aktif, type PasifTuru, type SavasYetenekleri, type Usta, type Yetenek } from '../src/mantik/yetenek';
import destekVerisi from '../src/veri/destekler.json';
import { birlestirmeAdaylari, seviyeGrubu } from '../src/mantik/uretim';
import { kalanStok, SATILABILIR, satisHakki, satisTutari, yuvaAdedi, type Alim } from '../src/mantik/hurdaci';
import hurdaci from '../src/veri/hurdaci.json';
import { korsanFiyati, korsanStogu, type HaftalikUrun } from '../src/mantik/korsan';
import korsanVerisi from '../src/veri/korsan.json';
import type { AvGemisi } from './avDenge';
import veri from '../src/veri/savas.json';
import siniflar from '../src/veri/siniflar.json';
import yetenekVerisi from '../src/veri/yetenekler.json';
import bossVerisi from '../src/veri/bosslar.json';

const DENEME = Number(process.argv[2] ?? 200);
const destekler = (process.argv[3]?.split(',') ?? VARSAYILAN_DESTEKLER) as unknown as DestekSecimi;
const ADIM = 0.05;
/** SINIF=muhafiz gibi, varsayılan avcı. */
const SINIF = (process.env.SINIF ?? 'avci') as Sinif;
siniflar[SINIF].acik = true; // Seçimi kapalı sınıf da denenebilsin
/** Oyuncunun kuşandığı aktifler, tercih sırasıyla. */
const PLAN: Record<Sinif, { aktif: Aktif[]; usta: Usta }> = {
  avci: { aktif: ['plazma_mizragi', 'seri_atis'], usta: 'cift_atis' },
  muhafiz: { aktif: ['sok_dalgasi', 'ayna_zirh'], usta: 'savas_zirhi' },
  bombaci: { aktif: ['agir_bomba', 'zirh_kiran'], usta: 'yanan_hedef' },
  keskin: { aktif: ['keskin_atis', 'delici_mermi'], usta: 'olumcul_sabir' },
  hayalet: { aktif: ['golge_vurusu', 'zehirli_torpido'], usta: 'arkadan_vurus' },
  firtina: { aktif: ['zincir_simsek', 'simsek_mizragi'], usta: 'firtina_gozu' },
  tasiyici: { aktif: ['drone_salvosu', 'kamikaze_dronlar'], usta: 'drone_komutani' },
};
const plan = { ...PLAN[SINIF], ...(JSON.parse(process.env.PLAN ?? '{}') as object) };
/** URETIM=0 kartları kapatır, etkileri karşılaştırılabilir. */
const URETIM = process.env.URETIM !== '0';
/** Oynanan son bölüm. */
const SON = process.env.ORGANIX ? Galaksi2.son - 1 : BOLUM_SAYISI - 1;
const EN_COK_SAAT = Number(process.env.SAAT ?? 480);
const tohumlar = process.argv[4] ? [Number(process.argv[4])] : [1, 2, 3];
/** Günde 8 saat açık, kalanında en çok 8 saat %50 kazanç. */
const GUNLUK_SAAT = 12;
// Farklı saldırı artışı ve tabanı: SALDIRI=1.022,3
if (process.env.BOSS) process.env.BOSS.split(',').forEach((x, i) => (bossVerisi.bosslar[Math.floor(i / 3)]![i % 3]!.can = Number(x)));
// Sınıf denemesi: TEMEL='{"saldiri":10}', YETENEK='{"sok_dalgasi":{"hasar":3}}'
Object.assign(siniflar[SINIF].temel, JSON.parse(process.env.TEMEL ?? '{}'));
Object.assign(siniflar[SINIF].seviyeArtisi, JSON.parse(process.env.ARTIS ?? '{}'));
for (const [ad, deger] of Object.entries(JSON.parse(process.env.PASIF ?? '{}'))) yetenekVerisi.pasifler[ad as PasifTuru].deger = deger as number;
for (const [ad, deger] of Object.entries(JSON.parse(process.env.YETENEK ?? '{}'))) Object.assign(yetenekVerisi.aktifler[ad as Aktif].etki, deger);
if (process.env.SALDIRI) [veri.formul.saldiriArtis, veri.formul.saldiriTaban] = process.env.SALDIRI.split(',').map(Number) as [number, number];
// Destek denemesi: DESTEK='{"tank":{"can":1}}'
for (const [ad, deger] of Object.entries(JSON.parse(process.env.DESTEK ?? '{}'))) Object.assign(destekVerisi[ad as keyof typeof destekVerisi], deger);
const bolumYazisi = (n: number) => yazi(n, cevirici('tr'));
const yuzde = (x: number) => `%${(x * 100).toFixed(0)}`;

/** Aynı yuvada iki eşyadan iyisi: tek ana özelliği büyük olan. */
const deger = (e: Parameters<typeof esyaOzellikleri>[0]) => Object.values(esyaOzellikleri(e))[0]!;

/** Sıradan bir oyuncu gibi puan dağıtır: önce açık aktif, sonra pasifler sırayla. */
function puanDagit(oyun: Oyun): void {
  const y = oyun.yetenek;
  while (bosPuan(y, oyun.seviye) > 0) {
    const adaylar: Yetenek[] = [plan.usta, ...agacPasifleri(agac(SINIF)), ...plan.aktif];
    adaylar.sort((a, b) => (y.puan[a] ?? 0) - (y.puan[b] ?? 0));
    if (!adaylar.some((id) => oyun.yetenekArtir(id).tamam)) return;
  }
  const istenen = plan.aktif.filter((id) => y.puan[id]).slice(0, oyun.acikYuva);
  if (istenen.some((id) => !y.yuvalar.includes(id))) istenen.forEach((id, i) => oyun.yetenekKusan(i, id));
}

/** Önce kök, sonra Savaş ve Dayanıklılık ağırlıklı, en ucuz düğümden başlayarak. */
const DAL_SIRASI = ['savas', 'dayaniklilik', 'zenginlik', 'kesif', 'filo', 'atolye'];
const ALIM_SIRASI = [...DAL_DUGUMLERI].sort((a, b) =>
  a.halka - b.halka || DAL_SIRASI.indexOf(DALLAR[a.dal]!.ad) - DAL_SIRASI.indexOf(DALLAR[b.dal]!.ad));
function agaciGelistir(oyun: Oyun): void {
  if (!seviyesi(oyun.durum.hayat, 'kok') && !oyun.dugumAl('kok').tamam) return;
  while (ALIM_SIRASI.some((d) => oyun.dugumAl(d.id).tamam));
}

/** Takılı eşyanın boş yuvalarına kart basar. */
async function kartBas(oyun: Oyun): Promise<void> {
  const { depo, durum } = oyun;
  const { seviye } = oyun;
  const takili = () => durum.kusanilan[SINIF] ?? {};
  // Kartlar önce uzun süre kalacak Epik ve Efsanevi parçalara
  for (const e of Object.values(takili()).sort((a, b) => b.nadirlik - a.nadirlik)) {
    while (e.seviye > seviye - 10 && e.nadirlik >= 2 && (await depo.kartBas(e.id, true)).tamam);
  }
}
let birlesen = 0;
const ustDerece = [0, 0]; // Kadim ve Kozmik
/** ZAMAN için kayıt. İlk'ler saat, dereceler 0 Sıradan … 6 Kozmik. */
const zaman = {
  saat: 0, seviye: {} as Record<number, number>, bolum: {} as Record<number, number>, ilkDerece: {} as Record<number, number>,
  sandik: { normal: 0, boss: 0 }, sandiktan: [0, 0, 0, 0, 0, 0, 0], /** Düşen eşya hemen takılabiliyor mu: evet, hayır */ takilir: [0, 0], deneme: {} as Record<number, number>, tutan: {} as Record<number, number>,
  yenilgi: {} as Record<number, number>, saatlik: [] as { s: number; seviye: number; n: number; saldiri: number; can: number; altin: number; materyal: object; destek: number[]; kazanilan: number; derece: number[] }[],
};
const dereceGoruldu = (nadirlik: number) => { zaman.ilkDerece[nadirlik] ??= zaman.saat; };

/** Aynı gruptan 9 eşya biriktirir, şanslı basamakları da dener, iki gruptan eskileri parçalar. */
async function birlestirVeParcala(oyun: Oyun): Promise<void> {
  const { depo, durum } = oyun;
  const son = seviyeGrubu(bolumSeviyesi(enIleriBolum(durum)));
  for (let nadirlik = 0; nadirlik < 6; nadirlik++) {
    for (let grup = Math.max(0, son - 1); grup <= son; grup++) {
      for (;;) {
        const adaylar = birlestirmeAdaylari(durum.canta, grup, nadirlik).slice(0, 9).map((e) => e.id);
        if (adaylar.length < 9) break;
        const sonuc = await depo.birlestir(adaylar);
        if (!sonuc.tamam) break;
        zaman.deneme[nadirlik] = (zaman.deneme[nadirlik] ?? 0) + 1;
        birlesen++;
        const { esya } = sonuc;
        if (!esya) continue;
        zaman.tutan[nadirlik] = (zaman.tutan[nadirlik] ?? 0) + 1;
        dereceGoruldu(esya.nadirlik);
        if (esya.nadirlik > 4) ustDerece[esya.nadirlik - 5]!++;
        const eski = durum.kusanilan[SINIF]?.[esya.yuva];
        if (!eski || deger(esya) > deger(eski)) depo.kusan(esya.id);
      }
    }
  }
  for (const e of [...durum.canta]) if (seviyeGrubu(e.seviye) < son - 1) await depo.parcala(e.id);
}

async function sandiklariAc(oyun: Oyun): Promise<void> {
  const { depo, durum } = oyun;
  for (const tur of ['boss', 'normal'] as const) while (durum.sandiklar[tur].length > 0) {
    const sonuc = await depo.sandikAc(tur);
    if (!sonuc.tamam) break;
    zaman.sandik[tur]++;
    zaman.sandiktan[sonuc.esya.nadirlik]!++;
    zaman.takilir[sonuc.esya.seviye <= oyun.seviye ? 0 : 1]!++;
    dereceGoruldu(sonuc.esya.nadirlik);
  }
  for (const yuva of YUVALAR) {
    const takili = durum.kusanilan[SINIF]?.[yuva];
    const [iyi] = durum.canta.filter((e) => e.yuva === yuva && e.seviye <= oyun.seviye).sort((a, b) => deger(b) - deger(a));
    if (iyi && (!takili || deger(iyi) > deger(takili))) depo.kusan(iyi.id);
  }
  if (URETIM) await kartBas(oyun);
  await birlestirVeParcala(oyun);
  oyun.gucuYenile();
}

const MARKET = process.env.MARKET ?? 'hic';
// Haftalık stok denemesi: STOK='{"yasamOzu":1}'
for (const [ad, stok] of Object.entries(JSON.parse(process.env.STOK ?? '{}'))) hurdaci.materyal[ad as keyof typeof hurdaci.materyal].stok = stok as number;
/** Oyuncu haftanın bir gününde başlar, tohuma göre değişir. Oyunun 12 saati takvimde bir gündür. */
const marketAni = (saat: number, tohum: number) => (4 + (tohum * 3) % 7) * 86_400_000 + 6 * 3_600_000 + (saat / GUNLUK_SAAT) * 86_400_000;
/** Satarken elde bırakılan: desteklere ve yuvalara lazım olanı satmaz. */
const YEDEK = { disli: 100, kristalMavi: 40, kristalMor: 20, kart: 4 };

/** Yarım saatte bir markete bakar. `hesap`: harcanan ve satıştan gelen altın, alınan ürünler. */
function marketeUgra(oyun: Oyun, saat: number, tohum: number, hesap: { harcanan: number; satis: number; alinan: Record<string, number> }): void {
  const { durum } = oyun;
  oyun.hurdaciSaati = () => marketAni(saat, tohum);
  oyun.pazarAcik = MARKET === 'satdlc' || MARKET === 'hepsi';
  oyun.hurdaciyaBak();
  const tezgah = durum.hurdaci.tezgah!;
  if (MARKET !== 'al') {
    while (durum.hurdaci.satilan.length < satisHakki(oyun.pazarAcik)) {
      const [en] = SATILABILIR.map((ad) => {
        const adet = Math.min(yuvaAdedi(ad), (durum.materyal[ad] ?? 0) - (YEDEK[ad as keyof typeof YEDEK] ?? YEDEK.kart));
        return { ad, adet, altin: adet > 0 ? satisTutari(ad, adet, tezgah.sv, true).alacak : 0 };
      }).sort((a, b) => b.altin - a.altin);
      if (!en || en.adet < 1) break;
      const sonuc = oyun.hurdaciyaSat({ hafta: tezgah.hafta, sira: durum.hurdaci.satilan.length, ad: en.ad, adet: en.adet });
      if (!sonuc.tamam) break;
      hesap.satis += sonuc.altin;
    }
  }
  if (MARKET !== 'al' && MARKET !== 'hepsi') return;
  const al = (ad: string, alim: Alim) => {
    const once = durum.altin;
    if (!oyun.hurdacidanAl(alim).tamam) return false;
    hesap.harcanan += once - durum.altin;
    hesap.alinan[ad] = (hesap.alinan[ad] ?? 0) + 1;
    return true;
  };
  for (const urun of ['yasamOzu', 'kart', 'disli', 'kristalMor', 'kristalMavi'] as const) while (al(urun, { hafta: tezgah.hafta, urun, kalan: kalanStok(tezgah, urun) }));
  // Seviyesine yakın kötü eşyaya altın harcamaz, takılıdan iyiyse alır
  tezgah.esyalar.forEach(({ esya }, i) => {
    const takili = durum.kusanilan[SINIF]?.[esya.yuva];
    if (esya.seviye <= oyun.seviye && (!takili || deger(esya) > deger(takili)) && al('esya', { hafta: tezgah.hafta, esya: i })) depoyaTak(oyun, esya.id);
  });
}
const depoyaTak = (oyun: Oyun, id: string) => { oyun.depo.kusan(id); oyun.gucuYenile(); };

/** Açık geçen 8 saatin avda geçen payı. Kalan 4 saat kapalı kazançtır, av ona dokunmaz. */
const AV = Number(process.env.AV ?? 0);
const AVSIRA = (process.env.AVSIRA ?? 'yasamOzu,yagmaKarti,amiralSandigi,setParcasi,korsanSandigi,veriKarti').split(',') as HaftalikUrun[];
const AV_PARASI = Number(process.env.AVPARA ?? 42); // Ortalama oyuncunun saatlik parası, `arac/avDenge.ts` ölçer
for (const [ad, stok] of Object.entries(JSON.parse(process.env.AVSTOK ?? '{}'))) korsanVerisi.magaza.haftalik[ad as HaftalikUrun].stok = stok as number;
const avHesabi: Record<string, number> = {};
/** Bir günün avı: savaş durur, para ortalamadan gelir. Amiral Gemisi'nin sandığı saatte 0,074 kez çıkar. */
async function avaCik(oyun: Oyun, saat: number, tohum: number, r: () => number): Promise<void> {
  const { korsan } = oyun.durum;
  const avSaati = 8 * AV;
  korsan.para += Math.round(AV_PARASI * avSaati);
  if (r() < avSaati * 0.074) korsan.sandik++;
  oyun.hurdaciSaati = () => marketAni(saat, tohum);
  oyun.korsanGoruntusu();
  const once = oyun.durum.canta.length;
  for (const urun of AVSIRA) {
    while (korsan.para >= korsanFiyati(urun) && korsanStogu(korsan, urun) > 0) {
      const yuva = YUVALAR.filter((y) => !y.endsWith('Silah')).sort((a, b) => (oyun.durum.kusanilan[SINIF]?.[a] ? deger(oyun.durum.kusanilan[SINIF]![a]!) : 0) - (oyun.durum.kusanilan[SINIF]?.[b] ? deger(oyun.durum.kusanilan[SINIF]![b]!) : 0))[0]!;
      if (!oyun.korsandanAl({ urun, kalan: korsanStogu(korsan, urun), ...(urun === 'setParcasi' && { yuva }) }).tamam) break;
      avHesabi[urun] = (avHesabi[urun] ?? 0) + 1;
    }
  }
  if (oyun.durum.canta.length > once) await sandiklariAc(oyun);
}

/** AVGEMI için gemiler. */
const AV_SEVIYELERI = process.env.ORGANIX ? [105, 110, 112] : [1, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 85, 95, 99];
const avGemileri: AvGemisi[] = [];

/** O günkü gemiyle Yıldız Yiyen'e saldırıların ortalaması. */
function dunyaOlc(oyun: Oyun, gun: number) {
  const { durum } = oyun;
  let hasar = 0, sure = 0;
  const adet = 6;
  for (let i = 0; i < adet; i++) {
    const s = new Savas(durum.enYuksek, oyun.savas.oyuncu, rastgeleKur(gun * 100 + i), durum.destekler, savasYetenekleri(agac(SINIF), oyun.yetenek), durum.reset, { can: 1e15, kalan: 1e15 });
    s.destekSeviyeleri = durum.destekSeviye;
    s.hayat = oyun.hayat;
    s.ekipman = ekipmanEtkisi(durum.kusanilan[SINIF] ?? {});
    while (s.sonuc === 'suruyor') s.ilerle(ADIM);
    hasar += s.titan!.hasar / adet;
    sure += s.sure / adet;
  }
  console.log(`gün ${gun}\tseviye ${oyun.seviye}\t${bolumYazisi(durum.enYuksek)}\treset ${durum.reset}\tsaldırı ${Math.round(oyun.savas.oyuncu.saldiri)}\thasar ${Math.round(hasar)}\tdayanma ${sure.toFixed(0)} sn`);
}

/** KAPI için her günün gemisi. */
const gemiler: KapiGemisi[] = [];

/** ORGANIX için: bölümün her denemesi. */
const organix = new Map<number, { ilk: number | null; seviye: number; sureler: number[]; yenilgi: number }>();
function organixYaz(oyun: Oyun, sure: number) {
  const { savas, durum } = oyun;
  const k = organix.get(savas.bolum.n) ?? { ilk: null, seviye: 0, sureler: [], yenilgi: 0 };
  organix.set(savas.bolum.n, k);
  if (savas.sonuc === 'yenildi') return void k.yenilgi++;
  k.sureler.push(savas.sure);
  if (k.ilk === null) Object.assign(k, { ilk: sure / 3600, seviye: oyun.seviye, saldiri: savas.oyuncu.saldiri, can: savas.oyuncu.can, esya: Object.values(durum.kusanilan[SINIF] ?? {}).map((e) => e.seviye) });
  if (k.sureler.length === 1) console.log(organixSatiri(savas.bolum.n, k));
}
const organixSatiri = (n: number, k: { ilk: number | null; seviye: number; sureler: number[]; yenilgi: number; saldiri?: number; can?: number; esya?: number[] }) =>
  `${bolumYazisi(n).padEnd(6)} gün ${k.ilk === null ? '-' : (k.ilk / GUNLUK_SAAT).toFixed(1)}\tsv ${k.seviye}\t${k.sureler.length ? ort(k.sureler).toFixed(0) : '-'} sn\tzafer ${k.sureler.length} yenilgi ${k.yenilgi}\tsaldırı ${Math.round(k.saldiri ?? 0)} can ${Math.round(k.can ?? 0)}\teşya ${k.esya ? Math.round(ort(k.esya)) : '-'}`;
const ort = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

async function oyna(tohum: number) {
  let no = 0;
  const kaynak = new YerelKaynak(rastgeleKur(tohum + 99), () => String(no++));
  const oyun = new Oyun(process.env.ORGANIX ? (JSON.parse(readFileSync(process.env.ORGANIX, 'utf8')) as OyunDurumu) : { ...yeniDurum(0), sinif: SINIF, destekler, otomatikAcma: false }, rastgeleKur(tohum), kaynak);
  const gecis = new Map<number, { saat: number; seviye: number; guc: Ozellikler; yetenek: SavasYetenekleri; destekSeviye: DestekSeviyeleri; hayat: HayatBonusu; ekipman: EkipmanEtkisi }>();
  let sure = 0;
  let yenilgi = 0;
  let gun = 0;
  let avGunu = 1;
  const avZari = rastgeleKur(tohum + 777);
  const hesap = { harcanan: 0, satis: 0, alinan: {} as Record<string, number> };
  let oncekiTurlar = 0; // Biten turların süresi
  while (!gecis.has(SON) && sure < EN_COK_SAAT * 3600) {
    const suruyordu = oyun.savas.sonuc === 'suruyor';
    oyun.ilerle(ADIM);
    sure += ADIM;
    zaman.saat = sure / 3600;
    zaman.seviye[oyun.seviye] ??= zaman.saat;
    if (process.env.AVGEMI && oyun.seviye >= (AV_SEVIYELERI[avGemileri.length] ?? Infinity)) {
      const { durum } = oyun;
      avGemileri.push(structuredClone({ sinif: SINIF, seviye: oyun.seviye, n: durum.enYuksek, reset: durum.reset, guc: oyun.savas.oyuncu, yetenek: savasYetenekleri(agac(SINIF), oyun.yetenek), hayat: oyun.hayat, ekipman: ekipmanEtkisi(durum.kusanilan[SINIF] ?? {}), destekler: durum.destekler, destekSeviye: durum.destekSeviye }));
      writeFileSync(process.env.AVGEMI, JSON.stringify(avGemileri));
      if (avGemileri.length === AV_SEVIYELERI.length) process.exit();
    }
    if (AV > 0 && (oncekiTurlar + sure) / 3600 >= avGunu * GUNLUK_SAAT) {
      avGunu++;
      sure += 8 * AV * 3600;
      await avaCik(oyun, (oncekiTurlar + sure) / 3600, tohum, avZari);
    }
    if (process.env.DUNYA && zaman.saat >= gun * GUNLUK_SAAT + 1) dunyaOlc(oyun, gun++);
    if (process.env.KAPI && oncekiTurlar + sure >= gemiler.length * GUNLUK_SAAT * 3600) {
      const { durum } = oyun;
      gemiler.push(structuredClone({ gun: gemiler.length, seviye: oyun.seviye, n: durum.enYuksek, reset: durum.reset, guc: oyun.savas.oyuncu, yetenek: savasYetenekleri(agac(SINIF), oyun.yetenek), hayat: oyun.hayat, ekipman: ekipmanEtkisi(durum.kusanilan[SINIF] ?? {}) }));
      writeFileSync(process.env.KAPI, JSON.stringify(gemiler));
    }
    if (zaman.saat >= zaman.saatlik.length) {
      const { saldiri, can } = oyun.savas.oyuncu;
      zaman.saatlik.push({ s: zaman.saatlik.length, seviye: oyun.seviye, n: oyun.durum.enYuksek, saldiri, can, altin: oyun.durum.altin, materyal: { ...oyun.durum.materyal }, destek: destekler.map((d) => oyun.durum.destekSeviye[d]), kazanilan: oyun.durum.istatistik.tum.altin, derece: Object.values(oyun.durum.kusanilan[SINIF] ?? {}).map((e) => e.nadirlik) });
    }
    if (oyun.depo.islem) {
      await oyun.depo.islem;
      await sandiklariAc(oyun);
    }
    if (bosPuan(oyun.yetenek, oyun.seviye) > 0) puanDagit(oyun);
    if (sure % 60 < ADIM) agaciGelistir(oyun);
    if (MARKET !== 'hic' && sure % 1800 < ADIM) marketeUgra(oyun, (oncekiTurlar + sure) / 3600, tohum, hesap);
    // Elindeki altın bedelin 2 katını geçince desteği geliştirir, hepsini harcamaz.
    for (const d of destekler) {
      if (oyun.durum.altin > 2 * destekBedeli(oyun.durum.destekSeviye[d]).altin) oyun.destekGelistir(d);
    }
    if (!suruyordu) continue;
    if (process.env.ORGANIX && oyun.savas.sonuc !== 'suruyor') organixYaz(oyun, sure);
    if (oyun.savas.bitti('yenildi')) {
      yenilgi++;
      zaman.yenilgi[oyun.durum.n] = (zaman.yenilgi[oyun.durum.n] ?? 0) + 1;
    }
    const { n } = oyun.durum;
    if (oyun.savas.bitti('kazandi') && !gecis.has(n)) {
      zaman.bolum[n] = zaman.saat;
      gecis.set(n, { saat: sure / 3600, seviye: oyun.seviye, guc: oyun.savas.oyuncu, yetenek: savasYetenekleri(agac(SINIF), oyun.yetenek), destekSeviye: { ...oyun.durum.destekSeviye }, hayat: oyun.hayat, ekipman: ekipmanEtkisi(oyun.durum.kusanilan[SINIF] ?? {}) });
      // TUR=2: ilk tur bitince resetler, ölçülen ikinci turdur
      if (n === BOLUM_SAYISI - 1 && oyun.durum.reset + 1 < Number(process.env.TUR ?? 1)) {
        console.log(`${oyun.durum.reset + 1}. tur ${(sure / 3600).toFixed(1)} saat, ağaçta ${hayatOzu(oyun)} öz, altın ${Math.round(oyun.durum.altin)}`);
        await oyun.depo.islem;
        console.log('Reset:', await oyun.resetle());
        gecis.clear();
        oncekiTurlar += sure;
        sure = yenilgi = 0;
      }
    }
  }
  await oyun.depo.islem;
  if (process.env.GEMI) writeFileSync(process.env.GEMI, JSON.stringify(oyun.durum));
  return { oyun, gecis, sure, yenilgi, hesap };
}

const hayatOzu = (oyun: Oyun) => DAL_DUGUMLERI.reduce((t, d) => t + d.oz * seviyesi(oyun.durum.hayat, d.id), 0);

console.log('Destekler:', destekler.join(' + '));
const oyunlar = await Promise.all(tohumlar.map(oyna));
const { gecis } = oyunlar[0]!;
if (process.env.KAPI) process.exit();
if (process.env.GEMI) {
  const { oyun, sure } = oyunlar[0]!;
  console.log(`Zor ${(sure / 3600 / GUNLUK_SAAT).toFixed(1)} günde bitti, seviye ${oyun.seviye}`);
  process.exit();
}
if (process.env.ORGANIX) {
  console.log('\nToplam');
  for (const [n, k] of [...organix].sort((a, b) => a[0] - b[0])) console.log(organixSatiri(n, k));
  console.log(Object.values(oyunlar[0]!.oyun.durum.kusanilan[SINIF] ?? {}).map((e) => `${e.seviye}/${e.nadirlik}`).join(' '));
  console.log(`Son: seviye ${oyunlar[0]!.oyun.seviye}, ${(oyunlar[0]!.sure / 3600 / GUNLUK_SAAT).toFixed(1)} gün`);
  process.exit();
}
if (process.env.ZAMAN) {
  writeFileSync(process.env.ZAMAN, JSON.stringify({ sinif: SINIF, tohum: tohumlar[0], bitti: gecis.has(BOLUM_SAYISI - 1), ...zaman }));
  process.exit();
}

/**
 * IKILI=1: aynı güçteki oyuncuyla bütün 2'li destek seçimlerini 4 durumda karşılaştırır.
 * Güç, bölümün ilk geçildiği andakinden bossta %10, normal bölümde %35 fazladır: ilk geçiş çoğunlukla şanslı bir denemedir.
 */
if (process.env.IKILI) {
  const ikililer = DESTEKLER.flatMap((a, i) => DESTEKLER.slice(i + 1).map((b) => [a, b] as const));
  const tablo = ikililer.map((ikili) => {
    const boss = { kazanan: 0, toplam: 0 };
    const kosu = { sure: 0, altin: 0, can: 0, adet: 0 };
    for (const [n, { guc, yetenek, destekSeviye, hayat, ekipman }] of gecis) {
      const tur = bolumBul(n).tur;
      if (tur === 'ortaboss' || (tur === 'normal' && n % 10 !== 7)) continue;
      const kat = tur === 'boss' ? 1.1 : 1.35;
      const seviye = Math.max(...Object.values(destekSeviye));
      for (let i = 0; i < DENEME; i++) {
        const s = new Savas(n, { ...guc, saldiri: guc.saldiri * kat, can: guc.can * kat }, rastgeleKur(n * 100_003 + i), ikili, yetenek);
        s.destekSeviyeleri = Object.fromEntries(DESTEKLER.map((d) => [d, seviye])) as DestekSeviyeleri;
        s.hayat = hayat;
        s.ekipman = ekipman;
        let kazanc = 0;
        while (s.sonuc === 'suruyor' && s.sure < 600) {
          for (const o of s.ilerle(ADIM)) if (o.tur === 'olum' && o.tip) kazanc += 1 + s.yagma;
        }
        if (tur === 'boss') {
          boss.toplam++;
          boss.kazanan += Number(s.sonuc === 'kazandi');
        } else if (s.sonuc === 'kazandi') {
          kosu.adet++;
          kosu.sure += s.sure;
          kosu.altin += kazanc / (s.sure + veri.bolumArasi);
          kosu.can += s.can / s.oyuncu.can;
        }
      }
    }
    return { ikili: ikili.join('+'), 'boss kazanma': yuzde(boss.kazanan / boss.toplam), 'bölüm sn': +(kosu.sure / kosu.adet).toFixed(1), 'altın hızı': +((kosu.altin / kosu.adet) * 100).toFixed(2), 'kalan can': yuzde(kosu.can / kosu.adet) };
  });
  console.table(tablo);
  process.exit();
}
console.log(`Birleştirme: ${birlesen}, Kadim ${ustDerece[0]}, Kozmik ${ustDerece[1]}`);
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
/** Zorluk bitince beklenen oyuncu seviyesi ve gün, TASARIM.md 1. bölüm. */
const HEDEF = [[35, 6], [65, 16], [95, 30]] as const;
console.table(HEDEF.slice(0, ZORLUK_SAYISI).map(([hedefSeviye, hedefGun], i) => {
  const son = (i + 1) * ZORLUK_BOLUMU - 1;
  const goster = (f: (g: { saat: number; seviye: number }) => number) => oyunlar.map((o) => (o.gecis.has(son) ? f(o.gecis.get(son)!) : '-')).join(' / ');
  return { zorluk: bolumYazisi(son), 'hedef seviye': hedefSeviye, seviye: goster((g) => g.seviye), 'hedef gün': hedefGun, gün: goster((g) => +(g.saat / GUNLUK_SAAT).toFixed(1)) };
}));
for (const { oyun, gecis: g, sure, yenilgi, hesap } of oyunlar) {
  const { altin, yasamOzu, materyal } = oyun.durum;
  console.log(
    `Tur ${g.has(BOLUM_SAYISI - 1) ? 'bitti' : `BİTMEDİ (${bolumYazisi(oyun.durum.enYuksek)})`}: ${(sure / 3600).toFixed(1)} saat, ` +
      `seviye ${oyun.seviye}, ${yenilgi} yenilgi, altın ${Math.round(altin)}, öz ${yasamOzu}, ağaçta ${hayatOzu(oyun)} öz, ${JSON.stringify(materyal)}`,
  );
  console.log('  Duraklar:', [49, 99, 119, 129, 139, 144, 148].map((n) => `${bolumYazisi(n)} ${g.get(n)?.saat.toFixed(0) ?? '-'}`).join(', '));
  if (AV > 0) console.log(`  Av: günde ${8 * AV} saat, kalan para ${oyun.durum.korsan.para}, alınan ${JSON.stringify(avHesabi)}`);
  if (MARKET !== 'hic') console.log(`  Market: kazanılan altın ${Math.round(oyun.durum.istatistik.tum.altin)}, harcanan ${Math.round(hesap.harcanan)}, satıştan ${hesap.satis}, alınan ${JSON.stringify(hesap.alinan)}`);
}
