import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';
import bossVerisi from '../veri/bosslar.json';
import galaksi2 from '../veri/galaksi2.json';
import { BOLUM_SAYISI, bolumBul } from './bolum';

export interface Ozellikler {
  saldiri: number;
  can: number;
  savunma: number;
  /** Saniyedeki atış sayısı. */
  saldiriHizi: number;
  kritikSansi: number;
  /** 1.5 = %150 */
  kritikHasari: number;
  /** Saniyede yenilenen can. */
  canYenileme: number;
  bossHasari: number;
  kacinma: number;
  yetenekHasari: number;
  beklemeAzaltma: number;
  /** Normal atışın hedefin çevresindekilere verdiği pay, 0.4 = %40. */
  cevreHasari: number;
  /** Birden çok düşmana vuran hasarın artışı. */
  alanHasari: number;
  /** Çevreye yayılan payın artışı. */
  patlamaGenisligi: number;
  yanmaHasari: number;
  /** Gelen hasarın vurana dönen payı. */
  yansitma: number;
  kalkanGucu: number;
  /** Vuruşların bıraktığı zehrin artışı. */
  zehirHasari: number;
  /** Atıştan sıçrayan şimşeğin artışı. */
  sicramaHasari: number;
  dronHasari: number;
  /** Şok Dalgası'nın yavaşlatmasına eklenir. */
  yavaslatma: number;
}
/** Üstüne yalnızca eklenen, eşyada bulunmayan özellikler. */
const EKLENENLER = ['alanHasari', 'patlamaGenisligi', 'yanmaHasari', 'yansitma', 'kalkanGucu', 'yavaslatma', 'zehirHasari', 'sicramaHasari', 'dronHasari'] as const;
export type DusmanTipi = keyof typeof dusmanVerisi.tipler;

/** Bossun çarpanları zorluğa göre değişir, ötekiler sabittir. */
const carpan = (n: number, tip: DusmanTipi) => (tip === 'boss' ? bossVerisi.zorluklar[bolumBul(n).zorluk - 1]! : dusmanVerisi.tipler[tip]);

const f = veri.formul;
const resetCarpani = (reset: number) => 1 + f.resetArtisi * reset;

/** Düşman gücünün basamağı. 1. galakside bölümün kendisi, 2. galakside daha yavaş artar. `duz`: Kara Delik'in dalgası 150'yi aşsa da 1. galaksi gibi artar. */
const basamak = (n: number, duz = false) => duz ? n : Math.min(n, BOLUM_SAYISI - 1) + Math.max(0, n - BOLUM_SAYISI + 1) * galaksi2.gucEgimi.oran;

export const dusmanCan = (n: number, tip: DusmanTipi, reset = 0, duz = false) =>
  f.canTaban * f.canArtis ** basamak(n, duz) * resetCarpani(reset) * carpan(n, tip).can;

/** İlk bölümlerde düşman yumuşak vurur, `acemiBolumu`nda tam gücüne ulaşır. */
const acemilik = (n: number) => f.acemiPayi + (1 - f.acemiPayi) * Math.min(1, n / f.acemiBolumu);

export const dusmanSaldiri = (n: number, tip: DusmanTipi, reset = 0, duz = false) =>
  f.saldiriTaban * acemilik(n) * f.saldiriArtis ** basamak(n, duz) * resetCarpani(reset) * carpan(n, tip).saldiri;

export const alinanHasar = (saldiri: number, savunma: number, n: number, duz = false) => {
  const k = f.kTaban * f.kArtis ** basamak(n, duz);
  return (saldiri * k) / (k + savunma);
};

/** Sınıfın temel özellikleri ve seviye başına çarpanları. */
interface SinifGucu {
  temel: Ozellikler;
  seviyeArtisi: Pick<Ozellikler, 'saldiri' | 'can' | 'savunma'>;
}
export function seviyeOzellikleri({ temel, seviyeArtisi: a }: SinifGucu, seviye: number): Ozellikler {
  const artir = (ad: keyof typeof a) => temel[ad] * a[ad] ** (seviye - 1);
  return { ...temel, saldiri: artir('saldiri'), can: artir('can'), savunma: artir('savunma') };
}

/** Eşya ve yeteneklerden gelen toplam ekler. `...Orani` olanlar yüzdedir. */
export type Bonus = Partial<
  Record<
    | 'saldiri' | 'can' | 'savunma' | 'canYenileme' | 'kritikHasari' | 'yetenekHasari' | 'saldiriOrani' | 'beklemeAzaltma'
    | 'kritikSansi' | 'hizOrani' | 'canOrani' | 'savunmaOrani' | 'canYenilemeOrani' | 'bossHasari' | 'kacinma'
    | (typeof EKLENENLER)[number],
    number
  >
>;

export function bonuslariTopla(...liste: Bonus[]): Bonus {
  const t: Bonus = {};
  for (const b of liste) for (const [ad, d] of Object.entries(b) as [keyof Bonus, number][]) t[ad] = (t[ad] ?? 0) + d;
  return t;
}

/** Taç bütün özellikleri, Sonsuz Dal saldırı, can ve savunmayı çarpar. */
export function hepsiniArtir(o: Ozellikler, tumu: number, guc: number): Ozellikler {
  const s = Object.fromEntries(Object.entries(o).map(([ad, x]) => [ad, x * (1 + tumu)])) as unknown as Ozellikler;
  return { ...s, saldiri: s.saldiri * (1 + guc), can: s.can * (1 + guc), savunma: s.savunma * (1 + guc) };
}

export function bonuslariUygula(temel: Ozellikler, b: Bonus): Ozellikler {
  return {
    saldiri: (temel.saldiri + (b.saldiri ?? 0)) * (1 + (b.saldiriOrani ?? 0)),
    can: (temel.can + (b.can ?? 0)) * (1 + (b.canOrani ?? 0)),
    savunma: (temel.savunma + (b.savunma ?? 0)) * (1 + (b.savunmaOrani ?? 0)),
    canYenileme: (temel.canYenileme + (b.canYenileme ?? 0)) * (1 + (b.canYenilemeOrani ?? 0)),
    saldiriHizi: temel.saldiriHizi * (1 + (b.hizOrani ?? 0)),
    kritikSansi: temel.kritikSansi + (b.kritikSansi ?? 0),
    kritikHasari: temel.kritikHasari + (b.kritikHasari ?? 0),
    yetenekHasari: temel.yetenekHasari + (b.yetenekHasari ?? 0),
    beklemeAzaltma: temel.beklemeAzaltma + (b.beklemeAzaltma ?? 0),
    bossHasari: temel.bossHasari + (b.bossHasari ?? 0),
    kacinma: temel.kacinma + (b.kacinma ?? 0),
    cevreHasari: temel.cevreHasari,
    ...(Object.fromEntries(EKLENENLER.map((ad) => [ad, temel[ad] + (b[ad] ?? 0)])) as Pick<Ozellikler, (typeof EKLENENLER)[number]>),
  };
}
