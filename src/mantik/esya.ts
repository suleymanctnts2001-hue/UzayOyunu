import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';
import { materyalEkle, type Materyal, type Materyaller } from './ekonomi';
import type { Ozellikler } from './formuller';
import type { Rastgele } from './rastgele';

export type Yuva = keyof typeof veri.parcalar;
export type SandikTuru = keyof typeof veri.sandiklar;
export type EsyaOzelligi =
  | 'saldiri' | 'can' | 'savunma' | 'canYenileme' | 'kritikHasari' | 'yetenekHasari'
  | 'saldiriOrani' | 'beklemeAzaltma' | 'kritikSansi' | 'hizOrani';
export type SetAdi = (typeof SETLER)[number];

export const YUVALAR = Object.keys(veri.parcalar) as Yuva[];
export const SETLER = ['nova', 'titan', 'kuantum', 'korsan'] as const;

export interface Esya {
  id: string;
  yuva: Yuva;
  /** Görsel ve isim anahtarı, örneğin `plazma_topu`. Silahlarda sınıfı da belirler. */
  model: string;
  /** Serisi, 1-5. */
  sektor: number;
  /** 0 Sıradan, 4 Efsanevi. */
  nadirlik: number;
  set: SetAdi | null;
  /** Sandıktan çıkan Nadir ve üstü Steam'de satılabilir. */
  satilabilir: boolean;
}
export type Kusanilan = Partial<Record<Yuva, Esya>>;

interface Parca {
  model?: string;
  duz?: Partial<Record<EsyaOzelligi, number>>;
  oran?: Partial<Record<EsyaOzelligi, number[]>>;
}
interface SinifSilahi {
  anaSilah: string;
  yanSilah: string;
}
const parca = (yuva: Yuva) => veri.parcalar[yuva] as Parca;

/** Eşyanın verdiği özellikler. Düz değerler sektörde 2 katına çıkar, oranlar yavaş artar. */
export function esyaOzellikleri(e: Pick<Esya, 'yuva' | 'sektor' | 'nadirlik'>): Partial<Record<EsyaOzelligi, number>> {
  const { carpan } = veri.nadirlikler[e.nadirlik]!;
  const { duz = {}, oran = {} } = parca(e.yuva);
  const t = (e.sektor - 1 + (carpan - 1) / 2) / 5;
  return {
    ...Object.fromEntries(Object.entries(duz).map(([ad, taban]) => [ad, taban * 2 ** (e.sektor - 1) * carpan])),
    ...Object.fromEntries(Object.entries(oran).map(([ad, [az, cok]]) => [ad, az! + (cok! - az!) * t])),
  };
}

export function esyalariEkle(temel: Ozellikler, takili: Kusanilan): Ozellikler {
  const t: Partial<Record<EsyaOzelligi, number>> = {};
  for (const e of Object.values(takili)) {
    for (const [ad, d] of Object.entries(esyaOzellikleri(e)) as [EsyaOzelligi, number][]) t[ad] = (t[ad] ?? 0) + d;
  }
  return {
    ...temel,
    saldiri: (temel.saldiri + (t.saldiri ?? 0)) * (1 + (t.saldiriOrani ?? 0)),
    can: temel.can + (t.can ?? 0),
    savunma: temel.savunma + (t.savunma ?? 0),
    canYenileme: temel.canYenileme + (t.canYenileme ?? 0),
    saldiriHizi: temel.saldiriHizi * (1 + (t.hizOrani ?? 0)),
    kritikSansi: temel.kritikSansi + (t.kritikSansi ?? 0),
    kritikHasari: temel.kritikHasari + (t.kritikHasari ?? 0),
    yetenekHasari: temel.yetenekHasari + (t.yetenekHasari ?? 0),
    beklemeAzaltma: temel.beklemeAzaltma + (t.beklemeAzaltma ?? 0),
  };
}

/** Silahlar yalnızca kendi sınıfına takılır, diğer parçalar ortaktır. */
export function takilabilir(e: Esya, silahlar: SinifSilahi): boolean {
  if (e.yuva !== 'anaSilah' && e.yuva !== 'yanSilah') return true;
  return silahlar[e.yuva] === e.model;
}

export function agirlikliSec(oranlar: readonly number[], rastgele: Rastgele): number {
  let kalan = rastgele() * oranlar.reduce((a, b) => a + b, 0);
  let son = 0;
  for (let i = 0; i < oranlar.length; i++) {
    if (oranlar[i]! <= 0) continue;
    son = i;
    kalan -= oranlar[i]!;
    if (kalan < 0) return i;
  }
  return son;
}

const sec = <T>(liste: readonly T[], rastgele: Rastgele): T => liste[Math.floor(rastgele() * liste.length)]!;

/** Yalnızca oynanabilen sınıfların silahları çıkar. */
export function esyaUret(id: string, tur: SandikTuru, sektor: number, rastgele: Rastgele): Esya {
  const yuva = sec(YUVALAR, rastgele);
  const nadirlik = agirlikliSec(veri.sandiklar[tur].oranlar, rastgele);
  const silahMi = yuva === 'anaSilah' || yuva === 'yanSilah';
  return {
    id,
    yuva,
    model: silahMi ? sec(Object.values(siniflar), rastgele)[yuva] : parca(yuva).model!,
    sektor,
    nadirlik,
    set: !silahMi && nadirlik >= veri.setEnAzNadirlik ? sec(SETLER, rastgele) : null,
    satilabilir: nadirlik >= 2,
  };
}

export function rastgeleMateryal(adet: number, sektor: number, kristalSansi: number, rastgele: Rastgele): Materyaller {
  const sonuc: Materyaller = {};
  for (let i = 0; i < adet; i++) {
    const kristal = rastgele() < kristalSansi;
    const ad: Materyal = kristal
      ? rastgele() < 0.25 ? 'kristalMor' : 'kristalMavi'
      : rastgele() < 0.5 ? 'disli' : (`cevher${sektor}` as Materyal);
    materyalEkle(sonuc, { [ad]: 1 });
  }
  return sonuc;
}

export function parcalamaKazanci(e: Esya, rastgele: Rastgele): { altin: number; materyal: Materyaller } {
  const { altin, materyal, kristalSansi } = veri.parcala;
  return {
    altin: altin[e.nadirlik]! * 2 ** (e.sektor - 1),
    materyal: rastgeleMateryal(materyal[e.nadirlik]!, e.sektor, kristalSansi[e.nadirlik]!, rastgele),
  };
}
