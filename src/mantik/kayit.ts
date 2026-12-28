import siniflar from '../veri/siniflar.json';
import { BOLUM_SAYISI } from './bolum';
import { destekSecimiCoz, type DestekSecimi } from './destek';
import type { Materyaller } from './ekonomi';

export const KAYIT_SURUMU = 1;
/** Oynanabilen sınıflar. Yenisi veri dosyasına eklenince buraya kendiliğinden gelir. */
export type Sinif = keyof typeof siniflar;

export interface OyunDurumu {
  surum: number;
  /** Şimdiye kadar görülen en ileri saat (ms). Saat geri alınırsa kazanç verilmez. */
  sonZaman: number;
  sinif: Sinif;
  /** Sınıf başına toplam tecrübe. */
  tecrube: Partial<Record<Sinif, number>>;
  altin: number;
  yasamOzu: number;
  materyal: Materyaller;
  n: number;
  enYuksek: number;
  /** Bu turda ilk kez yenilen orta ve ana bossların bölümleri. */
  yenilenBosslar: number[];
  /** Son kazanılan bölüm ve ne kadar sürdüğü, kapalıyken kazanç için. */
  kararli: { n: number; sure: number } | null;
  destekler: DestekSecimi;
}

export const yeniDurum = (simdi: number): OyunDurumu => ({
  surum: KAYIT_SURUMU,
  sonZaman: simdi,
  sinif: 'avci',
  tecrube: {},
  altin: 0,
  yasamOzu: 0,
  materyal: {},
  n: 0,
  enYuksek: 0,
  yenilenBosslar: [],
  kararli: null,
  destekler: destekSecimiCoz(null),
});

type Ham = Record<string, unknown>;
/** `gocler[1]`, 1. sürüm kaydı 2. sürüme taşır. Kayıt biçimi değişince buraya bir adım eklenir. */
export type Gocler = Record<number, (eski: Ham) => Ham>;
const GOCLER: Gocler = {};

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
  const bolum = (deger: unknown, ad: string) => Math.min(Math.floor(sayi(deger, ad)), BOLUM_SAYISI - 1);
  const kararli = k['kararli'] as OyunDurumu['kararli'];
  return {
    surum: KAYIT_SURUMU,
    sonZaman: sayi(k['sonZaman'], 'sonZaman'),
    sinif: typeof k['sinif'] === 'string' && k['sinif'] in siniflar ? (k['sinif'] as Sinif) : 'avci',
    tecrube: sayilar(k['tecrube'], 'tecrube'),
    altin: sayi(k['altin'], 'altin'),
    yasamOzu: sayi(k['yasamOzu'], 'yasamOzu'),
    materyal: sayilar(k['materyal'], 'materyal'),
    n: bolum(k['n'], 'n'),
    enYuksek: bolum(k['enYuksek'], 'enYuksek'),
    yenilenBosslar: Object.values(sayilar<number[]>(k['yenilenBosslar'], 'yenilenBosslar')),
    kararli: kararli ? { n: bolum(kararli.n, 'kararli'), sure: Math.max(1, sayi(kararli.sure, 'kararli')) } : null,
    destekler: destekSecimiCoz(k['destekler']),
  };
}
