import { enIleriBolum } from './bolum';
import type { Anahtar } from '../dil';
import veri from '../veri/yildizYiyen.json';
import { bolumDalgalari } from './dalga';
import { yagmaOrani } from './destek';
import { genelBonus } from './ekipman';
import { bolumKazanci, kartAdi, materyalEkle } from './ekonomi';
import type { SandikTuru } from './esya';
import { bolumSeviyesi } from './esyaSeviyesi';
import type { FiloOzeti } from './filo';
import type { OyunDurumu, Sinif } from './kayit';

/** Dünya Bossu'nun oyun ile sunucu arasında gidip gelen verisi. Saatler sunucunundur (ms). */
export interface HaftaOdulu {
  hafta: number;
  sira: number;
  normal: number;
  boss: number;
  kart: number;
  /** Bossunu kesip yeterince saldıranın ek sandığı `boss` sayısının içindedir. */
  kesen?: true;
  /** Titan rozeti ilk kez kazanıldı. */
  rozet?: true;
  /** Filosu ilk 10'daysa sırası, altın ödülü bundandır. */
  filoSira?: number;
  /** Oyun hesaplar, sunucudan gelmez. */
  altin?: number;
}
export interface EtkinlikDurumu {
  simdi: number;
  hafta: number;
  /** Pazartesi 08.00-09.00 arası false. */
  acik: boolean;
  bitis: number;
  /** Sıradaki haftanın başı. */
  acilis: number;
  hak: number;
  /** Günlük hak, Giriş Hakkı DLC'siyle bir fazla. */
  enCok: number;
  yenilenme: number;
  toplam: number;
  enIyi: number;
  saldiri: number;
  can: number;
  kesim: number;
  sira: number | null;
  /** Bir üst ödül basamağı ve ona kalan hasar. */
  sonraki: { son: number; kalan: number } | null;
  /** Geçen haftanın ilk üçüyse 1-3. */
  unvan: number;
  rozet: boolean;
  oduller: HaftaOdulu[];
}
export interface EtkinlikSatiri {
  ad: string;
  sira: number;
  toplam: number;
  enIyi: number;
  saldiri: number;
  kesim: number;
  sinif: Sinif;
  unvan?: number;
  rozet?: true;
  /** Filosunun etiketi. */
  etiket?: string;
  /** Filosunun adının ve kendi adının stili. */
  stil?: string;
  adStil?: string;
  ben?: true;
}
export interface FiloSatiri extends Pick<FiloOzeti, 'no' | 'ad' | 'etiket' | 'simge' | 'renk' | 'stil' | 'uye' | 'sinir' | 'cerceve'> {
  sira: number;
  /** En çok hasar veren 10 üyenin toplamı. */
  toplam: number;
  saldiran: number;
  ben?: true;
}
/** Oyuncunun kendi filosu. Hiç hasarı yoksa sırası yoktur. */
export interface FilomSatiri extends Omit<FiloSatiri, 'sira'> {
  sira: number | null;
  yukselis: number;
  /** Oyuncunun filoya yazılan hasarı ve filodaki yeri. */
  katki: number;
  yer: number;
  /** Bu haftaki hasarı ilk saldırısını yaptığı yere yazılıyor. */
  baskaFilo?: true;
}
export interface EtkinlikListesi {
  filolar: FiloSatiri[];
  filom: FilomSatiri | null;
  kisi: number;
  satirlar: EtkinlikSatiri[];
  /** Oyuncunun kendisi ve komşuları. */
  cevre: EtkinlikSatiri[];
}

/** Kayıtta duran ödüller: alınan haftalar bir daha verilmez, sığmayan sandıklar bekler. */
export interface EtkinlikKaydi {
  alinan: number[];
  bekleyen: Record<SandikTuru, number>;
  rozet: boolean;
  /** Filo sandığı alınan haftalar. */
  filoAlinan: number[];
  /** Altını alınan son Kara Delik girişi (`kapiNo`). */
  kapiAlinan: number;
}
export const bosEtkinlikKaydi = (): EtkinlikKaydi => ({ alinan: [], bekleyen: { normal: 0, boss: 0 }, rozet: false, filoAlinan: [], kapiAlinan: 0 });
export function etkinlikKaydiCoz(ham: unknown): EtkinlikKaydi {
  const k = (ham ?? {}) as Partial<EtkinlikKaydi>;
  const adet = (x: unknown) => (Number.isInteger(x) && (x as number) > 0 ? (x as number) : 0);
  return {
    alinan: (Array.isArray(k.alinan) ? k.alinan : []).filter((x) => Number.isInteger(x)),
    bekleyen: { normal: adet(k.bekleyen?.normal), boss: adet(k.bekleyen?.boss) },
    rozet: k.rozet === true,
    filoAlinan: (Array.isArray(k.filoAlinan) ? k.filoAlinan : []).filter((x) => Number.isInteger(x)),
    kapiAlinan: adet(k.kapiAlinan),
  };
}

export const ODULLER = veri.oduller;
export type Basamak = (typeof ODULLER.basamaklar)[number];
/** Bu sıranın ödül basamağı, ilk 100'ün dışında -1. */
export const basamakBul = (sira: number | null): number => (sira === null ? -1 : ODULLER.basamaklar.findIndex((b) => sira <= b.son));

export const FILO_ODULU = veri.filo;
/** Oyuncunun şu anki bölümünde dakikada kazandığı altın, bonuslar içinde. Kapalıyken kazançtaki hesabın tamamıdır. */
export function dakikalikAltin(d: OyunDurumu): number {
  const n = d.kararli?.n ?? d.n;
  const hayat = genelBonus(d.hayat, d.kusanilan[d.sinif] ?? {});
  const { altin } = bolumKazanci(n, bolumDalgalari(n), d.reset, hayat, yagmaOrani(d.destekler, d.destekSeviye, hayat));
  return (altin / (d.kararli?.sure ?? 60)) * 60;
}
/** Filosu bu sırada bitiren üyenin altını. */
export const filoAltini = (d: OyunDurumu, sira: number) => Math.round(dakikalikAltin(d) * (veri.filo.basamaklar.find((b) => sira <= b.son)?.dakika ?? 0));

const HAFTALIK_HAK = veri.zaman.gunlukHak * 7;
/** "12 / 21". Yalnızca Giriş Hakkı DLC'si olan 21'i geçebilir. */
export const saldiriYazisi = (n: number, enCok = n > HAFTALIK_HAK ? veri.zaman.gunlukHak + veri.zaman.dlcHak : veri.zaman.gunlukHak) => `${n} / ${enCok * 7}`;
const SANDIK_TURLERI = ['normal', 'boss'] as const;

/** Etkinlik sandığı satılamaz eşya verir. `sandiklar` listesinde eksi seviyeyle durur. */
export const bagliSandik = (seviye: number) => -seviye;
export const sandiginSeviyesi = (s: number) => Math.abs(s);
export const sandikBagliMi = (s: number) => s < 0;

/** Bu sıranın aldığı Veri Kartı'nın rengi. */
export const odulKartNadirligi = (sira: number): number => (ODULLER.basamaklar[basamakBul(sira)] as { kartNadirligi?: number } | undefined)?.kartNadirligi ?? 2;

/** Haftanın ödülünü kayda geçirir. Aynı hafta ikinci kez verilmez, o zaman false. */
export function oduluYaz(d: OyunDurumu, odul: HaftaOdulu): boolean {
  const { etkinlik } = d;
  if (etkinlik.alinan.includes(odul.hafta)) return false;
  etkinlik.alinan.push(odul.hafta);
  for (const tur of SANDIK_TURLERI) etkinlik.bekleyen[tur] += odul[tur];
  if (odul.kart > 0) materyalEkle(d.materyal, { [kartAdi(odulKartNadirligi(odul.sira))]: odul.kart });
  d.altin += odul.altin ?? 0;
  if (odul.rozet) etkinlik.rozet = true;
  return true;
}
/** Haftalık filo görevlerinin sandığı: 1 normal, içinden çıkan satılamaz. Aynı hafta ikinci kez verilmez. */
export function filoSandiginiAl(d: OyunDurumu, hafta: number, sinir: number): 'oldu' | 'alinmis' | 'yerYok' {
  if (d.etkinlik.filoAlinan.includes(hafta)) return 'alinmis';
  if (d.sandiklar.normal.length >= sinir) return 'yerYok';
  d.etkinlik.filoAlinan = [...d.etkinlik.filoAlinan, hafta].slice(-20);
  d.sandiklar.normal.push(bagliSandik(bolumSeviyesi(enIleriBolum(d))));
  return 'oldu';
}
/** Bekleyen sandıklardan yeri olanları alır, alınanları döner. Beklerken sınıra sayılmazlar. */
export function bekleyenleriAl(d: OyunDurumu, sinir: (tur: SandikTuru) => number): Record<SandikTuru, number> {
  const alinan = { normal: 0, boss: 0 };
  const seviye = bagliSandik(bolumSeviyesi(enIleriBolum(d)));
  for (const tur of SANDIK_TURLERI) {
    const adet = Math.max(0, Math.min(d.etkinlik.bekleyen[tur], sinir(tur) - d.sandiklar[tur].length));
    for (let i = 0; i < adet; i++) d.sandiklar[tur].push(seviye);
    d.etkinlik.bekleyen[tur] -= adet;
    alinan[tur] = adet;
  }
  return alinan;
}

/** Saldırı bitince şeritte çıkan kart. `sira` sunucudan cevap gelmediyse null. */
export interface SaldiriSonucu {
  hasar: number;
  sira: number | null;
  hak: number | null;
  kesildi: number;
}
/** Şeridin üstünde çıkan etkinlik kartı. */
export type EtkinlikKarti = { tur: 'sonuc'; sonuc: SaldiriSonucu } | { tur: 'odul'; odul: HaftaOdulu; /** Sandıkların hepsine yer yok. */ sigmaz: boolean };

/** Dünya Bossu penceresinin gösterdiği her şey. `an`: cevap verilirken sunucu saati. */
export interface EtkinlikPenceresi {
  baglanti: 'var' | 'yok' | 'isimYok';
  an: number;
  durum: EtkinlikDurumu | null;
  liste: EtkinlikListesi | null;
  /** Son saldırıdan önceki sıraya göre yükseliş. */
  yukselis: number;
  saldirida: boolean;
  bekleyen: Record<SandikTuru, number>;
}
export type EtkinlikIstegi = 'durum' | 'saldir' | 'odulAl';
export type EtkinlikCevabi = EtkinlikPenceresi & { hata?: Anahtar };
