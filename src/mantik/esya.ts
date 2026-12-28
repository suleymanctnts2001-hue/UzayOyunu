import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';
import { materyalEkle, sansliYuvarla, type Materyal, type Materyaller } from './ekonomi';
import { bonuslariTopla, type Bonus } from './formuller';
import type { HayatBonusu } from './hayat';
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
  /** Çantadaki gözü, 0'dan başlar. Kuşanılan eşyada yoktur. */
  goz?: number;
}
/** Gözü olmayan, dışarıda kalan ya da başkasıyla çakışan eşyayı ilk boş göze koyar. */
export function gozleriDuzelt(canta: Esya[], yer: number): void {
  const dolu = new Set<number>();
  const yersiz = canta.filter((e) => {
    if (e.goz === undefined || !Number.isInteger(e.goz) || e.goz < 0 || e.goz >= yer || dolu.has(e.goz)) return true;
    dolu.add(e.goz);
    return false;
  });
  let bos = 0;
  for (const e of yersiz) {
    while (dolu.has(bos)) bos++;
    dolu.add((e.goz = bos));
  }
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

export const esyaBonuslari = (takili: Kusanilan): Bonus => bonuslariTopla(...Object.values(takili).map(esyaOzellikleri));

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

export function parcalamaKazanci(e: Esya, rastgele: Rastgele, hayat?: HayatBonusu): { altin: number; materyal: Materyaller } {
  const { altin, materyal, kristalSansi } = veri.parcala;
  return {
    altin: altin[e.nadirlik]! * 2 ** (e.sektor - 1) * (1 + (hayat?.parcalaAltin ?? 0)),
    materyal: rastgeleMateryal(sansliYuvarla(materyal[e.nadirlik]! * (1 + (hayat?.parcalaMateryal ?? 0)), rastgele), e.sektor, kristalSansi[e.nadirlik]!, rastgele),
  };
}
