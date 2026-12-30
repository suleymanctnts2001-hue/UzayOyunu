import I from '../../gorseller/yildiz_yiyen/iskelet.json';
import veri from '../veri/yildizYiyen.json';
import type { Kademe } from './bossSavasi';
import { yumusak } from './titanHareketi';

const Y = I.yan_pozlar;
const S = veri.savas;
export type Poz = keyof typeof Y.pozlar;
export const DIZI_ADI = ['NORMAL', 'OZEL', 'RAGE'] as const;
interface Adim {
  poz: Poz;
  bas: number;
  son: number;
}
/** Skilin pozları, başladığı andan sonraki saniye. Önce bekleme duruşu daralır. */
const dizi = (kademe: Kademe): Adim[] => {
  let an = S.gecis;
  return Y.diziler_sn[DIZI_ADI[kademe]].map(([poz, sure]) => ({ poz: poz as Poz, bas: an, son: (an += sure as number) }));
};
const DIZILER = ([0, 1, 2] as const).map(dizi);
const pozBasi = (kademe: Kademe, poz: Poz) => DIZILER[kademe]!.find((a) => a.poz === poz)!.bas;

/** `cikis`: skil titandan ayrılır. `darbeler`: gemiye değdiği anlar, hasar da o an işler. `son`: titan beklemeye döndü. */
export interface TitanZamani {
  cikis: number;
  darbeler: number[];
  son: number;
}
const ucan = (kademe: 0 | 1, poz: Poz): TitanZamani => {
  const cikis = pozBasi(kademe, poz) + S.vurusAni;
  return { cikis, darbeler: [cikis + S.ucus[kademe]!], son: DIZILER[kademe]!.at(-1)!.son + S.gecis };
};
const { toplama, sure: isinSuresi, ilk, vurus } = S.isin;
const isinBasi = pozBasi(2, 'kukre') + toplama;
export const TITAN_ZAMANI: readonly TitanZamani[] = [
  ucan(0, 'yumruk'),
  ucan(1, 'firlat'),
  { cikis: isinBasi, darbeler: Array.from({ length: vurus }, (_, i) => isinBasi + ilk + (i * (isinSuresi - ilk)) / (vurus - 1)), son: DIZILER[2]!.at(-1)!.son + S.gecis },
];
/** RAGE'de güç toplamanın başı. */
export const TOPLAMA_BASI = pozBasi(2, 'kukre');

export interface TitanPozu {
  /** null: bize dönük bekleme duruşu. */
  poz: Poz | null;
  /** Yatay genişlik: dönerken daralır. */
  en: number;
  /** Bel çevresinde dönme, derece. */
  aci: number;
  /** Yatay kayma, video pikseli. Vuruş hedefi hafif aşar, sonra oturur. */
  ileri: number;
  /** Pozun başladığı andan beri geçen saniye ve bir önceki poz: hareket izi ve toz için. */
  gecen: number;
  onceki: Poz | null;
}
const BEKLEME: TitanPozu = { poz: null, en: 1, aci: 0, ileri: 0, gecen: Infinity, onceki: null };
const VURUS: readonly Poz[] = ['yumruk', 'firlat'];

/** Skilin `t` saniyesindeki duruş. Resimler ani değişir, aradaki daralma ve eğilme geçişi yumuşatır. */
export function titanPozu(kademe: Kademe, t: number): TitanPozu {
  const adimlar = DIZILER[kademe]!;
  const son = adimlar.at(-1)!.son;
  if (t < 0 || t >= son + S.gecis) return BEKLEME;
  const daralma = (p: number) => 1 - S.daralma * yumusak(p);
  if (t < S.gecis) return { ...BEKLEME, en: daralma(t / S.gecis) };
  if (t >= son) return { ...BEKLEME, en: daralma(1 - (t - son) / S.gecis) };
  const i = adimlar.findIndex((a) => t < a.son);
  const { poz, bas, son: bitis } = adimlar[i]!;
  const gecen = t - bas;
  const p = gecen / (bitis - bas);
  const temel = { poz, gecen, onceki: adimlar[i - 1]?.poz ?? null, en: 1, aci: 0, ileri: 0 };
  if (poz === 'don') {
    const acilis = i === 0 ? yumusak(gecen / S.gecis) : yumusak((bitis - t) / S.gecis);
    return { ...temel, en: S.acilis + (1 - S.acilis) * acilis };
  }
  if (VURUS.includes(poz)) {
    // Kol uzarken gövde öne savrulur, hedefi biraz aşar ve yerine oturur
    const a = Math.exp(-gecen * 9) * Math.cos(gecen * 17);
    return { ...temel, aci: 4.5 * a, ileri: 26 * a };
  }
  if (poz === 'geri') return { ...temel, aci: 5 * yumusak(p), ileri: 20 * yumusak(p) }; // Yumruk kurulur
  if (poz === 'kaldir') return { ...temel, aci: 1.5 * Math.sin(p * Math.PI) + 3 * yumusak((p - 0.6) / 0.4) };
  return { ...temel, aci: 2.5 * yumusak(gecen / 0.8) * (1 - yumusak((p - 0.85) / 0.15)) }; // kukre
}

/** Pozun bir noktasının (`el`, `yildiz`) video pikselindeki yeri. Eğilme ve süzülme içindedir. */
export function pozNoktasi({ poz, aci, ileri, en }: TitanPozu, ad: 'el' | 'yildiz', yukselme: number): { x: number; y: number } | null {
  if (!poz) return null;
  const p = Y.pozlar[poz] as { bel: number[]; kay: number; asagi?: number; el?: number[]; yildiz?: number[] };
  const n = p[ad];
  if (!n) return null;
  const [dx, dy] = [(n[0]! - p.bel[0]!) * Y.olcek_videoda * en, (n[1]! - p.bel[1]!) * Y.olcek_videoda];
  const r = (aci * Math.PI) / 180;
  return { x: Y.bel_videoda[0]! + p.kay + ileri + dx * Math.cos(r) - dy * Math.sin(r), y: Y.bel_videoda[1]! + (p.asagi ?? 0) - yukselme + dx * Math.sin(r) + dy * Math.cos(r) };
}
