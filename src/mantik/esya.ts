import veri from '../veri/esyalar.json';
import siniflar from '../veri/siniflar.json';
import { materyalEkle, sansliYuvarla, type Materyal, type Materyaller } from './ekonomi';
import { bonuslariTopla, type Bonus } from './formuller';
import { seviyeKati, seviyeSerisi, seviyeYolu } from './esyaSeviyesi';
import type { HayatBonusu } from './hayat';
import type { Rastgele } from './rastgele';

export type Yuva = keyof typeof veri.parcalar;
export type SandikTuru = keyof typeof veri.sandiklar;
export type EsyaOzelligi =
  | 'saldiri' | 'can' | 'savunma' | 'canYenileme' | 'kritikHasari' | 'yetenekHasari'
  | 'saldiriOrani' | 'beklemeAzaltma' | 'kritikSansi' | 'hizOrani' | 'canOrani' | 'savunmaOrani' | 'bossHasari';
export type SetAdi = (typeof SETLER)[number];

export const YUVALAR = Object.keys(veri.parcalar) as Yuva[];
export const SETLER = ['nova', 'titan', 'kuantum', 'korsan'] as const;

export type EkAdi = keyof typeof veri.ekOzellikler;
export interface EkOzellik {
  ad: EkAdi;
  deger: number;
}

export interface Esya {
  id: string;
  yuva: Yuva;
  /** Görsel ve isim anahtarı, örneğin `plazma_topu`. Silahlarda sınıfı da belirler. */
  model: string;
  /** Takmak için gereken gemi seviyesi. Serisi ve görünüşü de bundan gelir. */
  seviye: number;
  /** 0 Sıradan, 4 Efsanevi. */
  nadirlik: number;
  set: SetAdi | null;
  /** Kart basılmamış Epik ve üstü Steam'e çekilebilir. */
  satilabilir: boolean;
  /** Veri Kartı ile basılan ek özellikler, yuva sırasıyla. */
  ekler?: EkOzellik[];
  /** Yeniden İşle için seçilip sabitlenmiş yuvalar. */
  islemeYuvalari?: number[];
  /** Yeniden İşle sonucu, oyuncu eskisiyle arasında seçim yapana kadar bekler. */
  bekleyenEk?: { yuva: number; ek: EkOzellik };
  /** Etkinlik sandığından geldi: hiçbir zaman satılamaz, birleştirilince çıkana da geçer. */
  bagli?: true;
  /** Oyuncu kilitledi: parçalanamaz, birleştirilemez, Steam'e çekilemez. */
  kilitli?: true;
  /** Steam'e çekildi: satılana ya da geri alınana kadar oyunda kullanılamaz. `no` boşsa cevap bekleniyor. */
  zincir?: { no: string };
  /** Çantadaki gözü, 0'dan başlar. Kuşanılan eşyada yoktur. */
  goz?: number;
}
/** Steam'deki eşya çantada göz tutmaz, yalnızca Steam'e Çek ekranında görünür. */
export const cantadakiler = (canta: readonly Esya[]) => canta.filter((e) => !e.zincir);
/** Gözü olmayan, dışarıda kalan ya da başkasıyla çakışan eşyayı ilk boş göze koyar. `dolu`: materyallerin gözleri. */
export function gozleriDuzelt(canta: Esya[], yer: number, dolu = new Set<number>()): void {
  const yersiz = canta.filter((e) => {
    if (e.zincir) {
      delete e.goz;
      return false;
    }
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
export interface SinifSilahi {
  anaSilah: string;
  yanSilah: string;
}
const parca = (yuva: Yuva) => veri.parcalar[yuva] as Parca;

/**
 * Eşyanın kendiliğinden verdiği özellikler, önce ana özelliği. Düz değerler 20 seviyede 2 katına çıkar, oranlar yavaş artar.
 * Efsanevi ve üstünde ana özelliğe parçaya göre belli sabit özellikler eklenir.
 */
export function esyaOzellikleri(e: Pick<Esya, 'yuva' | 'seviye' | 'nadirlik'>): Partial<Record<EsyaOzelligi, number>> {
  const { carpan } = veri.nadirlikler[e.nadirlik]!;
  const { duz = {}, oran = {} } = parca(e.yuva);
  const t = (seviyeYolu(e.seviye) + (carpan - 1) / 2) / 5;
  const { adet, sira, deger } = veri.sabitOzellikler;
  const sabit = sira[e.yuva].slice(0, adet[e.nadirlik]).map((ad) => [ad, deger[ad as keyof typeof deger]] as const);
  return {
    ...Object.fromEntries(Object.entries(duz).map(([ad, taban]) => [ad, Math.max(1, Math.round(taban * seviyeKati(e.seviye) * carpan))])),
    ...Object.fromEntries([...Object.entries(oran), ...sabit].map(([ad, [az, cok]]) => [ad, az! + (cok! - az!) * t])),
  };
}

export const esyaSerisi = (e: Pick<Esya, 'seviye'>) => seviyeSerisi(e.seviye);

export const esyaBonuslari = (takili: Kusanilan): Bonus => bonuslariTopla(
  ...Object.values(takili).flatMap((e) => [
    esyaOzellikleri(e),
    // Altın ve tecrübe gemi özelliği değildir, onları `genelBonus` toplar.
    ...(e.ekler ?? []).filter(({ ad }) => ad !== 'altin' && ad !== 'tecrube').map(({ ad, deger }) => ({ [ad]: deger })),
  ]),
);

/** Eşyanın tek sayıyla gücü: bütün özellikleri `gucAgirligi` ile toplanır, oranlar seviyenin katıyla büyür. */
export function esyaGucu(e: Esya): number {
  const agirlik = veri.gucAgirligi as Record<string, number>;
  const topla = (o: Record<string, number>) => Object.entries(o).reduce((t, [ad, x]) => t + x * agirlik[ad]! * (DUZ.has(ad) ? 1 : seviyeKati(e.seviye)), 0);
  return Math.round(topla(esyaOzellikleri(e)) + (e.ekler ?? []).reduce((t, { ad, deger }) => t + topla({ [ad]: deger }), 0));
}
const DUZ: ReadonlySet<string> = new Set(['saldiri', 'can', 'savunma', 'canYenileme']);

/** Havuzdan, eşyanın öteki yuvalarında bulunmayan bir ek özellik. Seviyesi yüksek eşyada değer daha yüksektir. */
export function ekUret(e: Esya, yuva: number, rastgele: Rastgele): EkOzellik {
  const olan = new Set((e.ekler ?? []).filter((_, i) => i !== yuva).map((x) => x.ad));
  const havuz = (Object.keys(veri.ekOzellikler) as EkAdi[]).filter((ad) => !olan.has(ad));
  const ad = sec(havuz, rastgele);
  const [az, cok] = veri.ekOzellikler[ad] as [number, number];
  const oran = Math.min(1, seviyeYolu(e.seviye) / 8 + rastgele() / 2); // Kayıt da en çok değere kısar
  return { ad, deger: Math.round((az + (cok - az) * oran) * 1000) / 1000 };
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

export const sec = <T>(liste: readonly T[], rastgele: Rastgele): T => liste[Math.floor(rastgele() * liste.length)]!;

/** Ücretsiz sınıflar. */
const UCRETSIZ: readonly SinifSilahi[] = Object.values(siniflar).filter((s) => !s.dlc);

/** `silahlar`: oynanabilen sınıflar, yalnızca onların silahları çıkar. */
export function esyaUret(id: string, tur: SandikTuru, seviye: number, rastgele: Rastgele, silahlar: readonly SinifSilahi[] = UCRETSIZ): Esya {
  const yuva = sec(YUVALAR, rastgele);
  const nadirlik = agirlikliSec(veri.sandiklar[tur].oranlar, rastgele);
  return { ...esyaYap(id, yuva, seviye, nadirlik, sec(silahlar, rastgele), rastgele), satilabilir: nadirlik >= veri.satisEnAzNadirlik };
}

/** Parçası ve nadirliği belli eşya. Seti rastgeledir, satılamaz. */
export function esyaYap(id: string, yuva: Yuva, seviye: number, nadirlik: number, silahlar: SinifSilahi, rastgele: Rastgele): Esya {
  const silahMi = yuva === 'anaSilah' || yuva === 'yanSilah';
  return {
    id,
    yuva,
    model: silahMi ? silahlar[yuva] : parca(yuva).model!,
    seviye,
    nadirlik,
    set: !silahMi && nadirlik >= veri.setEnAzNadirlik ? sec(SETLER, rastgele) : null,
    satilabilir: false,
  };
}

/** Çıkan kristallerin bu kadarı mordur. */
const MOR_PAYI = 0.25;

/** Parçalamadan çıkacak bir materyalin türü hangi şansla ne olur. */
export function parcalamaSanslari(nadirlik: number): [Materyal, number][] {
  const kristal = veri.parcala.kristalSansi[nadirlik]!;
  return [['disli', 1 - kristal], ['kristalMavi', kristal * (1 - MOR_PAYI)], ['kristalMor', kristal * MOR_PAYI]];
}

export function rastgeleMateryal(adet: number, kristalSansi: number, rastgele: Rastgele): Materyaller {
  const sonuc: Materyaller = {};
  for (let i = 0; i < adet; i++) {
    const kristal = rastgele() < kristalSansi;
    const ad: Materyal = kristal
      ? rastgele() < MOR_PAYI ? 'kristalMor' : 'kristalMavi'
      : 'disli';
    materyalEkle(sonuc, { [ad]: 1 });
  }
  return sonuc;
}

/** Parçalamadan önce kesin bilinenler: altın ve en az, en çok materyal adedi. Materyalin türü rastgeledir. */
export function parcalamaTahmini(esyalar: readonly Esya[], hayat?: HayatBonusu): { altin: number; materyal: [number, number] } {
  const adetler = esyalar.map((e) => veri.parcala.materyal[e.nadirlik]! * (1 + (hayat?.parcalaMateryal ?? 0)));
  const topla = (yuvarla: (x: number) => number) => adetler.reduce((a, x) => a + yuvarla(x), 0);
  return { altin: esyalar.reduce((a, e) => a + parcalamaKazanci(e, () => 0, hayat).altin, 0), materyal: [topla(Math.floor), topla(Math.ceil)] };
}

export function parcalamaKazanci(e: Esya, rastgele: Rastgele, hayat?: HayatBonusu): { altin: number; materyal: Materyaller } {
  const { altin, materyal, kristalSansi } = veri.parcala;
  return {
    altin: Math.round(altin[e.nadirlik]! * seviyeKati(e.seviye) * (1 + (hayat?.parcalaAltin ?? 0))),
    materyal: rastgeleMateryal(sansliYuvarla(materyal[e.nadirlik]! * (1 + (hayat?.parcalaMateryal ?? 0)), rastgele), kristalSansi[e.nadirlik]!, rastgele),
  };
}
