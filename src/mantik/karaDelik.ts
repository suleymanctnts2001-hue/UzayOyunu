import type { Anahtar } from '../dil';
import veri from '../veri/karaDelik.json';
import { dakikalikAltin } from './dunyaEtkinligi';
import type { OyunDurumu, Sinif } from './kayit';
import type { Ozellikler } from './formuller';

export type KapiGucu = keyof typeof veri.gucler;
export type KapiKurali = keyof typeof veri.kurallar;
/** Girişin seçilen gücü ve hafta sonunun kuralı. */
export interface KapiEkleri {
  guc: KapiGucu | null;
  kural: KapiKurali | null;
}
export const kapiGucu = (x: unknown): x is KapiGucu => typeof x === 'string' && Object.hasOwn(veri.gucler, x);

/** Gücün ve kuralın gemiye etkisi. Düşmana olanlar `karaDelikSavasi`ndadır. */
export function kapiOzellikleri(o: Ozellikler, { guc, kural }: KapiEkleri): Ozellikler {
  const { gucler: G, kurallar: K } = veri;
  return {
    ...o,
    saldiri: o.saldiri * (guc === 'yikim' ? 1 + G.yikim : 1),
    can: o.can * (guc === 'dayaniklilik' ? 1 + G.dayaniklilik : 1),
    saldiriHizi: o.saldiriHizi * (guc === 'seriAtis' ? 1 + G.seriAtis : 1) * (kural === 'zamanKirilmasi' ? 1 + K.zamanKirilmasi.hiz : 1),
    kritikSansi: Math.min(1, o.kritikSansi + (guc === 'keskinGoz' ? G.keskinGoz : 0)),
    kritikHasari: o.kritikHasari * (kural === 'kritikFirtina' ? K.kritikFirtina.kat : 1),
  };
}

/** Sunucunun bildirdiği her şey. Saatler sunucunundur (ms). */
export interface KapiDurumu {
  simdi: number;
  /** Hafta sonunun numarası. */
  hafta: number;
  acik: boolean;
  bitis: number;
  /** Sıradaki hafta sonunun başı. */
  acilis: number;
  /** Bugün pazar: hak yarın yenilenmez. Pazartesi 08.00'e kadar pazar sayılır. */
  pazar: boolean;
  hak: number;
  gucler: KapiGucu[];
  kural: KapiKurali;
  baslangic: number;
  /** Bu hafta sonu geçilen en iyi dalga. */
  dalga: number;
  /** Bu hafta sonu ulaşılan rekor dalgaları. */
  rekorlar: number[];
  /** Oyuncunun en iyi hafta sonları, `once` hafta önce. */
  enler: { once: number; dalga: number }[];
  /** Filodakilerin bu hafta sonu en iyileri, filosu yoksa null. */
  filo: { ad: string; sinif: Sinif; dalga: number; ben?: true }[] | null;
  /** Son giriş: geçilen dalga, önceki rekor ve bu girişte ulaşılan rekorlar. */
  giris: { no: number; dalga: number; eski: number; rekorlar: number[] } | null;
}

/** Bir girişte geçilen dalgaların altını, dakika. Atlananlar da sayılır, dalga geçilmediyse 0'dır. */
export function dalgaDakikasi(dalga: number): number {
  const { temel, artis } = veri.odul.dalga;
  return dalga * temel + (artis * dalga * (dalga + 1)) / 2;
}
export const rekorAltini = (dakikalik: number, dakika: number) => Math.round(dakikalik * dakika);
export const kapiDakikaligi = (d: OyunDurumu) => dakikalikAltin(d);

/** Giriş bitince gösterilen ve verilen altın. `dalga` 0 ise hiç dalga geçilmedi. */
export interface KapiSonucu {
  dalga: number;
  eski: number;
  dalgaAltini: number;
  rekorlar: number[];
  rekorAltini: number;
  toplam: number;
}
export function kapiSonucu(giris: NonNullable<KapiDurumu['giris']>, dakikalik: number, guc: KapiGucu): KapiSonucu {
  const dalgaAltini = Math.round(dakikalik * dalgaDakikasi(giris.dalga) * (guc === 'define' ? 1 + veri.gucler.define : 1));
  const rekor = veri.odul.rekor.filter((r) => giris.rekorlar.includes(r.dalga)).reduce((x, r) => x + rekorAltini(dakikalik, r.dakika), 0);
  return { dalga: giris.dalga, eski: giris.eski, dalgaAltini, rekorlar: giris.rekorlar, rekorAltini: rekor, toplam: dalgaAltini + rekor };
}

/** Girişin sırayla büyüyen numarası. */
export const kapiNo = (hafta: number, no: number) => hafta * 1000 + no;
/** Altını hesaba bir kez ekler. Bu giriş ya da sonrası alınmışsa false. */
export function kapiAltiniAl(d: OyunDurumu, no: number, altin: number): boolean {
  if (no <= d.etkinlik.kapiAlinan) return false;
  d.etkinlik.kapiAlinan = no;
  d.altin += altin;
  return true;
}

export type KapiIstegi = { is: 'durum' } | { is: 'basla'; guc: KapiGucu } | { is: 'al' };
export interface KapiCevabi {
  baglanti: 'var' | 'yok' | 'isimYok';
  /** Cevap verilirken sunucu saati. */
  an: number;
  durum: KapiDurumu | null;
  /** Dakikada kazanılan altın. */
  dakikalik: number;
  /** Bu hafta sonu kazanılan altın. */
  kazanc: number;
  suruyor: boolean;
  /** Gösterilmeyi bekleyen giriş sonucu. */
  sonuc: KapiSonucu | null;
  hata?: Anahtar;
}
