import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/ekonomi.json';
import savasVerisi from '../veri/savas.json';
import { BOLUM_SAYISI } from './bolum';
import type { DusmanTipi } from './formuller';
import { beklenenBolum, EN_YUKSEK_SEVIYE } from './gelisimProfili';
import type { HayatBonusu } from './hayat';
import type { Rastgele } from './rastgele';

/** Veri Kartları, Sıra dışı'ndan Kozmik'e. Her kart yalnızca kendi nadirliğindeki eşyaya basılır. */
export const KARTLAR = ['kartSiradisi', 'kartNadir', 'kartEpik', 'kartEfsanevi', 'kartKadim', 'kartKozmik'] as const;
export type Kart = (typeof KARTLAR)[number];
/** Bu nadirlikteki eşyanın kartı. Sıradan'da yuva yoktur, orada ilk kart döner. */
export const kartAdi = (nadirlik: number): Kart => KARTLAR[Math.max(1, nadirlik) - 1]!;
export const kartMi = (ad: Materyal): ad is Kart => (KARTLAR as readonly string[]).includes(ad);
export const MATERYALLER = ['disli', 'kristalMavi', 'kristalMor', ...KARTLAR] as const;
export type Materyal = (typeof MATERYALLER)[number];
/** Çantada taşırken materyalin kimliği, eşya kimlikleriyle karışmaz. */
export const materyalKimligi = (ad: Materyal) => `m:${ad}`;
export type Materyaller = Partial<Record<Materyal, number>>;

export interface Kazanc {
  altin: number;
  tecrube: number;
  materyal: Materyaller;
}

const kazancArtisi = (n: number, reset: number) => veri.altin.artis ** n * (1 + savasVerisi.formul.resetArtisi * reset);

export const oldurmeAltini = (n: number, tip: DusmanTipi, reset = 0) =>
  veri.altin.taban * kazancArtisi(n, reset) * veri.odul[tip];

/** Tecrübe düşmanın canıyla orantılıdır, böylece zor düşman daha çok verir. */
/** 2. galaksi tecrübeyi katıyla verir: 99'dan sonraki uzun seviyeler orada hızlanır. */
export const oldurmeTecrubesi = (n: number, tip: DusmanTipi, reset = 0) =>
  (n >= BOLUM_SAYISI ? veri.tecrube.galaksi2Kati : 1) * kazancArtisi(n, reset) * dusmanVerisi.tipler[tip].can;

type Oranlar = (typeof veri.materyal)['normal'];

function materyalOranlari(n: number, tip: DusmanTipi): [Materyal, number][] {
  const tablo: Record<string, Oranlar> = veri.materyal;
  const o = tablo[tip] ?? veri.materyal.normal;
  return [['disli', o.disli], ['kristalMavi', o.kristalMavi], ['kristalMor', o.kristalMor]];
}

/** Bossun bıraktığı kartın rengi, zorluğun (1'den başlar) ağırlıklarına göre. */
export function kartSec(zorluk: number, rastgele: Rastgele): Kart {
  const agirlik = veri.kartAgirligi[Math.min(zorluk, veri.kartAgirligi.length) - 1]!;
  let kalan = rastgele() * agirlik.reduce((a, b) => a + b, 0);
  return KARTLAR[agirlik.findIndex((x) => (kalan -= x) < 0)] ?? KARTLAR[0];
}

/** Tam kısmı kesin, kesirli kısmı şansla verilir: 2.3 → 2 ya da %30 ihtimalle 3. */
export const sansliYuvarla = (miktar: number, rastgele: Rastgele) => {
  const tam = Math.floor(miktar);
  return tam + (rastgele() < miktar - tam ? 1 : 0);
};

export function materyalEkle(hedef: Materyaller, ek: Materyaller): void {
  for (const [ad, miktar] of Object.entries(ek) as [Materyal, number][]) {
    if (miktar > 0) hedef[ad] = (hedef[ad] ?? 0) + miktar;
  }
}

/** Hayat ağacının ve Yağmacı'nın bir öldürmenin kazancına çarpanları. */
function kazancCarpanlari(tip: DusmanTipi, b: HayatBonusu | undefined, yagma: number) {
  if (!b) return { altin: 1 + yagma, tecrube: 1, materyal: () => 1 + yagma };
  const { boss } = dusmanVerisi.tipler[tip];
  return {
    altin: (1 + yagma) * (1 + b.altin) * (boss ? 1 + b.bossAltin : 1),
    tecrube: 1 + b.tecrube,
    materyal: (ad: Materyal) =>
      (1 + yagma) * (1 + b.materyal) * (boss ? 1 + b.bossMateryal : 1) * (ad.startsWith('kristal') ? 1 + b.nadirMateryal : 1),
  };
}

export function oldurmeKazanci(n: number, tip: DusmanTipi, rastgele: Rastgele, reset = 0, hayat?: HayatBonusu, yagma = 0, pay = 1): Kazanc {
  const materyal: Materyaller = {};
  const kat = kazancCarpanlari(tip, hayat, yagma);
  for (const [ad, oran] of materyalOranlari(n, tip)) materyalEkle(materyal, { [ad]: sansliYuvarla(oran * kat.materyal(ad) * pay, rastgele) });
  const cift = hayat?.ciftAltin && rastgele() < hayat.ciftAltin ? 2 : 1;
  return { altin: oldurmeAltini(n, tip, reset) * kat.altin * cift * pay, tecrube: oldurmeTecrubesi(n, tip, reset) * kat.tecrube * pay, materyal };
}

/** Bölümün tamamından beklenen ortalama kazanç. Kapalıyken kazanç bununla hesaplanır. */
export function bolumKazanci(n: number, dalgalar: readonly (readonly DusmanTipi[])[], reset = 0, hayat?: HayatBonusu, yagma = 0): Kazanc {
  const toplam: Kazanc = { altin: 0, tecrube: 0, materyal: {} };
  for (const tip of dalgalar.flat()) {
    const kat = kazancCarpanlari(tip, hayat, yagma);
    toplam.altin += oldurmeAltini(n, tip, reset) * kat.altin * (1 + (hayat?.ciftAltin ?? 0));
    toplam.tecrube += oldurmeTecrubesi(n, tip, reset) * kat.tecrube;
    materyalEkle(toplam.materyal, Object.fromEntries(materyalOranlari(n, tip).map(([ad, m]) => [ad, m * kat.materyal(ad)])));
  }
  return toplam;
}

/** `[i]`: i+1. seviyeye ulaşmak için gereken toplam tecrübe. */
function esikTablosu({ saat, seviye, us, acemiSeviye, saniyedeBirim }: Record<'saat' | 'seviye' | 'us' | 'acemiSeviye' | 'saniyedeBirim', number>, son: number = veri.enYuksekSeviye): number[] {
  const sure = (l: number) => saat * 3600 * ((l - 1) / (seviye - 1)) ** us * Math.min(1, (l - 1) / acemiSeviye); // İlk seviyeler hızlı gelir
  const liste = [0];
  for (let l = 1; l < son; l++) {
    const hiz = saniyedeBirim * kazancArtisi(beklenenBolum(l), 0);
    liste.push(liste[l - 1]! + Math.max(1, Math.round((l < veri.enYuksekSeviye ? sure(l + 1) - sure(l) : veri.tecrube.sonrakiSaat * 3600) * hiz)));
  }
  return liste;
}
const esikler = esikTablosu(veri.tecrube, EN_YUKSEK_SEVIYE);
const eskiEsikler = esikTablosu({ ...veri.tecrube, saat: 24, us: 2.56, acemiSeviye: 1 });
const SURUM_ESIKLERI = { 13: { saat: 130, us: 1.7 }, 14: { saat: 40, us: 1.8 } }; // 0.34.0 ve 0.38.0
/** O kayıt sürümünün eşiğiyle seviye, yalnızca kayıt taşırken. */
export function surumSeviyesi(surum: keyof typeof SURUM_ESIKLERI, tecrube: number): number {
  return Math.max(0, esikTablosu({ ...veri.tecrube, ...SURUM_ESIKLERI[surum] }).findLastIndex((x) => x <= tecrube)) + 1;
}
/** 13. kayıt sürümünden önceki eşik, yalnızca eski kayıtlar için. */
export const eskiSeviyeEsigi = (seviye: number): number => eskiEsikler[seviye - 1]!;
/** 0.34.0 öncesinin eşiğindeki tecrübeyi bugünküne çevirir, seviye ve sonraki seviyeye giden yol aynı kalır. */
export function eskiTecrubeyiCevir(tecrube: number): number {
  const eski = eskiEsikler;
  const i = Math.max(0, eski.findLastIndex((x) => x <= tecrube));
  if (i >= eski.length - 1) return esikler[i]!;
  const yol = Math.max(0, (tecrube - eski[i]!) / (eski[i + 1]! - eski[i]!));
  return esikler[i]! + Math.floor(yol * (esikler[i + 1]! - esikler[i]!));
}

export const seviyeEsigi = (seviye: number): number => esikler[seviye - 1]!;

export function seviyeBul(tecrube: number): number {
  let alt = 0;
  let ust = esikler.length - 1;
  while (alt < ust) {
    const orta = Math.ceil((alt + ust) / 2);
    if (esikler[orta]! <= tecrube) alt = orta;
    else ust = orta - 1;
  }
  return alt + 1;
}

/** Sonraki seviyeye giden yol, 0-1. En yüksek seviyede hep 1. */
export function seviyeYolu(tecrube: number): number {
  const s = seviyeBul(tecrube);
  if (s >= EN_YUKSEK_SEVIYE) return 1;
  return (tecrube - seviyeEsigi(s)) / (seviyeEsigi(s + 1) - seviyeEsigi(s));
}
