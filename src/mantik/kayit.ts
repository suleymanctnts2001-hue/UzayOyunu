import { korsanCoz, yeniKorsan, type KorsanKaydi } from './korsan';
import { hurdaciCoz, yeniHurdaci, type HurdaciKaydi } from './hurdaci';
import { bagliSandik, bosEtkinlikKaydi, etkinlikKaydiCoz, type EtkinlikKaydi } from './dunyaEtkinligi';
import siniflar from '../veri/siniflar.json';
import { BOLUM_SAYISI, Galaksi2, galaksi2Acik } from './bolum';
import { gecilenleriCoz, type Gecilenler, type Yer } from './galaksi2';
import {
  DESTEK_EN_YUKSEK, DESTEKLER, destekSecimiCoz, ilkDestekSeviyeleri, type DestekSecimi, type DestekSeviyeleri,
} from './destek';
import { eskiTecrubeyiCevir, kartAdi, materyalEkle, MATERYALLER, seviyeEsigi, surumSeviyesi, seviyeBul, type Materyaller } from './ekonomi';
import { beklenenBolum } from './gelisimProfili';
import ekonomi from '../veri/ekonomi.json';
import siralamaVerisi from '../veri/siralama.json';
import esyaVerisi from '../veri/esyalar.json';
import { SETLER, YUVALAR, type EkOzellik, type Esya, type Kusanilan, type SandikTuru } from './esya';
import { eskiSektorSeviyesi, SEVIYELER } from './esyaSeviyesi';
import { hayatCoz, type HayatDurumu } from './hayat';
import { bosRekor, istatistikCoz, yeniIstatistik, type Istatistik } from './istatistik';
import { yetenekCoz, type YetenekDurumu } from './yetenek';

export const KAYIT_SURUMU = 16;
/** Artınca herkes sıfırdan başlar: kayıt ve sıralama yedeklenip boşaltılır, oyuncu adları kalır. */
export const SEZON = siralamaVerisi.sezon;
/** Oynanabilen sınıflar. Yenisi veri dosyasına eklenince buraya kendiliğinden gelir. */
export type Sinif = keyof typeof siniflar;
export const SINIFLAR = Object.keys(siniflar) as Sinif[];

export interface OyunDurumu {
  surum: number;
  sezon: number;
  /** Şimdiye kadar görülen en ileri saat (ms). Saat geri alınırsa kazanç verilmez. */
  sonZaman: number;
  sinif: Sinif;
  /** Sınıf başına toplam tecrübe. */
  tecrube: Partial<Record<Sinif, number>>;
  altin: number;
  yasamOzu: number;
  materyal: Materyaller;
  /** Materyallerin çantadaki gözleri. */
  materyalGoz: Materyaller;
  /** Oynanan bölüm. 150 ve sonrası 2. galaksidir ve diske numarayla değil yeriyle yazılır (`kayitMetni`). */
  n: number;
  /** Öteki sınıfların bırakıldığı bölüm. */
  sinifBolumu: Partial<Record<Sinif, number>>;
  /** 1. galaksinin en ileri bölümü. */
  enYuksek: number;
  /** 2. galaksinin ilerlemesi: gezegen > aşama > geçilen bölüm. */
  galaksi2: Gecilenler;
  /** Bu turda ilk kez yenilen orta ve ana bossların bölümleri. */
  yenilenBosslar: number[];
  /** Son kazanılan bölüm ve ne kadar sürdüğü, kapalıyken kazanç için. */
  kararli: { n: number; sure: number } | null;
  destekler: DestekSecimi;
  destekSeviye: DestekSeviyeleri;
  /** Açıksa kazanınca da yenilince de aynı bölüm yinelenir. */
  kal: boolean;
  canta: Esya[];
  kusanilan: Partial<Record<Sinif, Kusanilan>>;
  /** Dünya Bossu'ndan alınan ve bekleyen ödüller. */
  etkinlik: EtkinlikKaydi;
  hurdaci: HurdaciKaydi;
  /** Korsan parası, av kaydı ve mağaza. */
  korsan: KorsanKaydi;
  /** Açılmamış sandıklar, her biri içindeki eşyanın seviyesiyle. Etkinlikten gelenler eksi işaretlidir. */
  sandiklar: Record<SandikTuru, number[]>;
  otomatikAcma: boolean;
  /** Envanter kapalıyken gelen eşya, menüde kırmızı sayıyla görünür. */
  yeniEsya: number;
  yetenek: Partial<Record<Sinif, YetenekDurumu>>;
  /** Hayat ağacı, bütün sınıflarda ortak ve kalıcı. */
  hayat: HayatDurumu;
  /** Sıralama sayaçları, resette de kalır. */
  istatistik: Istatistik;
  /** Yapılan reset sayısı. Her biri düşmanı ve ödülü %5 artırır. */
  reset: number;
  /** Resette silinmeyen 4 göz (DLC), boş göz null. */
  ozelDepo: (Esya | null)[];
  /** Oyun açıkken geçen saniyeler. Bilgisayar saatine bağlı değildir. */
  sayac: { oynanan: number; sonOtomatik: number; sonSandik: Record<SandikTuru, number> };
}

const bosDepo = () => ({
  canta: [],
  kusanilan: {},
  sandiklar: { normal: [], boss: [] },
  otomatikAcma: true,
  yeniEsya: 0,
  // İlk boss sandığı beklemeden, ilk normal sandık 10 dakikada gelir.
  sayac: { oynanan: 0, sonOtomatik: 0, sonSandik: { normal: 0, boss: -1e9 } },
});

const bosOzelDepo = (): (Esya | null)[] => Array.from({ length: esyaVerisi.ozelDepoYeri }, () => null);

export const yeniDurum = (simdi: number): OyunDurumu => ({
  surum: KAYIT_SURUMU,
  sezon: SEZON,
  sonZaman: simdi,
  sinif: 'avci',
  tecrube: {},
  altin: 0,
  yasamOzu: 0,
  materyal: {},
  materyalGoz: {},
  n: 0,
  sinifBolumu: {},
  enYuksek: 0,
  galaksi2: {},
  yenilenBosslar: [],
  kararli: null,
  destekler: destekSecimiCoz(null),
  destekSeviye: ilkDestekSeviyeleri(),
  kal: false,
  ...bosDepo(),
  yetenek: {},
  hayat: {},
  istatistik: yeniIstatistik(simdi),
  reset: 0,
  etkinlik: bosEtkinlikKaydi(),
  hurdaci: yeniHurdaci(),
  korsan: yeniKorsan(),
  ozelDepo: bosOzelDepo(),
});

type Ham = Record<string, unknown>;
/** `gocler[1]`, 1. sürüm kaydı 2. sürüme taşır. Kayıt biçimi değişince buraya bir adım eklenir. */
export type Gocler = Record<number, (eski: Ham) => Ham>;
/** Eşikler değişince seviye düşmez. Birden atlanan seviyelerin özü de verilir. */
function esikDegisti(eski: Ham, surum: 13 | 14): Ham {
  const { tecrube, yasamOzu } = eski as unknown as OyunDurumu;
  if (eski['yeniEsikte'] || typeof yasamOzu !== 'number') return eski;
  let atlanan = 0;
  const yeni = Object.fromEntries(Object.entries(tecrube ?? {}).map(([sinif, x]) => {
    if (typeof x !== 'number') return [sinif, x];
    const onceki = surumSeviyesi(surum, x);
    atlanan += Math.max(0, seviyeBul(x) - onceki);
    return [sinif, Math.max(x, seviyeEsigi(onceki))];
  }));
  return { ...eski, tecrube: yeni, yasamOzu: yasamOzu + atlanan * ekonomi.seviyeOzu, yeniEsikte: true };
}

/** Kalkan sektör cevherleri dişliye katılır, dişli dörtte bire iner. Renksiz kartlar sırayla Nadir, Epik ve Efsanevi olur. */
function materyalCevir({ disli = 0, veriKarti = 0, cevher1 = 0, cevher2 = 0, cevher3 = 0, cevher4 = 0, cevher5 = 0, ...kalan }: Record<string, number>): Materyaller {
  const sonuc: Materyaller = { ...kalan };
  materyalEkle(sonuc, { disli: Math.ceil((disli + cevher1 + cevher2 + cevher3 + cevher4 + cevher5) / 4) });
  [kartAdi(2), kartAdi(3), kartAdi(4)].forEach((ad, i) => materyalEkle(sonuc, { [ad]: Math.floor((veriKarti + 2 - i) / 3) }));
  return sonuc;
}
const GOCLER: Gocler = {
  // 2. sürüm: eşyalar ve sandıklar
  1: (eski) => ({ ...eski, ...bosDepo() }),
  // 3. sürüm: yetenek ağacı
  2: (eski) => ({ ...eski, yetenek: {}, kokAcik: false }),
  // 4. sürüm: destek seviyeleri ve bölümde kalma
  3: (eski) => ({ ...eski, destekSeviye: ilkDestekSeviyeleri(), kal: false }),
  // 5. sürüm: hayat ağacı. Seviye eşikleri 0.24'ten 0.31'e çıktı, tecrübe aynı oranda artar ki seviye düşmesin.
  4: ({ kokAcik, ...eski }) => ({
    ...eski,
    hayat: kokAcik === true ? { kok: 1 } : {},
    tecrube: Object.fromEntries(Object.entries((eski['tecrube'] ?? {}) as object).map(([s, t]) => [s, typeof t === 'number' ? Math.ceil((t * 0.31) / 0.24) : t])),
  }),
  // 6. sürüm: reset ve Özel Depo
  5: (eski) => ({ ...eski, reset: 0, ozelDepo: [] }),
  // 7. sürüm: sınıf değiştirme
  6: (eski) => ({ ...eski, sinifBolumu: {} }),
  // 8. sürüm: Bozucu ve Yağmacı
  7: (eski) => ({ ...eski, destekSeviye: { ...ilkDestekSeviyeleri(), ...(eski['destekSeviye'] as object | undefined) } }),
  // 9. sürüm: yeni yetenek ağacı. Verilmiş puanlar ücretsiz geri döner.
  8: (eski) => ({ ...eski, yetenek: {} }),
  // 10. sürüm: sıralama sayaçları. Eski kayıttan yalnızca seviye, bölüm ve oynanan süre bilinir.
  9: (eski) => {
    const simdi = Number(eski['sonZaman']) || 0;
    const sure = Number((eski['sayac'] as { oynanan?: unknown } | undefined)?.oynanan) || 0;
    const tecrube = Object.entries((eski['tecrube'] ?? {}) as Record<string, number>);
    const i = yeniIstatistik(simdi);
    i.baslangic = simdi - sure * 1000;
    i.tum.sure = sure;
    i.sinif = Object.fromEntries(tecrube.map(([s, t]) => [s, { ...bosRekor(), seviye: seviyeBul(eskiTecrubeyiCevir(t)), ...(s === eski['sinif'] && { bolum: (Number(eski['enYuksek']) || 0) + 1 }) }]));
    return { ...eski, istatistik: i };
  },
  // 11. sürüm: eşya seviyesi ve yeni bölüm sırası. 1-150 bölüm numarası aynı kalır.
  10: (eski) => {
    const cevir = (e: unknown) => {
      if (!e || typeof e !== 'object') return e;
      const { sektor, ...kalan } = e as { sektor: number };
      const { satilabilir, nadirlik } = kalan as Partial<Esya>;
      return { ...kalan, seviye: eskiSektorSeviyesi(sektor), satilabilir: satilabilir === true && nadirlik! >= esyaVerisi.satisEnAzNadirlik }; // Artık yalnızca Epik ve üstü satılır
    };
    const { canta, kusanilan, sandiklar, ozelDepo, tecrube } = eski as { canta: unknown[]; kusanilan?: Record<string, object>; sandiklar: Record<string, number[]>; ozelDepo?: unknown[]; tecrube?: Record<string, number> };
    const yeniCanta = canta.map(cevir);
    // Seviyesi yetmeyen takılı eşya çantaya döner. Çanta doluysa fazlası boşalana kadar sonda durur.
    const yeniTakili = Object.fromEntries(Object.entries(kusanilan ?? {}).map(([sinif, takili]) => {
      const seviye = seviyeBul(eskiTecrubeyiCevir(tecrube?.[sinif] ?? 0));
      const hepsi = Object.entries(takili).map(([yuva, e]) => [yuva, cevir(e) as Esya] as const);
      yeniCanta.push(...hepsi.filter(([, e]) => e.seviye > seviye).map(([, e]) => e));
      return [sinif, Object.fromEntries(hepsi.filter(([, e]) => e.seviye <= seviye))];
    }));
    return {
      ...eski, canta: yeniCanta, kusanilan: yeniTakili, ozelDepo: (ozelDepo ?? []).map(cevir),
      sandiklar: Object.fromEntries(Object.entries(sandiklar).map(([tur, liste]) => [tur, liste.map(eskiSektorSeviyesi)])),
    };
  },
  // 13. sürüm: 30 günlük tempo. Seviyeler korunur. Düşmanlar güçlendiği için gemi, seviyesine göre ilerideyse geri çekilir.
  12: (eski) => {
    const { tecrube, sinif, n, kararli } = eski as unknown as OyunDurumu;
    const yeni = Object.fromEntries(Object.entries(tecrube ?? {}).map(([s, t]) => [s, typeof t === 'number' ? eskiTecrubeyiCevir(t) : t]));
    const yer = Math.min(n, Math.floor(beklenenBolum(seviyeBul(yeni[sinif] ?? 0))));
    return { ...eski, tecrube: yeni, n: yer, kararli: kararli && kararli.n > yer ? null : kararli, yeniEsikte: true };
  },
  // 14. ve 15. sürüm: seviye eşikleri değişti
  13: (eski) => esikDegisti(eski, 13),
  14: (eski) => esikDegisti(eski, 14),
  // 12. sürüm: Steam'e Çek. Üretilen (u…) ve birleştirmeden çıkan (b…) Epik ve üstü çekilir.
  11: (eski) => {
    const cevir = (e: Esya | null) =>
      (e && /^[ub]\d/.test(e.id) ? { ...e, satilabilir: e.nadirlik >= esyaVerisi.satisEnAzNadirlik && !e.ekler?.length } : e);
    const { canta, kusanilan, ozelDepo } = eski as unknown as OyunDurumu;
    return {
      ...eski, canta: canta.map(cevir), ozelDepo: (ozelDepo ?? []).map(cevir),
      kusanilan: Object.fromEntries(Object.entries(kusanilan ?? {}).map(([s, takili]) => [s, Object.fromEntries(Object.entries(takili).map(([y, e]) => [y, cevir(e)]))])),
    };
  },
  // 16. sürüm: dişli ve destek bedeli dörtte bire indi, Veri Kartları renklendi
  15: (eski) => ({ ...eski, materyal: materyalCevir((eski['materyal'] ?? {}) as Record<string, number>) }),
};

export class YeniSurumHatasi extends Error {}

export function surumeTasi(ham: Ham, gocler: Gocler, hedef: number): Ham {
  let kayit = ham;
  if (typeof kayit['surum'] !== 'number') throw new Error('Kayıtta sürüm numarası yok');
  if (kayit['surum'] > hedef) throw new YeniSurumHatasi(`Kayıt daha yeni bir oyundan: ${kayit['surum']}`);
  for (let s = kayit['surum']; s < hedef; s++) {
    const adim = gocler[s];
    if (!adim) throw new Error(`${s}. sürüm kaydı taşınamıyor`);
    kayit = { ...adim(kayit), surum: s + 1 };
  }
  return kayit;
}

const ekCoz = (ek: unknown): EkOzellik | null => {
  const { ad, deger } = (ek ?? {}) as EkOzellik;
  if (typeof ad !== 'string' || !Object.hasOwn(esyaVerisi.ekOzellikler, ad) || !Number.isFinite(deger) || deger <= 0) return null;
  return { ad, deger: Math.min(deger, esyaVerisi.ekOzellikler[ad][1]!) };
};
/** Ek özellikler: tanınmayan atılır, yuva sayısını aşan kesilir. */
function ekleriCoz(e: Esya): Partial<Esya> {
  const ekler = (Array.isArray(e.ekler) ? e.ekler : []).map(ekCoz).filter((x) => x !== null)
    .slice(0, esyaVerisi.nadirlikler[e.nadirlik]!.ekYuva);
  if (ekler.length === 0) return {};
  const gecerli = (y: unknown): y is number => Number.isInteger(y) && (y as number) >= 0 && (y as number) < ekler.length;
  const sabit = (Array.isArray(e.islemeYuvalari) ? e.islemeYuvalari : []).filter(gecerli).slice(0, esyaVerisi.isleme.yuva[e.nadirlik]);
  const bekleyen = e.bekleyenEk && gecerli(e.bekleyenEk.yuva) ? ekCoz(e.bekleyenEk.ek) : null;
  return {
    ekler, satilabilir: false,
    ...(sabit.length && { islemeYuvalari: sabit }), ...(bekleyen && { bekleyenEk: { yuva: e.bekleyenEk!.yuva, ek: bekleyen } }),
  };
}

/** 2. galaksideki yerler, numara yerine. */
interface Yerler {
  n?: Yer;
  kararli?: { yer: Yer; sure: number };
  sinif: Record<string, Yer>;
}
/** Diske yazılacak metin. 2. galaksinin numaraları yeni gezegen eklenince kayar, bu yüzden yere çevrilir. */
export function kayitMetni(d: OyunDurumu): string {
  const siniflar_ = Object.entries(d.sinifBolumu);
  const yerler: Yerler = {
    ...(Galaksi2.var(d.n) && { n: Galaksi2.yer(d.n) }),
    ...(d.kararli && Galaksi2.var(d.kararli.n) && { kararli: { yer: Galaksi2.yer(d.kararli.n), sure: d.kararli.sure } }),
    sinif: Object.fromEntries(siniflar_.filter(([, n]) => Galaksi2.var(n)).map(([s, n]) => [s, Galaksi2.yer(n)])),
  };
  if (!yerler.n && !yerler.kararli && !Object.keys(yerler.sinif).length) return JSON.stringify(d);
  const kis = (n: number) => Math.min(n, BOLUM_SAYISI - 1);
  return JSON.stringify({ ...d, n: kis(d.n), kararli: yerler.kararli ? null : d.kararli, sinifBolumu: Object.fromEntries(siniflar_.map(([s, n]) => [s, kis(n)])), yerler });
}

/** Diskten gelen metni oyuna hazırlar. Anlaşılmıyorsa hata fırlatır, o zaman yedeğe bakılır. */
export function kayitCoz(metin: string): OyunDurumu {
  const ham: unknown = JSON.parse(metin);
  if (typeof ham !== 'object' || ham === null) throw new Error('Kayıt okunamadı');
  const k = surumeTasi(ham as Ham, GOCLER, KAYIT_SURUMU);

  const sayi = (deger: unknown, ad: string) => {
    if (typeof deger !== 'number' || !Number.isFinite(deger) || deger < 0) throw new Error(`Kayıtta bozuk değer: ${ad}`);
    return deger;
  };
  const sayilar = <T>(deger: unknown, ad: string) => {
    if (typeof deger !== 'object' || deger === null) throw new Error(`Kayıtta bozuk değer: ${ad}`);
    for (const d of Object.values(deger)) sayi(d, ad);
    return deger as T;
  };
  const tamSayi = (deger: unknown, enAz: number, enCok: number, ad: string) => {
    const s = sayi(deger, ad);
    if (!Number.isInteger(s) || s < enAz || s > enCok) throw new Error(`Kayıtta bozuk değer: ${ad}`);
    return s;
  };
  const esyaSeviyesi = (deger: unknown) => {
    if (!SEVIYELER.includes(deger as number)) throw new Error('Kayıtta bozuk eşya seviyesi');
    return deger as number;
  };
  const esya = (deger: unknown): Esya => {
    const e = deger as Esya;
    if (typeof e?.id !== 'string' || typeof e.model !== 'string' || !YUVALAR.includes(e.yuva)) {
      throw new Error('Kayıtta bozuk eşya');
    }
    return {
      id: e.id,
      yuva: e.yuva,
      model: e.model,
      seviye: esyaSeviyesi(e.seviye),
      nadirlik: tamSayi(e.nadirlik, 0, esyaVerisi.nadirlikler.length - 1, 'esya'),
      set: e.set !== null && SETLER.includes(e.set) ? e.set : null,
      // `uretildi`: tezgâhtan çıkanın çekilemediği eski sürümlerin işareti, o kural kalktı
      satilabilir: e.bagli !== true && (e.satilabilir === true || ('uretildi' in e && e.nadirlik >= esyaVerisi.satisEnAzNadirlik)),
      ...(e.bagli === true && { bagli: true as const }),
      ...(e.kilitli === true && { kilitli: true as const }),
      ...(typeof e.zincir?.no === 'string' && { zincir: { no: e.zincir.no } }),
      ...(Number.isInteger(e.goz) && { goz: e.goz! }),
      ...ekleriCoz(e),
    };
  };
  const { canta, kusanilan, sandiklar, sayac, ozelDepo } = k as unknown as OyunDurumu;
  if (!Array.isArray(canta) || !Array.isArray(sandiklar?.normal) || !Array.isArray(sandiklar.boss)) {
    throw new Error('Kayıtta çanta ya da sandık bozuk');
  }
  const sandik = (liste: unknown[]) => liste.map((s) => (typeof s === 'number' && s < 0 ? bagliSandik(esyaSeviyesi(-s)) : esyaSeviyesi(s)));
  const takili = Object.entries(kusanilan ?? {}).map(([sinif, yuvalar]) => [
    sinif,
    Object.fromEntries(Object.entries(yuvalar).map(([yuva, e]) => [yuva, esya(e)])),
  ]);
  const sayacSayisi = (deger: unknown) => (Number.isFinite(deger) ? (deger as number) : 0);
  const bolum = (deger: unknown, ad: string) => Math.min(Math.floor(sayi(deger, ad)), BOLUM_SAYISI - 1);
  const enYuksek = bolum(k['enYuksek'], 'enYuksek');
  const yenilenBosslar = Object.values(sayilar<number[]>(k['yenilenBosslar'], 'yenilenBosslar'));
  const kararli = k['kararli'] as OyunDurumu['kararli'];
  const tecrube = sayilar<OyunDurumu['tecrube']>(k['tecrube'], 'tecrube');
  const yetenekler = Object.entries((k['yetenek'] ?? {}) as object)
    .filter(([s]) => s in siniflar)
    .map(([s, y]) => [s, yetenekCoz(y, s as Sinif, seviyeBul(tecrube[s as Sinif] ?? 0))]);
  const sinifBolumu: OyunDurumu['sinifBolumu'] = Object.fromEntries(Object.entries((k['sinifBolumu'] ?? {}) as object).filter(([s]) => s in siniflar).map(([s, n]) => [s, bolum(n, 'sinifBolumu')]));
  const kayitli = typeof k['sinif'] === 'string' && k['sinif'] in siniflar ? (k['sinif'] as Sinif) : 'avci';
  const galaksi2 = gecilenleriCoz(k['galaksi2']);
  const g2 = galaksi2Acik({ yenilenBosslar });
  if (g2) Galaksi2.ac(galaksi2);
  const yerler = (g2 && (k['yerler'] as Yerler | undefined)) || { sinif: {} };
  const yerNo = (y: Yer | undefined) => { const no = Galaksi2.no(y); return no !== null && Galaksi2.acikMi(galaksi2, no) ? no : null; };
  for (const [s, y] of Object.entries(yerler.sinif ?? {})) { const no = yerNo(y); if (no !== null && s in siniflar) sinifBolumu[s as Sinif] = no; }
  const n = yerNo(yerler.n) ?? bolum(k['n'], 'n');
  const kararliYeri = yerNo(yerler.kararli?.yer);
  // Seçimi kapalı sınıfla kalmış kayıt Avcı'yla, onun kaldığı bölümden sürer. Öteki sınıfın ilerlemesi saklanır.
  const sinif = siniflar[kayitli].acik ? kayitli : 'avci';
  if (sinif !== kayitli) sinifBolumu[kayitli] = n;
  return {
    surum: KAYIT_SURUMU,
    sezon: Number.isInteger(k['sezon']) ? (k['sezon'] as number) : 1,
    sonZaman: sayi(k['sonZaman'], 'sonZaman'),
    sinif,
    tecrube,
    altin: sayi(k['altin'], 'altin'),
    yasamOzu: sayi(k['yasamOzu'], 'yasamOzu'),
    materyal: sayilar(k['materyal'], 'materyal'),
    materyalGoz: Object.fromEntries(MATERYALLER.flatMap((ad) => { const goz = (k['materyalGoz'] as Materyaller | undefined)?.[ad]; return Number.isInteger(goz) ? [[ad, goz]] : []; })),
    n: sinif === kayitli ? n : (sinifBolumu.avci ?? 0),
    sinifBolumu,
    // Son bölümü geçmiş eski kayıtta, sonradan eklenen sektör hemen açılır.
    enYuksek: bolum(enYuksek + (yenilenBosslar.includes(enYuksek) ? 1 : 0), 'enYuksek'),
    galaksi2,
    yenilenBosslar,
    kararli: sinif === kayitli && kararliYeri !== null ? { n: kararliYeri, sure: Math.max(1, sayi(yerler.kararli!.sure, 'kararli')) }
      : kararli && sinif === kayitli ? { n: bolum(kararli.n, 'kararli'), sure: Math.max(1, sayi(kararli.sure, 'kararli')) } : null,
    destekler: destekSecimiCoz(k['destekler']),
    destekSeviye: Object.fromEntries(
      DESTEKLER.map((d) => [d, tamSayi((k['destekSeviye'] as DestekSeviyeleri | undefined)?.[d], 1, DESTEK_EN_YUKSEK, 'destekSeviye')]),
    ) as DestekSeviyeleri,
    kal: k['kal'] === true,
    canta: canta.map(esya),
    kusanilan: Object.fromEntries(takili),
    sandiklar: { normal: sandik(sandiklar.normal), boss: sandik(sandiklar.boss) },
    yetenek: Object.fromEntries(yetenekler),
    hayat: hayatCoz(k['hayat']),
    etkinlik: etkinlikKaydiCoz(k['etkinlik']),
    hurdaci: hurdaciCoz(k['hurdaci'], esya),
    korsan: korsanCoz(k['korsan']),
    istatistik: istatistikCoz(k['istatistik'], sayi(k['sonZaman'], 'sonZaman'), SINIFLAR),
    reset: tamSayi(k['reset'], 0, Number.MAX_SAFE_INTEGER, 'reset'),
    ozelDepo: bosOzelDepo().map((_, i) => (ozelDepo?.[i] ? esya(ozelDepo[i]) : null)),
    otomatikAcma: k['otomatikAcma'] !== false,
    yeniEsya: k['yeniEsya'] === undefined ? 0 : tamSayi(k['yeniEsya'], 0, Number.MAX_SAFE_INTEGER, 'yeniEsya'),
    sayac: {
      oynanan: sayacSayisi(sayac?.oynanan),
      sonOtomatik: sayacSayisi(sayac?.sonOtomatik),
      sonSandik: { normal: sayacSayisi(sayac?.sonSandik?.normal), boss: sayacSayisi(sayac?.sonSandik?.boss) },
    },
  };
}
