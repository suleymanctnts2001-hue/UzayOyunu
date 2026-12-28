import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/ekonomi.json';
import savasVerisi from '../veri/savas.json';
import { bolumBul } from './bolum';
import type { DusmanTipi } from './formuller';
import { beklenenBolum } from './gelisimProfili';
import type { HayatBonusu } from './hayat';
import type { Rastgele } from './rastgele';

export type Materyal =
  | 'disli' | 'cevher1' | 'cevher2' | 'cevher3' | 'cevher4' | 'cevher5' | 'kristalMavi' | 'kristalMor' | 'veriKarti';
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
export const oldurmeTecrubesi = (n: number, tip: DusmanTipi, reset = 0) =>
  kazancArtisi(n, reset) * dusmanVerisi.tipler[tip].can;

type Oranlar = (typeof veri.materyal)['normal'];

function materyalOranlari(n: number, tip: DusmanTipi): [Materyal, number][] {
  const tablo: Record<string, Oranlar> = veri.materyal;
  const o = tablo[tip] ?? veri.materyal.normal;
  const cevher = `cevher${bolumBul(n).sektor}` as Materyal;
  return [['disli', o.disli], [cevher, o.cevher], ['kristalMavi', o.kristalMavi], ['kristalMor', o.kristalMor]];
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

export function oldurmeKazanci(n: number, tip: DusmanTipi, rastgele: Rastgele, reset = 0, hayat?: HayatBonusu, yagma = 0): Kazanc {
  const materyal: Materyaller = {};
  const kat = kazancCarpanlari(tip, hayat, yagma);
  for (const [ad, oran] of materyalOranlari(n, tip)) materyalEkle(materyal, { [ad]: sansliYuvarla(oran * kat.materyal(ad), rastgele) });
  const cift = hayat?.ciftAltin && rastgele() < hayat.ciftAltin ? 2 : 1;
  return { altin: oldurmeAltini(n, tip, reset) * kat.altin * cift, tecrube: oldurmeTecrubesi(n, tip, reset) * kat.tecrube, materyal };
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

/** `esikler[i]`: i+1. seviyeye ulaşmak için gereken toplam tecrübe. */
const esikler: number[] = (() => {
  const { saat, seviye, us, saniyedeBirim } = veri.tecrube;
  const sure = (l: number) => saat * 3600 * ((l - 1) / (seviye - 1)) ** us;
  const liste = [0];
  for (let l = 1; l < veri.enYuksekSeviye; l++) {
    const hiz = saniyedeBirim * kazancArtisi(beklenenBolum(l), 0);
    liste.push(liste[l - 1]! + Math.max(1, Math.round((sure(l + 1) - sure(l)) * hiz)));
  }
  return liste;
})();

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
  if (s >= veri.enYuksekSeviye) return 1;
  return (tecrube - seviyeEsigi(s)) / (seviyeEsigi(s + 1) - seviyeEsigi(s));
}
